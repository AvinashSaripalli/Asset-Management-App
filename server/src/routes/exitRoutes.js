import express from 'express';
import {
  getExits,
  getExitById,
  createExit,
  updateExitChecklist,
  updateAssetCollectionItem,
} from '../controllers/exitController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', getExits);
router.get('/:id', getExitById);
router.post('/', authorize('ADMIN', 'HR'), createExit);
router.patch('/:id/checklist', authorize('ADMIN', 'HR', 'IT'), updateExitChecklist);
router.patch('/:id/assets/:collectionId', authorize('ADMIN', 'HR', 'IT'), updateAssetCollectionItem);

export default router;
