import { Router } from 'express';
import { protect, requirePermission } from '../middlewares/authMiddleware.js';
import { PERMISSIONS } from '../domain/permissions.js';
import {
  listStockrooms,
  createStockroom,
  listStockItems,
  createStockItem,
  createStockMovement,
  listTransferOrders,
  createTransferOrder,
  receiveTransferOrder,
  listLoans,
  createLoan,
  returnLoan,
} from '../controllers/inventoryController.js';

const router = Router();
router.use(protect);

router.get('/stockrooms', requirePermission(PERMISSIONS.ASSET_READ), listStockrooms);
router.post('/stockrooms', requirePermission(PERMISSIONS.INVENTORY_MANAGE), createStockroom);
router.get('/stock-items', requirePermission(PERMISSIONS.ASSET_READ), listStockItems);
router.post('/stock-items', requirePermission(PERMISSIONS.INVENTORY_MANAGE), createStockItem);
router.post('/stock-movements', requirePermission(PERMISSIONS.INVENTORY_MANAGE), createStockMovement);

router.get('/transfers', requirePermission(PERMISSIONS.ASSET_READ), listTransferOrders);
router.post('/transfers', requirePermission(PERMISSIONS.ASSET_MOVE), createTransferOrder);
router.post('/transfers/:id/receive', requirePermission(PERMISSIONS.ASSET_MOVE), receiveTransferOrder);

router.get('/loans', requirePermission(PERMISSIONS.ASSET_READ), listLoans);
router.post('/loans', requirePermission(PERMISSIONS.ASSET_ASSIGN), createLoan);
router.post('/loans/:id/return', requirePermission(PERMISSIONS.ASSET_ASSIGN), returnLoan);

export default router;
