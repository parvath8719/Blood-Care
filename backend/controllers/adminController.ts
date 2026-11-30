import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import type { RequestStatus } from '../models/DonationRequest.ts';
import { dbRepo } from '../utils/dbRepository.ts';
import { emitToUser } from '../utils/socket.ts';
import {
  asCleanString,
  isValidBloodGroup,
  isValidGender,
  isValidPhone,
  parseOptionalDate,
  parseValidAge,
} from '../utils/validation.ts';
import { buildChartAggregations } from './requestController.ts';

export async function getAdminStats(
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const [donorStats, users, messages, requests, reports, auditLogs] = await Promise.all([
      dbRepo.getDonorStats(),
      dbRepo.listUsers(),
      dbRepo.listContactMessages(),
      dbRepo.listAllDonationRequests(),
      dbRepo.listAccountReports(),
      dbRepo.listAuditLogs(),
    ]);

    const requestAnalytics = buildChartAggregations(requests);
    const unreadMessages = messages.filter((m) => m.status === 'new').length;
    const openReports = reports.filter((r) => r.status === 'open').length;

    res.json({
      success: true,
      stats: {
        ...donorStats,
        totalUsers: users.length,
        activeUsers: users.filter((u) => u.isActive).length,
        totalContactRequests: requests.length,
        totalDonationRequests: requests.length,
        completedDonations: requestAnalytics.summary.completed,
        pendingRequests: requestAnalytics.summary.pending,
        acceptedRequests: requestAnalytics.summary.accepted,
        rejectedRequests: requestAnalytics.summary.rejected,
        failedRequests: requestAnalytics.summary.failed,
        cancelledRequests: requestAnalytics.summary.cancelled,
        openReports,
        auditLogCount: auditLogs.length,
        totalMessages: messages.length,
        unreadMessages,
        charts: requestAnalytics.charts,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getAllDonorsAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const bloodGroup = asCleanString(req.query.bloodGroup, 10);
    const search = asCleanString(req.query.search, 100);
    const availability = req.query.availability;

    if (bloodGroup && !isValidBloodGroup(bloodGroup)) {
      throw new AppError('Invalid blood group filter.', 400);
    }

    const allDonors = await dbRepo.searchDonors({
      bloodGroup: bloodGroup || undefined,
      sortBy: 'recent',
    });

    const queryLower = search.toLowerCase();
    const filtered = allDonors.filter((donor) => {
      if (availability === 'available' && !donor.isAvailable) return false;
      if (availability === 'unavailable' && donor.isAvailable) return false;
      if (queryLower) {
        const haystack = `${donor.fullName} ${donor.email} ${donor.city} ${donor.district} ${donor.state}`.toLowerCase();
        if (!haystack.includes(queryLower)) return false;
      }
      return true;
    });

    res.json({
      success: true,
      count: filtered.length,
      donors: filtered,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateDonorAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required.', 401);
    const id = asCleanString(req.params.id, 64);
    if (!id) throw new AppError('Donor ID is required.', 400);

    const existing = await dbRepo.findDonorById(id);
    if (!existing) throw new AppError('Donor record not found.', 404);

    const body = req.body as Record<string, unknown>;
    const auditReason = asCleanString(body.auditReason, 300) || 'Administrative record correction';
    const updates: Record<string, unknown> = {};

    if (body.fullName !== undefined) {
      const fullName = asCleanString(body.fullName, 100);
      if (fullName.length < 2) throw new AppError('Full name must be at least 2 characters.', 400);
      updates.fullName = fullName;
    }
    if (body.phone !== undefined) {
      const phone = asCleanString(body.phone, 24);
      if (!isValidPhone(phone)) throw new AppError('Please enter a valid phone number.', 400);
      updates.phone = phone;
    }
    if (body.age !== undefined) {
      const age = parseValidAge(body.age);
      if (age === null) throw new AppError('Age must be between 18 and 65.', 400);
      updates.age = age;
    }
    if (body.gender !== undefined) {
      if (!isValidGender(body.gender)) throw new AppError('Invalid gender value.', 400);
      updates.gender = body.gender;
    }
    if (body.bloodGroup !== undefined) {
      if (!isValidBloodGroup(body.bloodGroup)) throw new AppError('Invalid blood group.', 400);
      updates.bloodGroup = body.bloodGroup;
    }
    if (body.state !== undefined) updates.state = asCleanString(body.state, 80);
    if (body.district !== undefined) updates.district = asCleanString(body.district, 80);
    if (body.city !== undefined) updates.city = asCleanString(body.city, 80);
    if (body.address !== undefined) updates.address = asCleanString(body.address, 300);
    if (body.lastDonationDate !== undefined) {
      const parsed = parseOptionalDate(body.lastDonationDate);
      if (parsed === 'invalid') throw new AppError('Invalid donation date.', 400);
      updates.lastDonationDate = parsed;
    }
    if (body.isAvailable !== undefined) {
      if (typeof body.isAvailable !== 'boolean') {
        throw new AppError('Availability status must be boolean.', 400);
      }
      updates.isAvailable = body.isAvailable;
    }

    const updated = await dbRepo.updateDonorById(id, updates);
    if (!updated) throw new AppError('Failed to update donor record.', 500);

    await dbRepo.createAuditLog({
      actorUserId: req.user.id,
      actorName: req.user.fullName,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      action: 'DONOR_RECORD_UPDATED',
      targetType: 'donor',
      targetId: updated.id,
      targetLabel: `${updated.fullName} (${updated.bloodGroup})`,
      reason: auditReason,
      changes: {
        previousBloodGroup: existing.bloodGroup,
        nextBloodGroup: updated.bloodGroup,
        previousAvailable: existing.isAvailable,
        nextAvailable: updated.isAvailable,
      },
    });

    res.json({
      success: true,
      message: 'Donor record updated and logged in audit trail.',
      donor: updated,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteDonorAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required.', 401);
    const id = asCleanString(req.params.id, 64);
    if (!id) throw new AppError('Donor ID is required.', 400);

    const deleted = await dbRepo.deleteDonorById(id);
    if (!deleted) throw new AppError('Donor record not found.', 404);

    await dbRepo.createAuditLog({
      actorUserId: req.user.id,
      actorName: req.user.fullName,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      action: 'DONOR_RECORD_DELETED',
      targetType: 'donor',
      targetId: deleted.id,
      targetLabel: `${deleted.fullName} (${deleted.email})`,
      reason: 'Removed by administrator',
      changes: { bloodGroup: deleted.bloodGroup, city: deleted.city },
    });

    res.json({
      success: true,
      message: 'Donor record deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
}

export async function getAllUsersAdmin(
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const users = await dbRepo.listUsers();
    res.json({
      success: true,
      users,
    });
  } catch (error) {
    next(error);
  }
}

export async function toggleUserStatusAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required.', 401);
    const id = asCleanString(req.params.id, 64);
    const body = req.body as { isActive?: unknown; reason?: unknown };
    if (typeof body.isActive !== 'boolean') {
      throw new AppError('isActive boolean is required.', 400);
    }

    const target = await dbRepo.findUserById(id);
    if (!target) throw new AppError('User account not found.', 404);
    if (target.role === 'admin' && !body.isActive) {
      throw new AppError('Administrator accounts cannot be deactivated here.', 400);
    }

    const reason = asCleanString(body.reason, 300) || (body.isActive ? 'Account reactivated' : 'Account suspended');
    const updated = await dbRepo.toggleUserActive(id, body.isActive);

    await dbRepo.createAuditLog({
      actorUserId: req.user.id,
      actorName: req.user.fullName,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      action: body.isActive ? 'USER_ACTIVATED' : 'USER_SUSPENDED',
      targetType: 'user',
      targetId: target.id,
      targetLabel: `${target.fullName} (${target.email})`,
      reason,
      changes: { previousActive: target.isActive, nextActive: body.isActive },
    });

    res.json({
      success: true,
      message: `Account ${body.isActive ? 'activated' : 'suspended'}.`,
      user: updated,
    });
  } catch (error) {
    next(error);
  }
}

export async function getAllRequestsAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const status = asCleanString(req.query.status, 24).toLowerCase();
    const search = asCleanString(req.query.search, 100).toLowerCase();

    const all = await dbRepo.listAllDonationRequests();
    const filtered = all.filter((item) => {
      if (status && status !== 'all' && item.status !== status) return false;
      if (search) {
        const hay = `${item.requestCode} ${item.donorName} ${item.requesterName} ${item.requesterEmail} ${item.hospitalName} ${item.requiredBloodGroup}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    res.json({
      success: true,
      count: filtered.length,
      requests: filtered,
    });
  } catch (error) {
    next(error);
  }
}

export async function overrideRequestAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required.', 401);
    const id = asCleanString(req.params.id, 64);
    const existing = await dbRepo.findDonationRequestById(id);
    if (!existing) throw new AppError('Donation request not found.', 404);

    const body = req.body as Record<string, unknown>;
    const nextStatus = body.status as RequestStatus;
    const validStatuses: RequestStatus[] = [
      'pending',
      'accepted',
      'rejected',
      'cancelled',
      'completed',
      'failed',
    ];
    if (!validStatuses.includes(nextStatus)) {
      throw new AppError('Please provide a valid request status.', 400);
    }

    const auditReason = asCleanString(body.auditReason, 300);
    if (auditReason.length < 3) {
      throw new AppError('An audit reason (min. 3 characters) is required when overriding a request record.', 400);
    }

    const failureReason =
      nextStatus === 'failed'
        ? asCleanString(body.failureReason, 300) || auditReason
        : existing.failureReason;

    const updated = await dbRepo.updateDonationRequestStatus({
      id,
      status: nextStatus,
      changedByUserId: req.user.id,
      changedByName: req.user.fullName,
      changedByRole: 'admin',
      note: `Admin record correction: ${auditReason}`,
      failureReason,
      donationDate: nextStatus === 'completed' ? new Date() : undefined,
    });

    await dbRepo.createAuditLog({
      actorUserId: req.user.id,
      actorName: req.user.fullName,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      action: 'REQUEST_STATUS_CORRECTED',
      targetType: 'request',
      targetId: existing.id,
      targetLabel: `${existing.requestCode} (${existing.donorName})`,
      reason: auditReason,
      changes: { previousStatus: existing.status, nextStatus },
    });

    if (updated) {
      emitToUser(updated.requesterUserId, 'request:updated', updated);
      emitToUser(updated.donorUserId, 'request:updated', updated);
    }

    res.json({
      success: true,
      message: 'Request status updated with audit log entry.',
      request: updated,
    });
  } catch (error) {
    next(error);
  }
}

export async function getAuditLogsAdmin(
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const logs = await dbRepo.listAuditLogs();
    res.json({
      success: true,
      logs,
    });
  } catch (error) {
    next(error);
  }
}

export async function getReportsAdmin(
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const reports = await dbRepo.listAccountReports();
    res.json({
      success: true,
      reports,
    });
  } catch (error) {
    next(error);
  }
}

export async function resolveReportAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required.', 401);
    const id = asCleanString(req.params.id, 64);
    const body = req.body as Record<string, unknown>;
    const status = body.status === 'dismissed' ? 'dismissed' : 'resolved';
    const resolutionNote = asCleanString(body.resolutionNote, 300) || `Report ${status} by administrator`;
    const suspendTarget = body.suspendTarget === true;

    const updated = await dbRepo.updateAccountReport(id, {
      status,
      resolutionNote,
      resolvedByUserId: req.user.id,
    });
    if (!updated) throw new AppError('Report record not found.', 404);

    if (suspendTarget && updated.targetUserId) {
      await dbRepo.toggleUserActive(updated.targetUserId, false);
    }
    if (updated.targetType === 'donor') {
      await dbRepo.updateDonorById(updated.targetId, {
        isReported: suspendTarget,
        ...(suspendTarget ? { isAvailable: false } : {}),
      });
    }

    await dbRepo.createAuditLog({
      actorUserId: req.user.id,
      actorName: req.user.fullName,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      action: suspendTarget ? 'REPORT_RESOLVED_ACCOUNT_SUSPENDED' : `REPORT_${status.toUpperCase()}`,
      targetType: 'report',
      targetId: updated.id,
      targetLabel: `${updated.targetName} (${updated.targetEmail})`,
      reason: resolutionNote,
      changes: { status, suspendTarget },
    });

    res.json({
      success: true,
      message: suspendTarget
        ? 'Report resolved and reported account suspended.'
        : `Report marked as ${status}.`,
      report: updated,
    });
  } catch (error) {
    next(error);
  }
}

export async function getContactMessagesAdmin(
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const messages = await dbRepo.listContactMessages();
    res.json({
      success: true,
      messages,
    });
  } catch (error) {
    next(error);
  }
}

export async function markContactMessageReviewedAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = asCleanString(req.params.id, 64);
    const updated = await dbRepo.markContactMessageReviewed(id);
    if (!updated) throw new AppError('Message not found.', 404);
    res.json({
      success: true,
      message: updated,
    });
  } catch (error) {
    next(error);
  }
}
