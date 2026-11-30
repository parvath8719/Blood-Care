import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import type { RequestStatus, RequestUrgency } from '../models/DonationRequest.ts';
import {
  computeMetricsFromRequests,
  dbRepo,
  type DonationRequestRecord,
} from '../utils/dbRepository.ts';
import { evaluateDonationEligibility } from '../utils/eligibility.ts';
import { emitToAdmins, emitToUser } from '../utils/socket.ts';
import {
  asCleanString,
  isValidBloodGroup,
  isValidEmail,
  isValidPhone,
  parseOptionalDate,
  parseRequiredDonationDate,
} from '../utils/validation.ts';

export function buildChartAggregations(requests: DonationRequestRecord[]) {
  const totalSent = requests.length;
  const pending = requests.filter((r) => r.status === 'pending').length;
  // Do NOT count accepted as completed; keep each status strictly separate
  const accepted = requests.filter((r) => r.status === 'accepted').length;
  const rejected = requests.filter((r) => r.status === 'rejected').length;
  const completed = requests.filter((r) => r.status === 'completed').length;
  const failed = requests.filter((r) => r.status === 'failed').length;
  const cancelledByDonor = requests.filter(
    (r) => r.status === 'cancelled' && r.cancelledBy === 'donor'
  ).length;
  const cancelledByRequester = requests.filter(
    (r) => r.status === 'cancelled' && r.cancelledBy !== 'donor'
  ).length;
  const cancelled = requests.filter((r) => r.status === 'cancelled').length;

  // Monthly activity for the last 6 months (inclusive of current month)
  const monthBuckets = new Map<
    string,
    {
      monthKey: string;
      label: string;
      requestsSent: number;
      accepted: number;
      rejected: number;
      cancelled: number;
      completed: number;
      failed: number;
    }
  >();

  const now = new Date();
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    monthBuckets.set(key, {
      monthKey: key,
      label,
      requestsSent: 0,
      accepted: 0,
      rejected: 0,
      cancelled: 0,
      completed: 0,
      failed: 0,
    });
  }

  for (const r of requests) {
    const createdKey = r.createdAt.slice(0, 7);
    const bucket = monthBuckets.get(createdKey);
    if (bucket) {
      bucket.requestsSent += 1;
      if (r.status === 'accepted') bucket.accepted += 1;
      if (r.status === 'rejected') bucket.rejected += 1;
      if (r.status === 'cancelled') bucket.cancelled += 1;
      if (r.status === 'completed') bucket.completed += 1;
      if (r.status === 'failed') bucket.failed += 1;
    }
  }

  return {
    summary: {
      totalSent,
      pending,
      accepted,
      rejected,
      completed,
      failed,
      cancelled,
      cancelledByDonor,
      cancelledByRequester,
    },
    charts: {
      acceptedVsRejected: [
        { label: 'Accepted', value: accepted, color: '#16A34A' },
        { label: 'Rejected', value: rejected, color: '#C91F37' },
      ],
      acceptedVsRejectedVsCancelled: [
        { label: 'Accepted', value: accepted, color: '#16A34A' },
        { label: 'Rejected', value: rejected, color: '#C91F37' },
        { label: 'Cancelled', value: cancelled, color: '#EA580C' },
      ],
      successfulVsFailed: [
        { label: 'Completed Donations', value: completed, color: '#2563EB' },
        { label: 'Failed Donations', value: failed, color: '#881337' },
      ],
      statusDistribution: [
        { status: 'pending', label: 'Pending', count: pending, color: '#EAB308' },
        { status: 'accepted', label: 'Accepted', count: accepted, color: '#16A34A' },
        { status: 'rejected', label: 'Rejected', count: rejected, color: '#C91F37' },
        { status: 'cancelled', label: 'Cancelled', count: cancelled, color: '#EA580C' },
        { status: 'completed', label: 'Completed', count: completed, color: '#2563EB' },
        { status: 'failed', label: 'Failed', count: failed, color: '#881337' },
      ],
      monthlyActivity: Array.from(monthBuckets.values()),
    },
  };
}

async function enrichRequestForRequester(item: DonationRequestRecord) {
  const donor = await dbRepo.findDonorById(item.donorId);
  const canReveal =
    (item.status === 'accepted' || item.status === 'completed') &&
    (donor?.privacyConsent.allowContactRevealOnAccept ?? true);

  return {
    ...item,
    city: donor?.city ?? '',
    district: donor?.district ?? '',
    state: donor?.state ?? '',
    donorPhone: canReveal && donor ? donor.phone : null,
    donorEmail: canReveal && donor ? donor.email : null,
  };
}

