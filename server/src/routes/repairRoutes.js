import express from 'express';
import {
  getRepairs,
  getRepairById,
  createRepair,
  approveManager,
  approveAccounts,
  processIT,
} from '../controllers/repairController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', getRepairs);
router.get('/:id', getRepairById);
router.post('/', createRepair);
router.patch('/:id/manager', authorize('ADMIN', 'MANAGER'), approveManager);
router.patch('/:id/accounts', authorize('ADMIN', 'ACCOUNTS'), approveAccounts);
router.patch('/:id/it', authorize('ADMIN', 'IT'), processIT);

export default router;
