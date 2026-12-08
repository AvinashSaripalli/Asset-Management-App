import { Router } from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import {
  getMyWorkspace,
  acknowledgeAssetReceipt,
  reportSelfServiceIssue,
} from '../controllers/selfServiceController.js';

const router = Router();

router.use(protect);

router.get('/my-workspace', getMyWorkspace);
router.post('/assets/:id/acknowledge', acknowledgeAssetReceipt);
router.post('/assets/:id/report-issue', reportSelfServiceIssue);

export default router;
