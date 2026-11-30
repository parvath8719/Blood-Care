import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  cancelRequest,
  createDonationRequest,
  getDonationHistory,
  getIncomingRequests,
  getMyDashboardAnalytics,
  getMyNotifications,
  getMySentRequests,
  getRequestDetails,
  markAllNotificationsRead,
  markDonationCompleted,
  markDonationFailed,
  markNotificationRead,
  reportAccount,
  respondToRequest,
} from '../controllers/requestController.ts';
import { authorize, optionalProtect, protect } from '../middleware/auth.ts';

const createRequestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many donation requests submitted. Please wait a few minutes.',
  },
});

const router = Router();

// Donation Requests
router.post('/requests', createRequestLimiter, optionalProtect, createDonationRequest);
router.get('/requests/sent', protect, getMySentRequests);
router.get('/requests/dashboard', protect, getMyDashboardAnalytics);
router.get('/requests/incoming', protect, authorize('donor', 'admin'), getIncomingRequests);
router.get('/requests/:id', protect, getRequestDetails);
router.patch('/requests/:id/respond', protect, authorize('donor', 'admin'), respondToRequest);
router.patch('/requests/:id/cancel', protect, cancelRequest);
router.patch('/requests/:id/complete', protect, markDonationCompleted);
router.patch('/requests/:id/fail', protect, markDonationFailed);

// Donation History (public donor response history & statistics + optional auth scoping)
router.get('/history', optionalProtect, getDonationHistory);

// Notifications
router.get('/notifications', protect, getMyNotifications);
router.patch('/notifications/read-all', protect, markAllNotificationsRead);
router.patch('/notifications/:id/read', protect, markNotificationRead);

// Account Reporting
router.post('/reports', protect, reportAccount);

export default router;
