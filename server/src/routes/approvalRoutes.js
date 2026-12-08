import express from 'express';
import { protect, requirePermission } from '../middlewares/authMiddleware.js';
import { PERMISSIONS } from '../domain/permissions.js';
import {
  listApprovalInbox,
  getApprovalDetail,
  getPendingCount,
  submitDecision,
  cancelApprovalRequest,
  receiveApprovedProcurement,
  processApprovedDisposal,
  inspectReturnRequest,
  settleClaim,
} from '../controllers/approvalController.js';

const router = express.Router();

router.use(protect);

router.get('/', requirePermission(PERMISSIONS.APPROVAL_READ), listApprovalInbox);
router.get('/pending-count', requirePermission(PERMISSIONS.APPROVAL_READ), getPendingCount);
router.get('/:id', requirePermission(PERMISSIONS.APPROVAL_READ), getApprovalDetail);
router.post('/:id/decisions', requirePermission(PERMISSIONS.APPROVAL_DECIDE), submitDecision);
router.post('/:id/cancel', requirePermission(PERMISSIONS.APPROVAL_READ), cancelApprovalRequest);
router.post('/:id/receive-procurement', requirePermission(PERMISSIONS.PROCUREMENT_RECEIVE), receiveApprovedProcurement);
router.post('/:id/process-disposal', requirePermission(PERMISSIONS.ASSET_DISPOSE), processApprovedDisposal);
router.post('/:id/inspect-return', requirePermission(PERMISSIONS.ASSET_RETURN), inspectReturnRequest);
router.post('/recovery-claims/:claimId/settle', requirePermission(PERMISSIONS.APPROVAL_DECIDE), settleClaim);

export default router;
