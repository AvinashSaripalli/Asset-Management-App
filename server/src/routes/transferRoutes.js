import express from 'express';
import {
  getCompanyTransfers,
  createCompanyTransfer,
  approveManagerTransfer,
  processHRTransfer,
  directUserTransfer,
} from '../controllers/transferController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/company', getCompanyTransfers);
router.post('/company', authorize('ADMIN', 'IT', 'MANAGER'), createCompanyTransfer);
router.patch('/company/:id/manager', authorize('ADMIN', 'MANAGER'), approveManagerTransfer);
router.patch('/company/:id/hr', authorize('ADMIN', 'HR'), processHRTransfer);

router.post('/user-to-user', authorize('ADMIN', 'IT'), directUserTransfer);

export default router;
