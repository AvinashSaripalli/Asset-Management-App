import express from 'express';
import { protect, requirePermission } from '../middlewares/authMiddleware.js';
import { PERMISSIONS } from '../domain/permissions.js';
import {
  listAssets,
  getAsset,
  createAsset,
  updateAsset,
  issueAsset,
  returnAsset,
  transferAsset,
  createRepair,
  completeRepair,
  disposeAsset,
  archiveAsset,
} from '../controllers/assetController.js';

const router = express.Router();

router.use(protect);

router.get('/', requirePermission(PERMISSIONS.ASSET_READ), listAssets);
router.get('/:id', requirePermission(PERMISSIONS.ASSET_READ), getAsset);
router.post('/', requirePermission(PERMISSIONS.ASSET_CREATE), createAsset);
router.put('/:id', requirePermission(PERMISSIONS.ASSET_UPDATE), updateAsset);
router.post('/:id/issue', requirePermission(PERMISSIONS.ASSET_ISSUE), issueAsset);
router.post('/:id/return', requirePermission(PERMISSIONS.ASSET_RETURN), returnAsset);
router.post('/:id/transfer', requirePermission(PERMISSIONS.ASSET_TRANSFER), transferAsset);
router.post('/:id/repairs', requirePermission(PERMISSIONS.REPAIR_MANAGE), createRepair);
router.post(
  '/:id/repairs/:repairId/complete',
  requirePermission(PERMISSIONS.REPAIR_MANAGE),
  completeRepair
);
router.post('/:id/dispose', requirePermission(PERMISSIONS.ASSET_DISPOSE), disposeAsset);
router.delete('/:id', requirePermission(PERMISSIONS.ASSET_ARCHIVE), archiveAsset);

export default router;
