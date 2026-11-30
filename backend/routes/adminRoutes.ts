import { Router } from 'express';
import {
  deleteDonorAdmin,
  getAdminStats,
  getAllDonorsAdmin,
  getAllRequestsAdmin,
  getAllUsersAdmin,
  getAuditLogsAdmin,
  getContactMessagesAdmin,
  getReportsAdmin,
  markContactMessageReviewedAdmin,
  overrideRequestAdmin,
  resolveReportAdmin,
  toggleUserStatusAdmin,
  updateDonorAdmin,
} from '../controllers/adminController.ts';
import { authorize, protect } from '../middleware/auth.ts';

const router = Router();

router.use(protect, authorize('admin'));

router.get('/stats', getAdminStats);
router.get('/donors', getAllDonorsAdmin);
router.put('/donors/:id', updateDonorAdmin);
router.delete('/donors/:id', deleteDonorAdmin);
router.get('/users', getAllUsersAdmin);
router.patch('/users/:id/status', toggleUserStatusAdmin);
router.get('/requests', getAllRequestsAdmin);
router.patch('/requests/:id', overrideRequestAdmin);
router.get('/audit-logs', getAuditLogsAdmin);
router.get('/reports', getReportsAdmin);
router.patch('/reports/:id', resolveReportAdmin);
router.get('/messages', getContactMessagesAdmin);
router.patch('/messages/:id', markContactMessageReviewedAdmin);

export default router;
