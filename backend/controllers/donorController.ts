import type { NextFunction, Request, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import type { RequestUrgency } from '../models/DonationRequest.ts';
import {
  computeMetricsFromRequests,
  dbRepo,
  type DonorRecord,
  type DonorRequestMetrics,
} from '../utils/dbRepository.ts';
import { evaluateDonationEligibility } from '../utils/eligibility.ts';
import { signAuthToken } from '../utils/jwt.ts';
import { emitToUser } from '../utils/socket.ts';
import {
  asCleanString,
  isValidBloodGroup,
  isValidEmail,
  isValidGender,
  isValidPhone,
  maskEmailAddress,
  maskPhoneNumber,
  parseOptionalDate,
  parseRequiredDonationDate,
  parseValidAge,
} from '../utils/validation.ts';

function formatPublicDonorSummary(
  donor: DonorRecord,
  metrics: DonorRequestMetrics,
  revealAllContacts = false
) {
  const eligibility = evaluateDonationEligibility(donor.lastDonationDate, donor.age);
  const canShowPhone = revealAllContacts || donor.privacyConsent.showPhonePublicly;
  const canShowEmail = revealAllContacts || donor.privacyConsent.showEmailPublicly;

  return {
    id: donor.id,
    userId: donor.userId,
    fullName: donor.fullName,
    age: donor.age,
    gender: donor.gender,
    bloodGroup: donor.bloodGroup,
    city: donor.city,
    district: donor.district,
    state: donor.state,
    isAvailable: donor.isAvailable,
    lastDonationDate: donor.lastDonationDate,
    eligibility,
    maskedPhone: maskPhoneNumber(donor.phone),
    maskedEmail: maskEmailAddress(donor.email),
    phone: canShowPhone ? donor.phone : null,
    email: canShowEmail ? donor.email : null,
    privacyConsent: donor.privacyConsent,
    metrics,
    updatedAt: donor.updatedAt,
  };
}

export async function getPublicStats(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const stats = await dbRepo.getDonorStats();
    res.json({
      success: true,
      stats,
    });
  } catch (error) {
    next(error);
  }
}

export async function searchDonors(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const bloodGroup = asCleanString(req.query.bloodGroup, 10);
    const region = asCleanString(req.query.region, 80);
    const location = asCleanString(req.query.location, 80);
    const state = asCleanString(req.query.state, 80);
    const district = asCleanString(req.query.district, 80);
    const city = asCleanString(req.query.city, 80);
    const name = asCleanString(req.query.name, 100);
    const availableOnly = req.query.availableOnly === 'true';
    const eligibleOnly = req.query.eligibleOnly === 'true';
    const sortBy = req.query.sortBy === 'location' ? 'location' : 'recent';

    if (bloodGroup && !isValidBloodGroup(bloodGroup)) {
      throw new AppError('Invalid blood group filter.', 400);
    }

    const donors = await dbRepo.searchDonors({
      bloodGroup: bloodGroup || undefined,
      region: region || undefined,
      location: location || undefined,
      state: state || undefined,
      district: district || undefined,
      city: city || undefined,
      name: name || undefined,
      availableOnly,
      sortBy,
    });

    const filteredByEligibility = eligibleOnly
      ? donors.filter((d) => evaluateDonationEligibility(d.lastDonationDate, d.age).isEligible)
      : donors;

    const metricsMap = await dbRepo.getDonorMetricsMap(filteredByEligibility.map((d) => d.id));

    const publicDonors = filteredByEligibility.map((donor) =>
      formatPublicDonorSummary(
        donor,
        metricsMap.get(donor.id) ?? computeMetricsFromRequests([]),
        false
      )
    );

    res.json({
      success: true,
      count: publicDonors.length,
      donors: publicDonors,
    });
  } catch (error) {
    next(error);
  }
}

