import express from 'express';
import { getStats, getDepreciationReport } from '../controllers/dashboardController.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.get('/stats', protect, getStats);
router.get('/depreciation', protect, getDepreciationReport);

export default router;
