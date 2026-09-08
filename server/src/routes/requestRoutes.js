import express from 'express';
import {
  createRequest,
  getMyRequests,
  getApprovalQueue,
  getRequestById,
  processAction,
  getRequestStatuses,
} from '../controllers/requestController.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.get('/statuses', protect, getRequestStatuses);
router.get('/my', protect, getMyRequests);
router.get('/approvals', protect, getApprovalQueue);
router.get('/:id', protect, getRequestById);
router.post('/', protect, createRequest);
router.post('/:id/action', protect, processAction);

export default router;
