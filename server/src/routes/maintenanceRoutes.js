import express from 'express';
import {
  createMaintenance,
  getMaintenanceByAsset,
  getAllMaintenance,
  deleteMaintenance,
} from '../controllers/maintenanceController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.get('/', protect, getAllMaintenance);
router.post('/', protect, authorize('ADMIN', 'MANAGER'), createMaintenance);
router.get('/asset/:assetId', protect, getMaintenanceByAsset);
router.delete('/:id', protect, authorize('ADMIN'), deleteMaintenance);

export default router;
