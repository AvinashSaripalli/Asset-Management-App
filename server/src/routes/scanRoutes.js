import { Router } from 'express';
import { startApprovalFromQr } from '../services/scanApprovalService.js';

const router = Router();

// POST /api/scan/start
// Body: { token: "<jwt from QR generation>" }
// Returns requestId, stageId, status, autoApproved, policyName
router.post('/start', async (req, res) => {
  const { token } = req.body;
  if (!token) {
    return res.status(400).json({ message: 'token is required' });
  }
  try {
    const { request, stage, policy, autoApprove } = await startApprovalFromQr(token);
    return res.json({
      requestId: request.id,
      stageId: stage.id,
      status: request.status,
      autoApproved: autoApprove,
      policyName: policy.name,
      message: autoApprove
        ? 'Request auto‑approved (amount within threshold).'
        : 'Approval request created – pending assigned approvers.',
    });
  } catch (err) {
    console.error('Scan‑to‑approval error:', err);
    return res.status(400).json({ message: err.message });
  }
});

export default router;