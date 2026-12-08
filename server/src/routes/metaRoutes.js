import express from 'express';
import { protect, requirePermission } from '../middlewares/authMiddleware.js';
import { PERMISSIONS } from '../domain/permissions.js';
import {
  getDashboardSummary,
  listOrganizations,
  listCategories,
  createCategory,
  listLocations,
  createLocation,
  listDepartments,
  createDepartment,
  listModels,
  createModel,
  updateModel,
  listUsers,
  createCustodian,
  getUserCustody,
  processExitClearance,
  listAuditLogs,
  verifyAuditLogs,
  listRepairs,
} from '../controllers/metaController.js';

const router = express.Router();

router.use(protect);

router.get('/dashboard', requirePermission(PERMISSIONS.DASHBOARD_READ), getDashboardSummary);
router.get('/organizations', listOrganizations);
router.get('/categories', requirePermission(PERMISSIONS.ASSET_READ), listCategories);
router.post('/categories', requirePermission(PERMISSIONS.CATEGORY_MANAGE), createCategory);
router.get('/locations', requirePermission(PERMISSIONS.ASSET_READ), listLocations);
router.post('/locations', requirePermission(PERMISSIONS.LOCATION_MANAGE), createLocation);
router.get('/departments', requirePermission(PERMISSIONS.ASSET_READ), listDepartments);
router.post('/departments', requirePermission(PERMISSIONS.SETTINGS_MANAGE), createDepartment);
router.get('/models', requirePermission(PERMISSIONS.ASSET_READ), listModels);
router.post('/models', requirePermission(PERMISSIONS.MODEL_MANAGE), createModel);
router.put('/models/:id', requirePermission(PERMISSIONS.MODEL_MANAGE), updateModel);
router.get('/repairs', requirePermission(PERMISSIONS.ASSET_READ), listRepairs);
router.get('/users', requirePermission(PERMISSIONS.PEOPLE_READ), listUsers);
router.post('/users/custodians', requirePermission(PERMISSIONS.PEOPLE_MANAGE), createCustodian);
router.get('/users/:id/custody', requirePermission(PERMISSIONS.PEOPLE_READ), getUserCustody);
router.post(
  '/users/:id/exit-clearance',
  requirePermission(PERMISSIONS.PEOPLE_MANAGE),
  processExitClearance
);
router.get('/audit-logs/verify', requirePermission(PERMISSIONS.AUDIT_LOG_READ), verifyAuditLogs);
router.get('/audit-logs', requirePermission(PERMISSIONS.AUDIT_LOG_READ), listAuditLogs);

export default router;
