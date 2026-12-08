import express from 'express';
import {
  getLocations,
  createLocation,
  updateLocation,
  deleteLocation,
} from '../controllers/locationController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.get('/', protect, getLocations);
router.post('/', protect, authorize('ADMIN', 'MANAGER'), createLocation);
router.put('/:id', protect, authorize('ADMIN', 'MANAGER'), updateLocation);
router.delete('/:id', protect, authorize('ADMIN'), deleteLocation);

export default router;