export async function createDonationRequest(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = req.body as Record<string, unknown>;
    const donorId = asCleanString(body.donorId, 64);
    if (!donorId) {
      throw new AppError('Target donor is required.', 400);
    }

    const donor = await dbRepo.findDonorById(donorId);
    if (!donor) {
      throw new AppError('Donor record not found.', 404);
    }
    if (!donor.isAvailable) {
      throw new AppError('This donor is currently marked unavailable for donation.', 400);
    }

    const eligibility = evaluateDonationEligibility(donor.lastDonationDate, donor.age);
    if (!eligibility.isEligible) {
      throw new AppError(
        `This donor is currently ineligible (${eligibility.eligibilityReason}).`,
        400
      );
    }

    if (req.user && donor.userId && donor.userId === req.user.id) {
      throw new AppError('You cannot send a donation request to yourself.', 400);
    }

    const requesterName = asCleanString(body.requesterName, 100) || req.user?.fullName || '';
    const requesterPhone = asCleanString(body.requesterPhone, 24);
    const requesterEmail = (
      asCleanString(body.requesterEmail, 160) ||
      req.user?.email ||
      ''
    ).toLowerCase();

    const requiredBloodGroup = isValidBloodGroup(body.requiredBloodGroup)
      ? body.requiredBloodGroup
      : donor.bloodGroup;
    const hospitalName = asCleanString(body.hospitalName, 160);
    const hospitalLocation = asCleanString(body.hospitalLocation, 200);
    const requiredDonationDate = parseRequiredDonationDate(body.requiredDonationDate);
    const notes = asCleanString(body.notes, 500);
    const rawUrgency = body.urgency;
    const urgency: RequestUrgency =
      rawUrgency === 'Standard' || rawUrgency === 'Critical' ? rawUrgency : 'Urgent';

    if (requesterName.length < 2) {
      throw new AppError('Requester full name must be at least 2 characters.', 400);
    }
    if (!isValidPhone(requesterPhone)) {
      throw new AppError('Please provide a valid requester callback phone number.', 400);
    }
    if (!isValidEmail(requesterEmail)) {
      throw new AppError('Please provide a valid requester email address.', 400);
    }
    if (hospitalName.length < 2) {
      throw new AppError('Please enter the hospital name.', 400);
    }
    if (hospitalLocation.length < 2) {
      throw new AppError('Please enter the hospital city or address.', 400);
    }
    if (!requiredDonationDate) {
      throw new AppError('Please select a valid required donation date (today or upcoming).', 400);
    }

    const duplicate = await dbRepo.findDuplicateActiveRequest({
      donorId: donor.id,
      requesterUserId: req.user?.id ?? null,
      requesterEmail,
      requiredDonationDate,
    });
    if (duplicate) {
      throw new AppError(
        `Duplicate active request blocked: Request ${duplicate.requestCode} (${duplicate.status}) already exists for this donor on ${duplicate.requiredDonationDate.slice(0, 10)}.`,
        409
      );
    }

    const created = await dbRepo.createDonationRequest({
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
      requiredDonationDate,
      urgency,
      notes,
    });

    const notification = await dbRepo.createNotification({
      recipientUserId: donor.userId,
      recipientEmail: donor.email,
      type: 'request_received',
      title: `New ${urgency} Donation Request (${requiredBloodGroup})`,
      message: `${requesterName} requested ${requiredBloodGroup} blood at ${hospitalName} (${hospitalLocation}) for ${requiredDonationDate.toLocaleDateString()}.`,
      relatedRequestId: created.id,
      relatedDonorId: donor.id,
    });

    emitToUser(donor.userId, 'notification:new', notification);
    emitToUser(donor.userId, 'request:updated', created);
    emitToAdmins('request:updated', created);

    res.status(201).json({
      success: true,
      message: 'Donation request created and sent to the donor.',
      request: await enrichRequestForRequester(created),
    });
  } catch (error) {
    next(error);
  }
}

export async function getMySentRequests(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }

    const requests = await dbRepo.listRequestsForUser({
      userId: req.user.id,
      email: req.user.email,
    });
    const analytics = buildChartAggregations(requests);
    const enriched = await Promise.all(requests.map(enrichRequestForRequester));

    res.json({
      success: true,
      summary: analytics.summary,
      charts: analytics.charts,
      requests: enriched,
    });
  } catch (error) {
    next(error);
  }
}

