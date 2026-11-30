import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  becomeDonor,
  cancelRequesterRequest,
  getDonorById,
  getMyDonorProfile,
  getPublicStats,
  requestDonorContact,
  respondToDonorRequest,
  searchDonors,
  trackRequesterRequests,
  updateMyDonorProfile,
} from '../controllers/donorController.ts';
import { authorize, optionalProtect, protect } from '../middleware/auth.ts';

const contactRequestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Request limit reached. Please wait a few minutes before sending more requests.',
  },
});

const router = Router();

router.get('/stats', getPublicStats);
router.get('/search', searchDonors);
router.get('/requests/track', trackRequesterRequests);
router.patch('/requests/:requestId/cancel', optionalProtect, cancelRequesterRequest);
router.post('/become-donor', protect, becomeDonor);
router.get('/me', protect, authorize('donor', 'admin'), getMyDonorProfile);
router.put('/me', protect, authorize('donor', 'admin'), updateMyDonorProfile);
router.patch('/me/requests/:requestId', protect, authorize('donor', 'admin'), respondToDonorRequest);
router.get('/:id', optionalProtect, getDonorById);
router.post('/:id/contact-request', contactRequestLimiter, optionalProtect, requestDonorContact);

export default router;
