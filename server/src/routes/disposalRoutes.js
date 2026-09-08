import express from 'express';
import {
  getDisposals,
  getDisposalById,
  createDisposal,
  approveManagerDisposal,
  processITDisposal,
} from '../controllers/disposalController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', getDisposals);
router.get('/:id', getDisposalById);
router.post('/', authorize('ADMIN', 'IT', 'MANAGER'), createDisposal);
router.patch('/:id/manager', authorize('ADMIN', 'MANAGER'), approveManagerDisposal);
router.patch('/:id/it', authorize('ADMIN', 'IT'), processITDisposal);

export default router;