export async function getMyDashboardAnalytics(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }

    const [sentRequests, donor, notifications] = await Promise.all([
      dbRepo.listRequestsForUser({ userId: req.user.id, email: req.user.email }),
      dbRepo.findDonorByUserId(req.user.id),
      dbRepo.listNotificationsForUser({ userId: req.user.id, email: req.user.email }),
    ]);

    const sentAnalytics = buildChartAggregations(sentRequests);
    const enrichedSent = await Promise.all(sentRequests.slice(0, 6).map(enrichRequestForRequester));

    let donorOverview: {
      donor: typeof donor;
      eligibility: ReturnType<typeof evaluateDonationEligibility>;
      metrics: ReturnType<typeof computeMetricsFromRequests>;
      incomingRequests: DonationRequestRecord[];
    } | null = null;

    if (donor) {
      const incoming = await dbRepo.listRequestsForDonor(donor.id);
      donorOverview = {
        donor,
        eligibility: evaluateDonationEligibility(donor.lastDonationDate, donor.age),
        metrics: computeMetricsFromRequests(incoming),
        incomingRequests: incoming.slice(0, 6),
      };
    }

    res.json({
      success: true,
      sentSummary: sentAnalytics.summary,
      charts: sentAnalytics.charts,
      recentSentRequests: enrichedSent,
      donorOverview,
      unreadNotifications: notifications.filter((n) => !n.isRead).length,
    });
  } catch (error) {
    next(error);
  }
}

export async function getIncomingRequests(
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
      throw new AppError('Donor profile required to view incoming requests.', 403);
    }

    const requests = await dbRepo.listRequestsForDonor(donor.id);
    const metrics = computeMetricsFromRequests(requests);

    res.json({
      success: true,
      donor,
      eligibility: evaluateDonationEligibility(donor.lastDonationDate, donor.age),
      metrics,
      requests,
    });
  } catch (error) {
    next(error);
  }
}

export async function getRequestDetails(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }
    const id = asCleanString(req.params.id, 64);
    const requestRecord = await dbRepo.findDonationRequestById(id);
    if (!requestRecord) {
      throw new AppError('Donation request not found.', 404);
    }

    const donor = await dbRepo.findDonorById(requestRecord.donorId);
    const isRequester =
      requestRecord.requesterUserId === req.user.id ||
      requestRecord.requesterEmail.toLowerCase() === req.user.email.toLowerCase();
    const isTargetDonor = Boolean(donor && donor.userId === req.user.id);
    const isAdmin = req.user.role === 'admin';

    if (!isRequester && !isTargetDonor && !isAdmin) {
      throw new AppError('You are not authorized to view this donation request.', 403);
    }

    const enriched = await enrichRequestForRequester(requestRecord);
    res.json({
      success: true,
      request: enriched,
    });
  } catch (error) {
    next(error);
  }
}

export async function respondToRequest(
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
      throw new AppError('Donor profile not found.', 404);
    }

    const id = asCleanString(req.params.id, 64);
    const existing = await dbRepo.findDonationRequestById(id);
    if (!existing || existing.donorId !== donor.id) {
      throw new AppError('Donation request not found for your donor profile.', 404);
    }
    if (existing.status !== 'pending') {
      throw new AppError(`Cannot accept or reject a request that is already ${existing.status}.`, 400);
    }

    const body = req.body as Record<string, unknown>;
    const status = body.status;
    if (status !== 'accepted' && status !== 'rejected') {
      throw new AppError('Decision status must be "accepted" or "rejected".', 400);
    }
    const responseNote = asCleanString(body.responseNote, 300);

    const updated = await dbRepo.updateDonationRequestStatus({
      id,
      status,
      changedByUserId: req.user.id,
      changedByName: donor.fullName,
      changedByRole: 'donor',
      note: responseNote || `Request ${status} by donor`,
      donorResponseNote: responseNote,
    });

    if (updated) {
      const notification = await dbRepo.createNotification({
        recipientUserId: updated.requesterUserId,
        recipientEmail: updated.requesterEmail,
        type: status === 'accepted' ? 'request_accepted' : 'request_rejected',
        title:
          status === 'accepted'
            ? `Donor Accepted Request (${updated.requestCode})`
            : `Donor Rejected Request (${updated.requestCode})`,
        message:
          status === 'accepted'
            ? `${donor.fullName} accepted your ${updated.requiredBloodGroup} blood request at ${updated.hospitalName}.`
            : `${donor.fullName} rejected request ${updated.requestCode}.`,
        relatedRequestId: updated.id,
        relatedDonorId: donor.id,
      });
      emitToUser(updated.requesterUserId, 'notification:new', notification);
      emitToUser(updated.requesterUserId, 'request:updated', updated);
      emitToAdmins('request:updated', updated);
    }

    res.json({
      success: true,
      message:
        status === 'accepted'
          ? 'Request accepted. Consented contact information is now visible to the requester.'
          : 'Request rejected.',
      request: updated,
    });
  } catch (error) {
    next(error);
  }
}

