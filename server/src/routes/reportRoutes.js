import express from 'express';
import {
  getAssetRegisterReport,
  getAssignmentHistoryReport,
  getWarrantyReport,
  getAgeingDepreciationReport,
  getDisposalRegisterReport,
} from '../controllers/reportController.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/register', getAssetRegisterReport);
router.get('/assignment-history', getAssignmentHistoryReport);
router.get('/warranty', getWarrantyReport);
router.get('/ageing-depreciation', getAgeingDepreciationReport);
router.get('/disposal-register', getDisposalRegisterReport);

export default router;