export async function getDonorById(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = asCleanString(req.params.id, 64);
    if (!id) {
      throw new AppError('Donor identifier is required.', 400);
    }

    const donor = await dbRepo.findDonorById(id);
    if (!donor) {
      throw new AppError('Donor record not found.', 404);
    }

    const requests = await dbRepo.listRequestsForDonor(donor.id);
    const metrics = computeMetricsFromRequests(requests);

    let revealContact = false;
    if (req.user) {
      if (req.user.role === 'admin' || (donor.userId && donor.userId === req.user.id)) {
        revealContact = true;
      } else if (donor.privacyConsent.allowContactRevealOnAccept) {
        const hasAccepted = requests.some(
          (r) =>
            (r.status === 'accepted' || r.status === 'completed') &&
            (r.requesterUserId === req.user?.id ||
              r.requesterEmail.toLowerCase() === req.user?.email.toLowerCase())
        );
        if (hasAccepted) {
          revealContact = true;
        }
      }
    }

    res.json({
      success: true,
      donor: formatPublicDonorSummary(donor, metrics, revealContact),
    });
  } catch (error) {
    next(error);
  }
}

export async function becomeDonor(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }

    const existingDonor = await dbRepo.findDonorByUserId(req.user.id);
    if (existingDonor) {
      throw new AppError('Your account already has a registered donor profile.', 409);
    }

    const body = req.body as Record<string, unknown>;
    const fullName = asCleanString(body.fullName, 100) || req.user.fullName;
    const phone = asCleanString(body.phone, 24);
    const age = parseValidAge(body.age);
    const gender = body.gender;
    const bloodGroup = body.bloodGroup;
    const state = asCleanString(body.state, 80);
    const district = asCleanString(body.district, 80);
    const city = asCleanString(body.city, 80);
    const address = asCleanString(body.address, 300);
    const lastDonationDate = parseOptionalDate(body.lastDonationDate);
    const isAvailable =
      typeof body.isAvailable === 'boolean' ? body.isAvailable : true;

    const rawConsent = (body.privacyConsent as Record<string, unknown> | undefined) ?? {};
    const privacyConsent = {
      allowContactRevealOnAccept:
        typeof rawConsent.allowContactRevealOnAccept === 'boolean'
          ? rawConsent.allowContactRevealOnAccept
          : true,
      showPhonePublicly:
        typeof rawConsent.showPhonePublicly === 'boolean' ? rawConsent.showPhonePublicly : false,
      showEmailPublicly:
        typeof rawConsent.showEmailPublicly === 'boolean' ? rawConsent.showEmailPublicly : false,
    };

    if (!isValidPhone(phone)) {
      throw new AppError('Please enter a valid phone number (8 to 15 digits).', 400);
    }
    if (age === null) {
      throw new AppError('Donor age must be a whole number between 18 and 65.', 400);
    }
    if (!isValidGender(gender)) {
      throw new AppError('Please select a valid gender option.', 400);
    }
    if (!isValidBloodGroup(bloodGroup)) {
      throw new AppError('Please select a valid blood group (A+ through O-).', 400);
    }
    if (!state || !district || !city) {
      throw new AppError('State, district, and city are all required.', 400);
    }
    if (address.length < 5) {
      throw new AppError('Please provide a complete residential address.', 400);
    }
    if (lastDonationDate === 'invalid') {
      throw new AppError('Last blood donation date cannot be in the future.', 400);
    }

    const donor = await dbRepo.createDonor({
      userId: req.user.id,
      fullName,
      email: req.user.email,
      phone,
      age,
      gender,
      bloodGroup,
      state,
      district,
      city,
      address,
      lastDonationDate,
      isAvailable,
      privacyConsent,
    });

    const nextRole = req.user.role === 'admin' ? 'admin' : 'donor';
    await dbRepo.updateUser(req.user.id, {
      fullName,
      phone,
      role: nextRole,
    });

    const token = signAuthToken({
      userId: req.user.id,
      role: nextRole,
      email: req.user.email,
    });

    res.status(201).json({
      success: true,
      message: 'Donor profile activated successfully.',
      token,
      user: {
        id: req.user.id,
        fullName,
        email: req.user.email,
        phone,
        role: nextRole,
      },
      donor,
    });
  } catch (error) {
    next(error);
  }
}