export async function cancelRequest(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }
    const id = asCleanString(req.params.id, 64);
    const existing = await dbRepo.findDonationRequestById(id);
    if (!existing) {
      throw new AppError('Donation request not found.', 404);
    }

    const donor = await dbRepo.findDonorById(existing.donorId);
    const isRequester =
      existing.requesterUserId === req.user.id ||
      existing.requesterEmail.toLowerCase() === req.user.email.toLowerCase();
    const isTargetDonor = Boolean(donor && donor.userId === req.user.id);
    const isAdmin = req.user.role === 'admin';

    if (!isRequester && !isTargetDonor && !isAdmin) {
      throw new AppError('Only the requester, assigned donor, or an administrator can cancel this request.', 403);
    }

    if (existing.status === 'completed' || existing.status === 'failed' || existing.status === 'rejected') {
      throw new AppError(`Cannot cancel a request that is already ${existing.status}.`, 400);
    }
    if (existing.status === 'cancelled') {
      throw new AppError('This request is already cancelled.', 400);
    }

    const body = req.body as Record<string, unknown>;
    const actorRole = isTargetDonor && !isRequester ? 'donor' : isRequester ? 'requester' : 'admin';
    const defaultNote =
      actorRole === 'donor'
        ? 'Cancelled by donor'
        : actorRole === 'admin'
        ? 'Cancelled by administrator'
        : 'Cancelled by requester';
    const reason = asCleanString(body.note, 300) || defaultNote;

    const updated = await dbRepo.updateDonationRequestStatus({
      id,
      status: 'cancelled',
      changedByUserId: req.user.id,
      changedByName: actorRole === 'donor' && donor ? donor.fullName : req.user.fullName,
      changedByRole: actorRole,
      note: reason,
      ...(actorRole === 'donor' ? { donorResponseNote: reason } : {}),
    });

    if (updated) {
      if (actorRole === 'donor') {
        const reqNotif = await dbRepo.createNotification({
          recipientUserId: updated.requesterUserId,
          recipientEmail: updated.requesterEmail,
          type: 'request_cancelled',
          title: `Donor Cancelled Request (${updated.requestCode})`,
          message: `${donor?.fullName ?? updated.donorName} cancelled request ${updated.requestCode} (${updated.hospitalName}). Reason: ${reason}`,
          relatedRequestId: updated.id,
          relatedDonorId: updated.donorId,
        });
        emitToUser(updated.requesterUserId, 'notification:new', reqNotif);
        emitToUser(updated.requesterUserId, 'request:updated', updated);
      } else if (donor) {
        const notification = await dbRepo.createNotification({
          recipientUserId: donor.userId,
          recipientEmail: donor.email,
          type: 'request_cancelled',
          title: `Request Cancelled (${updated.requestCode})`,
          message: `${existing.requesterName} cancelled request ${updated.requestCode} (${updated.hospitalName}).`,
          relatedRequestId: updated.id,
          relatedDonorId: donor.id,
        });
        emitToUser(donor.userId, 'notification:new', notification);
        emitToUser(donor.userId, 'request:updated', updated);
      }
      emitToAdmins('request:updated', updated);
    }

    res.json({
      success: true,
      message: `Donation request cancelled by ${actorRole}.`,
      request: updated ? await enrichRequestForRequester(updated) : null,
    });
  } catch (error) {
    next(error);
  }
}

