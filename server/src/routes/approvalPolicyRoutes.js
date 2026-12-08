import express from 'express';
import { protect, requirePermission } from '../middlewares/authMiddleware.js';
import { PERMISSIONS } from '../domain/permissions.js';
import {
  listApprovalPolicies,
  createApprovalPolicy,
  updateApprovalPolicy,
  archiveApprovalPolicy,
} from '../controllers/approvalController.js';

const router = express.Router();

router.use(protect);

router.get('/', requirePermission(PERMISSIONS.APPROVAL_READ), listApprovalPolicies);
router.post('/', requirePermission(PERMISSIONS.APPROVAL_POLICY_MANAGE), createApprovalPolicy);
router.put('/:id', requirePermission(PERMISSIONS.APPROVAL_POLICY_MANAGE), updateApprovalPolicy);
router.delete('/:id', requirePermission(PERMISSIONS.APPROVAL_POLICY_MANAGE), archiveApprovalPolicy);

export default router;