export async function requestDonorContact(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const donorId = asCleanString(req.params.id, 64);
    if (!donorId) {
      throw new AppError('Donor identifier is required.', 400);
    }

    const donor = await dbRepo.findDonorById(donorId);
    if (!donor) {
      throw new AppError('Donor record not found.', 404);
    }
    if (!donor.isAvailable) {
      throw new AppError(
        'This donor is currently marked unavailable and cannot receive donation requests.',
        400
      );
    }

    const eligibility = evaluateDonationEligibility(donor.lastDonationDate, donor.age);
    if (!eligibility.isEligible) {
      throw new AppError(
        `This donor is currently in their medical recovery interval (${eligibility.eligibilityReason}).`,
        400
      );
    }

    if (req.user && donor.userId && donor.userId === req.user.id) {
      throw new AppError('You cannot send a donation request to your own donor profile.', 400);
    }

    const body = req.body as Record<string, unknown>;
    const requesterName = asCleanString(body.requesterName, 100) || req.user?.fullName || '';
    const requesterPhone = asCleanString(body.requesterPhone, 24);
    const requesterEmail = (
      asCleanString(body.requesterEmail, 160) ||
      req.user?.email ||
      ''
    ).toLowerCase();

    const hospitalOrLocation = asCleanString(body.hospitalOrLocation, 200);
    const hospitalName = asCleanString(body.hospitalName, 160) || hospitalOrLocation;
    const hospitalLocation = asCleanString(body.hospitalLocation, 200) || hospitalOrLocation;
    const requiredBloodGroup = isValidBloodGroup(body.requiredBloodGroup)
      ? body.requiredBloodGroup
      : donor.bloodGroup;

    const parsedRequiredDate = body.requiredDonationDate
      ? parseRequiredDonationDate(body.requiredDonationDate)
      : new Date();

    if (!parsedRequiredDate) {
      throw new AppError('Please choose a valid donation date (today or upcoming).', 400);
    }

    const notes = asCleanString(body.notes, 500);
    const rawUrgency = body.urgency;
    const urgency: RequestUrgency =
      rawUrgency === 'Standard' || rawUrgency === 'Critical' ? rawUrgency : 'Urgent';

    if (requesterName.length < 2) {
      throw new AppError('Your full name is required to verify this request.', 400);
    }
    if (!isValidPhone(requesterPhone)) {
      throw new AppError('Please enter a valid callback phone number.', 400);
    }
    if (!isValidEmail(requesterEmail)) {
      throw new AppError('Please enter a valid requester email address.', 400);
    }
    if (hospitalName.length < 2 || hospitalLocation.length < 2) {
      throw new AppError('Please specify both hospital name and emergency location.', 400);
    }

    const duplicate = await dbRepo.findDuplicateActiveRequest({
      donorId: donor.id,
      requesterUserId: req.user?.id ?? null,
      requesterEmail,
      requiredDonationDate: parsedRequiredDate,
    });
    if (duplicate) {
      throw new AppError(
        `An active (${duplicate.status}) donation request (${duplicate.requestCode}) already exists for this donor on that date.`,
        409
      );
    }

    const requestLog = await dbRepo.createDonationRequest({
      donorId: donor.id,
      donorUserId: donor.userId,
      donorName: donor.fullName,
      donorBloodGroup: donor.bloodGroup,
      requesterUserId: req.user?.id ?? null,
      requesterName,
      requesterPhone,
      requesterEmail,
      requiredBloodGroup,
      hospitalName,
      hospitalLocation,
      requiredDonationDate: parsedRequiredDate,
      urgency,
      notes,
    });

    const notification = await dbRepo.createNotification({
      recipientUserId: donor.userId,
      recipientEmail: donor.email,
      type: 'request_received',
      title: `New ${urgency} Blood Request (${requiredBloodGroup})`,
      message: `${requesterName} requested ${requiredBloodGroup} blood at ${hospitalName} (${hospitalLocation}).`,
      relatedRequestId: requestLog.id,
      relatedDonorId: donor.id,
    });

    emitToUser(donor.userId, 'notification:new', notification);
    emitToUser(donor.userId, 'request:updated', requestLog);

    res.status(201).json({
      success: true,
      message: 'Donation request sent to the donor. Waiting for donor acceptance.',
      requestId: requestLog.id,
      request: {
        ...requestLog,
        bloodGroup: requestLog.requiredBloodGroup,
        hospitalOrLocation: `${requestLog.hospitalName} — ${requestLog.hospitalLocation}`,
        city: donor.city,
        district: donor.district,
        state: donor.state,
        donorPhone: null,
        donorEmail: null,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function trackRequesterRequests(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawIds = typeof req.query.ids === 'string' ? req.query.ids : '';
    const ids = rawIds
      .split(',')
      .map((s) => asCleanString(s, 64))
      .filter(Boolean)
      .slice(0, 100);
    const email = asCleanString(req.query.email, 160).toLowerCase();

    if (ids.length === 0 && !email) {
      res.json({
        success: true,
        summary: {
          totalSent: 0,
          pending: 0,
          accepted: 0,
          rejected: 0,
          declined: 0,
          completed: 0,
          failed: 0,
          cancelled: 0,
        },
        requests: [],
      });
      return;
    }

    if (email && !isValidEmail(email)) {
      throw new AppError('Please provide a valid email address to look up requests.', 400);
    }

    const records = await dbRepo.listRequestsByIdsOrEmail({ ids, email });

    const enriched = await Promise.all(
      records.map(async (item) => {
        const donor = await dbRepo.findDonorById(item.donorId);
        const canReveal =
          (item.status === 'accepted' || item.status === 'completed') &&
          (donor?.privacyConsent.allowContactRevealOnAccept ?? true);

        return {
          ...item,
          bloodGroup: item.requiredBloodGroup,
          hospitalOrLocation:
            item.hospitalName === item.hospitalLocation
              ? item.hospitalName
              : `${item.hospitalName}, ${item.hospitalLocation}`,
          city: donor?.city ?? '',
          district: donor?.district ?? '',
          state: donor?.state ?? '',
          donorPhone: canReveal && donor ? donor.phone : null,
          donorEmail: canReveal && donor ? donor.email : null,
        };
      })
    );

    const rejectedCount = enriched.filter((r) => r.status === 'rejected').length;

    res.json({
      success: true,
      summary: {
        totalSent: enriched.length,
        pending: enriched.filter((r) => r.status === 'pending').length,
        accepted: enriched.filter((r) => r.status === 'accepted').length,
        rejected: rejectedCount,
        declined: rejectedCount,
        completed: enriched.filter((r) => r.status === 'completed').length,
        failed: enriched.filter((r) => r.status === 'failed').length,
        cancelled: enriched.filter((r) => r.status === 'cancelled').length,
      },
      requests: enriched,
    });
  } catch (error) {
    next(error);
  }
}

export async function cancelRequesterRequest(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const requestId = asCleanString(req.params.requestId, 64);
    if (!requestId) {
      throw new AppError('Request identifier is required.', 400);
    }

    const existing = await dbRepo.findDonationRequestById(requestId);
    if (!existing) {
      throw new AppError('Request record not found.', 404);
    }

    if (existing.requesterUserId) {
      if (!req.user || (existing.requesterUserId !== req.user.id && req.user.role !== 'admin')) {
        throw new AppError('You are not authorized to cancel another user’s request.', 403);
      }
    }

    if (existing.status === 'cancelled') {
      res.json({
        success: true,
        message: 'This request was already cancelled.',
        request: existing,
      });
      return;
    }

    if (existing.status === 'completed' || existing.status === 'failed') {
      throw new AppError(`Cannot cancel a request that is already marked ${existing.status}.`, 400);
    }
    if (existing.status === 'rejected') {
      throw new AppError('This request was already rejected by the donor.', 400);
    }

    const updated = await dbRepo.updateDonationRequestStatus({
      id: requestId,
      status: 'cancelled',
      changedByUserId: req.user?.id ?? null,
      changedByName: req.user?.fullName ?? existing.requesterName,
      changedByRole: req.user?.role === 'admin' ? 'admin' : 'requester',
      note: 'Request cancelled by requester',
    });

    if (updated) {
      const donor = await dbRepo.findDonorById(updated.donorId);
      if (donor) {
        const notification = await dbRepo.createNotification({
          recipientUserId: donor.userId,
          recipientEmail: donor.email,
          type: 'request_cancelled',
          title: `Request Cancelled (${updated.requestCode})`,
          message: `${existing.requesterName} cancelled the ${updated.requiredBloodGroup} donation request at ${updated.hospitalName}.`,
          relatedRequestId: updated.id,
          relatedDonorId: donor.id,
        });
        emitToUser(donor.userId, 'notification:new', notification);
        emitToUser(donor.userId, 'request:updated', updated);
      }
    }

    res.json({
      success: true,
      message: 'Request cancelled successfully.',
      request: updated,
    });
  } catch (error) {
    next(error);
  }
}

export async function respondToDonorRequest(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }

    const donor = await dbRepo.findDonorByUserId(req.user.id);
    if (!donor) {
      throw new AppError('Donor profile not found for this account.', 404);
    }

    const requestId = asCleanString(req.params.requestId, 64);
    if (!requestId) {
      throw new AppError('Request identifier is required.', 400);
    }

    const existing = await dbRepo.findDonationRequestById(requestId);
    if (!existing || existing.donorId !== donor.id) {
      throw new AppError('Request not found for your donor profile.', 404);
    }

    if (existing.status !== 'pending') {
      throw new AppError(`Cannot respond because request is already ${existing.status}.`, 400);
    }

    const body = req.body as Record<string, unknown>;
    const rawDecision = body.status;
    const decision =
      rawDecision === 'declined' ? 'rejected' : rawDecision;

    if (decision !== 'accepted' && decision !== 'rejected') {
      throw new AppError('Status must be either "accepted" or "rejected".', 400);
    }

    const responseNote = asCleanString(body.responseNote, 300);
    const updated = await dbRepo.updateDonationRequestStatus({
      id: requestId,
      status: decision,
      changedByUserId: req.user.id,
      changedByName: donor.fullName,
      changedByRole: 'donor',
      note: responseNote || `Donor ${decision} the request`,
      donorResponseNote: responseNote,
    });

    if (updated) {
      const notification = await dbRepo.createNotification({
        recipientUserId: updated.requesterUserId,
        recipientEmail: updated.requesterEmail,
        type: decision === 'accepted' ? 'request_accepted' : 'request_rejected',
        title:
          decision === 'accepted'
            ? `Donor Accepted Request (${updated.requestCode})`
            : `Donor Rejected Request (${updated.requestCode})`,
        message:
          decision === 'accepted'
            ? `${donor.fullName} accepted your ${updated.requiredBloodGroup} blood request for ${updated.hospitalName}.`
            : `${donor.fullName} could not accept your request (${updated.requestCode}).`,
        relatedRequestId: updated.id,
        relatedDonorId: donor.id,
      });
      emitToUser(updated.requesterUserId, 'notification:new', notification);
      emitToUser(updated.requesterUserId, 'request:updated', updated);
    }

    res.json({
      success: true,
      message:
        decision === 'accepted'
          ? 'Request accepted. Your consented contact details are now shared with the requester.'
          : 'Request rejected.',
      request: updated,
    });
  } catch (error) {
    next(error);
  }
}