export async function markDonationCompleted(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }
    const id = asCleanString(req.params.id, 64);
    const existing = await dbRepo.findDonationRequestById(id);
    if (!existing) {
      throw new AppError('Donation request not found.', 404);
    }

    const donor = await dbRepo.findDonorById(existing.donorId);
    const isRequester =
      existing.requesterUserId === req.user.id ||
      existing.requesterEmail.toLowerCase() === req.user.email.toLowerCase();
    const isTargetDonor = Boolean(donor && donor.userId === req.user.id);
    const isAdmin = req.user.role === 'admin';

    if (!isRequester && !isTargetDonor && !isAdmin) {
      throw new AppError('You are not authorized to confirm this donation.', 403);
    }

    // Business rule: Only an accepted request can become completed
    if (existing.status !== 'accepted') {
      throw new AppError(
        'Only an accepted donation request can be marked as completed after the donation takes place.',
        400
      );
    }

    const body = req.body as Record<string, unknown>;
    const parsedDate = body.donationDate ? parseOptionalDate(body.donationDate) : new Date();
    if (parsedDate === 'invalid' || !parsedDate) {
      throw new AppError('Donation date cannot be in the future.', 400);
    }
    const note = asCleanString(body.note, 300) || `Donation confirmed by ${req.user.fullName}`;

    const updated = await dbRepo.updateDonationRequestStatus({
      id,
      status: 'completed',
      changedByUserId: req.user.id,
      changedByName: req.user.fullName,
      changedByRole: req.user.role,
      note,
      donationDate: parsedDate,
    });

    // Update donor's lastDonationDate if newer
    if (donor) {
      const existingLast = donor.lastDonationDate ? new Date(donor.lastDonationDate).getTime() : 0;
      if (parsedDate.getTime() >= existingLast) {
        await dbRepo.updateDonorById(donor.id, {
          lastDonationDate: parsedDate,
        });
      }
    }

    if (updated) {
      // Notify the counterparty (or both)
      if (!isTargetDonor && donor) {
        const donorNotif = await dbRepo.createNotification({
          recipientUserId: donor.userId,
          recipientEmail: donor.email,
          type: 'donation_completed',
          title: `Donation Marked Completed (${updated.requestCode})`,
          message: `Thank you! Your ${updated.requiredBloodGroup} donation at ${updated.hospitalName} was confirmed as completed.`,
          relatedRequestId: updated.id,
          relatedDonorId: donor.id,
        });
        emitToUser(donor.userId, 'notification:new', donorNotif);
        emitToUser(donor.userId, 'request:updated', updated);
      }

      if (!isRequester) {
        const reqNotif = await dbRepo.createNotification({
          recipientUserId: updated.requesterUserId,
          recipientEmail: updated.requesterEmail,
          type: 'donation_completed',
          title: `Donation Completed (${updated.requestCode})`,
          message: `The ${updated.requiredBloodGroup} blood donation with ${updated.donorName} at ${updated.hospitalName} has been completed.`,
          relatedRequestId: updated.id,
          relatedDonorId: updated.donorId,
        });
        emitToUser(updated.requesterUserId, 'notification:new', reqNotif);
        emitToUser(updated.requesterUserId, 'request:updated', updated);
      }
      emitToAdmins('request:updated', updated);
    }

    res.json({
      success: true,
      message: 'Donation marked as completed and recorded in permanent donation history.',
      request: updated ? await enrichRequestForRequester(updated) : null,
    });
  } catch (error) {
    next(error);
  }
}

