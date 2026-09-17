import express from 'express';
import {
  getAssets,
  getAssetById,
  createAsset,
  updateAsset,
  deleteAsset,
  exportAssets,
  getAssetMeta,
  getAssetPreview,
  assignAsset,
  returnAsset,
} from '../controllers/assetController.js';
import { bulkImportAssets } from '../controllers/bulkImportController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';
import { upload } from '../middlewares/uploadMiddleware.js';

const router = express.Router();

router.get('/meta', protect, getAssetMeta);
router.get('/preview', protect, getAssetPreview);
router.get('/export', protect, exportAssets);
router.get('/', protect, getAssets);
router.post('/', protect, authorize('ADMIN', 'MANAGER', 'IT'), upload.single('image'), createAsset);
router.post('/bulk-import', protect, authorize('ADMIN', 'MANAGER', 'IT'), bulkImportAssets);
router.get('/:id', protect, getAssetById);
router.post('/:id/assign', protect, authorize('ADMIN', 'MANAGER', 'IT'), assignAsset);
router.post('/:id/return', protect, authorize('ADMIN', 'MANAGER', 'IT'), returnAsset);
router.put('/:id', protect, authorize('ADMIN', 'MANAGER', 'IT'), upload.single('image'), updateAsset);
router.delete('/:id', protect, authorize('ADMIN'), deleteAsset);

export default router;