export async function getMyDonorProfile(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }

    const donor = await dbRepo.findDonorByUserId(req.user.id);
    if (!donor) {
      throw new AppError('Donor profile not found for this account.', 404);
    }

    const incomingRequests = await dbRepo.listRequestsForDonor(donor.id);
    const metrics = computeMetricsFromRequests(incomingRequests);
    const eligibility = evaluateDonationEligibility(donor.lastDonationDate, donor.age);

    res.json({
      success: true,
      donor,
      eligibility,
      metrics,
      contactRequests: incomingRequests.map((r) => ({
        ...r,
        bloodGroup: r.requiredBloodGroup,
        hospitalOrLocation:
          r.hospitalName === r.hospitalLocation
            ? r.hospitalName
            : `${r.hospitalName}, ${r.hospitalLocation}`,
      })),
    });
  } catch (error) {
    next(error);
  }
}

export async function updateMyDonorProfile(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }

    const existing = await dbRepo.findDonorByUserId(req.user.id);
    if (!existing) {
      throw new AppError('Donor profile not found for this account.', 404);
    }

    const body = req.body as Record<string, unknown>;
    const updates: Record<string, unknown> = {};

    if (body.fullName !== undefined) {
      const fullName = asCleanString(body.fullName, 100);
      if (fullName.length < 2) {
        throw new AppError('Full name must be at least 2 characters.', 400);
      }
      updates.fullName = fullName;
    }

    if (body.phone !== undefined) {
      const phone = asCleanString(body.phone, 24);
      if (!isValidPhone(phone)) {
        throw new AppError('Please enter a valid phone number.', 400);
      }
      updates.phone = phone;
    }

    if (body.age !== undefined) {
      const age = parseValidAge(body.age);
      if (age === null) {
        throw new AppError('Age must be a whole number between 18 and 65.', 400);
      }
      updates.age = age;
    }

    if (body.gender !== undefined) {
      if (!isValidGender(body.gender)) {
        throw new AppError('Please select a valid gender.', 400);
      }
      updates.gender = body.gender;
    }

    if (body.bloodGroup !== undefined) {
      if (!isValidBloodGroup(body.bloodGroup)) {
        throw new AppError('Please select a valid blood group.', 400);
      }
      updates.bloodGroup = body.bloodGroup;
    }

    if (body.state !== undefined) {
      const state = asCleanString(body.state, 80);
      if (!state) throw new AppError('State is required.', 400);
      updates.state = state;
    }

    if (body.district !== undefined) {
      const district = asCleanString(body.district, 80);
      if (!district) throw new AppError('District is required.', 400);
      updates.district = district;
    }

    if (body.city !== undefined) {
      const city = asCleanString(body.city, 80);
      if (!city) throw new AppError('City is required.', 400);
      updates.city = city;
    }

    if (body.address !== undefined) {
      const address = asCleanString(body.address, 300);
      if (address.length < 5) {
        throw new AppError('Please provide a valid residential address.', 400);
      }
      updates.address = address;
    }

    if (body.lastDonationDate !== undefined) {
      const parsedDate = parseOptionalDate(body.lastDonationDate);
      if (parsedDate === 'invalid') {
        throw new AppError('Last blood donation date cannot be in the future.', 400);
      }
      updates.lastDonationDate = parsedDate;
    }

    if (body.isAvailable !== undefined) {
      if (typeof body.isAvailable !== 'boolean') {
        throw new AppError('Availability status must be true or false.', 400);
      }
      updates.isAvailable = body.isAvailable;
    }

    if (body.privacyConsent !== undefined && typeof body.privacyConsent === 'object' && body.privacyConsent !== null) {
      const consent = body.privacyConsent as Record<string, unknown>;
      updates.privacyConsent = {
        allowContactRevealOnAccept:
          typeof consent.allowContactRevealOnAccept === 'boolean'
            ? consent.allowContactRevealOnAccept
            : existing.privacyConsent.allowContactRevealOnAccept,
        showPhonePublicly:
          typeof consent.showPhonePublicly === 'boolean'
            ? consent.showPhonePublicly
            : existing.privacyConsent.showPhonePublicly,
        showEmailPublicly:
          typeof consent.showEmailPublicly === 'boolean'
            ? consent.showEmailPublicly
            : existing.privacyConsent.showEmailPublicly,
      };
    }

    const updated = await dbRepo.updateDonorById(existing.id, updates);
    if (!updated) {
      throw new AppError('Failed to update donor profile.', 500);
    }

    if (typeof updates.fullName === 'string' || typeof updates.phone === 'string') {
      await dbRepo.updateUser(req.user.id, {
        ...(typeof updates.fullName === 'string' ? { fullName: updates.fullName } : {}),
        ...(typeof updates.phone === 'string' ? { phone: updates.phone } : {}),
      });
    }

    res.json({
      success: true,
      message: 'Donor profile updated successfully.',
      donor: updated,
      eligibility: evaluateDonationEligibility(updated.lastDonationDate, updated.age),
    });
  } catch (error) {
    next(error);
  }
}
