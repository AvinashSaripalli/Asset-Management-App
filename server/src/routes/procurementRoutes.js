import express from 'express';
import {
  getProcurements,
  updateProcurementOrder,
} from '../controllers/procurementController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', getProcurements);
router.patch('/:id', authorize('ADMIN', 'IT', 'ACCOUNTS', 'MANAGER'), updateProcurementOrder);

export default router;
