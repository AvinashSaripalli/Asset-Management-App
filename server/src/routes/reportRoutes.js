import express from 'express';
import { protect, requirePermission } from '../middlewares/authMiddleware.js';
import { PERMISSIONS } from '../domain/permissions.js';
import { getReport } from '../controllers/reportController.js';

const router = express.Router();

router.use(protect, requirePermission(PERMISSIONS.REPORT_READ));
router.get('/:type', getReport);

export default router;
