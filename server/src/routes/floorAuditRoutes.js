import express from 'express';
import { protect, requirePermission } from '../middlewares/authMiddleware.js';
import { PERMISSIONS } from '../domain/permissions.js';
import {
  getAuditLocations,
  getAuditSession,
  verifyScan,
  reconcileFloorAudit,
} from '../controllers/floorAuditController.js';

const router = express.Router();

router.use(protect, requirePermission(PERMISSIONS.FLOOR_AUDIT_RUN));

router.get('/locations', getAuditLocations);
router.get('/session/:locationId', getAuditSession);
router.post('/verify-scan', verifyScan);
router.post('/reconcile', reconcileFloorAudit);

export default router;