export async function markDonationFailed(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }
    const id = asCleanString(req.params.id, 64);
    const existing = await dbRepo.findDonationRequestById(id);
    if (!existing) {
      throw new AppError('Donation request not found.', 404);
    }

    const donor = await dbRepo.findDonorById(existing.donorId);
    const isRequester =
      existing.requesterUserId === req.user.id ||
      existing.requesterEmail.toLowerCase() === req.user.email.toLowerCase();
    const isTargetDonor = Boolean(donor && donor.userId === req.user.id);
    const isAdmin = req.user.role === 'admin';

    if (!isRequester && !isTargetDonor && !isAdmin) {
      throw new AppError('You are not authorized to update this donation request.', 403);
    }

    if (existing.status !== 'accepted') {
      throw new AppError(
        'Only an accepted donation request can be marked as failed.',
        400
      );
    }

    const body = req.body as Record<string, unknown>;
    const failureReason = asCleanString(body.failureReason, 300);
    if (failureReason.length < 3) {
      throw new AppError('A failure reason (at least 3 characters) is required when marking a donation as failed.', 400);
    }

    const updated = await dbRepo.updateDonationRequestStatus({
      id,
      status: 'failed',
      changedByUserId: req.user.id,
      changedByName: req.user.fullName,
      changedByRole: req.user.role,
      note: `Marked failed: ${failureReason}`,
      failureReason,
    });

    if (updated) {
      if (!isTargetDonor && donor) {
        const donorNotif = await dbRepo.createNotification({
          recipientUserId: donor.userId,
          recipientEmail: donor.email,
          type: 'donation_failed',
          title: `Donation Marked Failed (${updated.requestCode})`,
          message: `Request ${updated.requestCode} was marked failed. Reason: ${failureReason}`,
          relatedRequestId: updated.id,
          relatedDonorId: donor.id,
        });
        emitToUser(donor.userId, 'notification:new', donorNotif);
        emitToUser(donor.userId, 'request:updated', updated);
      }

      if (!isRequester) {
        const reqNotif = await dbRepo.createNotification({
          recipientUserId: updated.requesterUserId,
          recipientEmail: updated.requesterEmail,
          type: 'donation_failed',
          title: `Donation Marked Failed (${updated.requestCode})`,
          message: `Request ${updated.requestCode} with ${updated.donorName} was marked failed. Reason: ${failureReason}`,
          relatedRequestId: updated.id,
          relatedDonorId: updated.donorId,
        });
        emitToUser(updated.requesterUserId, 'notification:new', reqNotif);
        emitToUser(updated.requesterUserId, 'request:updated', updated);
      }
      emitToAdmins('request:updated', updated);
    }

    res.json({
      success: true,
      message: 'Donation recorded as failed with reason.',
      request: updated ? await enrichRequestForRequester(updated) : null,
    });
  } catch (error) {
    next(error);
  }
}

