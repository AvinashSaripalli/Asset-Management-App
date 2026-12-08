import express from 'express';
import { protect, requirePermission } from '../middlewares/authMiddleware.js';
import { PERMISSIONS } from '../domain/permissions.js';
import {
  listWorkOrders,
  getWorkOrder,
  createWorkOrder,
  updateWorkOrder,
  updateWorkOrderTask,
  listMaintenancePlans,
  createMaintenancePlan,
  updateMaintenancePlan,
  generateDueWorkOrders,
} from '../controllers/workOrderController.js';

const router = express.Router();
router.use(protect);

router.get('/', requirePermission(PERMISSIONS.ASSET_READ), listWorkOrders);
router.get('/plans', requirePermission(PERMISSIONS.ASSET_READ), listMaintenancePlans);
router.post('/plans', requirePermission(PERMISSIONS.REPAIR_MANAGE), createMaintenancePlan);
router.put('/plans/:id', requirePermission(PERMISSIONS.REPAIR_MANAGE), updateMaintenancePlan);
router.post('/generate-due', requirePermission(PERMISSIONS.REPAIR_MANAGE), generateDueWorkOrders);
router.post('/', requirePermission(PERMISSIONS.REPAIR_MANAGE), createWorkOrder);
router.get('/:id', requirePermission(PERMISSIONS.ASSET_READ), getWorkOrder);
router.put('/:id', requirePermission(PERMISSIONS.REPAIR_MANAGE), updateWorkOrder);
router.patch('/:id/tasks/:taskId', requirePermission(PERMISSIONS.REPAIR_MANAGE), updateWorkOrderTask);

export default router;
