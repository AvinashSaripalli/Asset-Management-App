import { Router } from 'express';
import { protect, requirePermission } from '../middlewares/authMiddleware.js';
import { PERMISSIONS } from '../domain/permissions.js';
import {
  listVendors,
  createVendor,
  listContracts,
  createContract,
  listLicenses,
  createLicense,
  assignLicenseSeat,
  revokeLicenseSeat,
} from '../controllers/governanceController.js';

const router = Router();

router.use(protect);

router.get('/vendors', requirePermission(PERMISSIONS.ASSET_READ), listVendors);
router.post('/vendors', requirePermission(PERMISSIONS.SETTINGS_MANAGE), createVendor);

router.get('/contracts', requirePermission(PERMISSIONS.ASSET_READ), listContracts);
router.post('/contracts', requirePermission(PERMISSIONS.SETTINGS_MANAGE), createContract);

router.get('/licenses', requirePermission(PERMISSIONS.ASSET_READ), listLicenses);
router.post('/licenses', requirePermission(PERMISSIONS.SETTINGS_MANAGE), createLicense);
router.post('/licenses/:id/assign', requirePermission(PERMISSIONS.ASSET_ISSUE), assignLicenseSeat);
router.post('/licenses/:id/revoke/:assignmentId', requirePermission(PERMISSIONS.ASSET_RETURN), revokeLicenseSeat);

export default router;
