import express from 'express';
import {
  getReturns,
  getReturnById,
  createReturn,
  inspectIT,
  finalizeHR,
} from '../controllers/returnController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', getReturns);
router.get('/:id', getReturnById);
router.post('/', authorize('ADMIN', 'HR'), createReturn);
router.patch('/:id/it-inspect', authorize('ADMIN', 'IT'), inspectIT);
router.patch('/:id/hr-finalize', authorize('ADMIN', 'HR'), finalizeHR);

export default router;