export async function getDonationHistory(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const statusFilter = asCleanString(req.query.status, 24).toLowerCase();
    const scope = asCleanString(req.query.scope, 24).toLowerCase() || 'all';
    const search = asCleanString(req.query.search, 100).toLowerCase();
    const startDateRaw = asCleanString(req.query.startDate, 32);
    const endDateRaw = asCleanString(req.query.endDate, 32);

    const startTime = startDateRaw ? new Date(`${startDateRaw}T00:00:00.000Z`).getTime() : null;
    const endTime = endDateRaw ? new Date(`${endDateRaw}T23:59:59.999Z`).getTime() : null;

    let scopedRecords: DonationRequestRecord[];

    if (req.user && scope === 'sent') {
      scopedRecords = await dbRepo.listRequestsForUser({
        userId: req.user.id,
        email: req.user.email,
      });
    } else if (req.user && scope === 'received') {
      const donor = await dbRepo.findDonorByUserId(req.user.id);
      scopedRecords = donor ? await dbRepo.listRequestsForDonor(donor.id) : [];
    } else if (req.user && scope === 'mine') {
      const donor = await dbRepo.findDonorByUserId(req.user.id);
      const sent = await dbRepo.listRequestsForUser({
        userId: req.user.id,
        email: req.user.email,
      });
      const received = donor ? await dbRepo.listRequestsForDonor(donor.id) : [];
      const map = new Map<string, DonationRequestRecord>();
      for (const r of sent) map.set(r.id, r);
      for (const r of received) map.set(r.id, r);
      scopedRecords = Array.from(map.values()).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
    } else {
      // Default ('all' or 'admin'): load real DB DonationRequest records for the History section
      scopedRecords = await dbRepo.listAllDonationRequests();
    }

    // Apply donor name/ID search and date range filters before computing summary & charts
    const dateAndSearchFiltered = scopedRecords.filter((item) => {
      if (startTime !== null && !Number.isNaN(startTime)) {
        const createdMs = new Date(item.createdAt).getTime();
        if (createdMs < startTime) return false;
      }
      if (endTime !== null && !Number.isNaN(endTime)) {
        const createdMs = new Date(item.createdAt).getTime();
        if (createdMs > endTime) return false;
      }
      if (search) {
        const hay = `${item.requestCode} ${item.donorName} ${item.requiredBloodGroup} ${item.hospitalName} ${item.hospitalLocation}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const analytics = buildChartAggregations(dateAndSearchFiltered);

    const validStatuses: RequestStatus[] = [
      'pending',
      'accepted',
      'rejected',
      'cancelled',
      'completed',
      'failed',
    ];

    const tableRows = dateAndSearchFiltered.filter((item) => {
      if (statusFilter && statusFilter !== 'all' && (validStatuses as string[]).includes(statusFilter)) {
        if (item.status !== statusFilter) return false;
      }
      return true;
    });

    const currentUser = req.user;
    const enriched = await Promise.all(
      tableRows.map(async (item) => {
        const isParty =
          Boolean(currentUser) &&
          (currentUser!.role === 'admin' ||
            item.requesterUserId === currentUser!.id ||
            item.requesterEmail.toLowerCase() === currentUser!.email.toLowerCase() ||
            item.donorUserId === currentUser!.id);

        if (isParty) {
          return enrichRequestForRequester(item);
        }

        // Public / third-party history view: protect private phone & email fields
        return {
          ...item,
          requesterPhone: '',
          requesterEmail: '',
          city: '',
          district: '',
          state: '',
          donorPhone: null,
          donorEmail: null,
        };
      })
    );

    res.json({
      success: true,
      count: enriched.length,
      summary: analytics.summary,
      charts: analytics.charts,
      history: enriched.map((item) => ({
        ...item,
        requestDate: item.createdAt,
        responseDate:
          item.respondedAt || (item.status === 'cancelled' ? item.cancelledAt : null),
        finalStatus: item.status,
        unitsDonated: item.status === 'completed' ? 1 : 0,
      })),
    });
  } catch (error) {
    next(error);
  }
}

export async function getMyNotifications(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }
    const notifications = await dbRepo.listNotificationsForUser({
      userId: req.user.id,
      email: req.user.email,
    });
    res.json({
      success: true,
      unreadCount: notifications.filter((n) => !n.isRead).length,
      notifications,
    });
  } catch (error) {
    next(error);
  }
}

export async function markNotificationRead(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }
    const id = asCleanString(req.params.id, 64);
    const updated = await dbRepo.markNotificationRead({
      id,
      userId: req.user.id,
      email: req.user.email,
    });
    if (!updated) {
      throw new AppError('Notification not found.', 404);
    }
    res.json({
      success: true,
      notification: updated,
    });
  } catch (error) {
    next(error);
  }
}

export async function markAllNotificationsRead(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }
    await dbRepo.markAllNotificationsRead({
      userId: req.user.id,
      email: req.user.email,
    });
    res.json({
      success: true,
      message: 'All notifications marked as read.',
    });
  } catch (error) {
    next(error);
  }
}

export async function reportAccount(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Please sign in to submit an account report.', 401);
    }
    const body = req.body as Record<string, unknown>;
    const targetType = body.targetType === 'user' ? 'user' : 'donor';
    const targetId = asCleanString(body.targetId, 64);
    const reason = asCleanString(body.reason, 160);
    const details = asCleanString(body.details, 500);

    if (!targetId) {
      throw new AppError('Target account identifier is required.', 400);
    }
    if (reason.length < 3) {
      throw new AppError('Please specify a reason for reporting this account.', 400);
    }

    let targetName = '';
    let targetEmail = '';
    let targetUserId: string | null = null;

    if (targetType === 'donor') {
      const donor = await dbRepo.findDonorById(targetId);
      if (!donor) throw new AppError('Donor record not found.', 404);
      targetName = donor.fullName;
      targetEmail = donor.email;
      targetUserId = donor.userId;
      await dbRepo.updateDonorById(donor.id, {
        isReported: true,
        reportReason: reason,
      });
      if (donor.userId) {
        const u = await dbRepo.findUserById(donor.userId);
        await dbRepo.updateUser(donor.userId, {
          isReported: true,
          reportReason: reason,
          reportedCount: (u?.reportedCount ?? 0) + 1,
        });
      }
    } else {
      const user = await dbRepo.findUserById(targetId);
      if (!user) throw new AppError('User account not found.', 404);
      targetName = user.fullName;
      targetEmail = user.email;
      targetUserId = user.id;
      await dbRepo.updateUser(user.id, {
        isReported: true,
        reportReason: reason,
        reportedCount: (user.reportedCount ?? 0) + 1,
      });
    }

    const report = await dbRepo.createAccountReport({
      targetType,
      targetId,
      targetUserId,
      targetName,
      targetEmail,
      reportedByUserId: req.user.id,
      reportedByName: req.user.fullName,
      reason,
      details,
    });

    emitToAdmins('report:new', report);

    res.status(201).json({
      success: true,
      message: 'Account report submitted for administrator review.',
      report,
    });
  } catch (error) {
    next(error);
  }
}
