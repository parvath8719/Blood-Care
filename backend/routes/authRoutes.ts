import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  changePassword,
  getAdminSetupStatus,
  getCurrentUser,
  loginUser,
  registerDonor,
  registerStandardUser,
  setupFirstAdmin,
  updateAccountProfile,
} from '../controllers/authController.ts';
import { protect } from '../middleware/auth.ts';

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many authentication attempts. Please try again shortly.' },
});

const router = Router();

router.post('/register-user', authLimiter, registerStandardUser);
router.post('/register', authLimiter, registerDonor);
router.post('/login', authLimiter, loginUser);
router.get('/admin/status', getAdminSetupStatus);
router.post('/admin/setup', authLimiter, setupFirstAdmin);
router.get('/me', protect, getCurrentUser);
router.put('/profile', protect, updateAccountProfile);
router.put('/change-password', protect, changePassword);

export default router;
