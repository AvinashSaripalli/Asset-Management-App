import { Router } from 'express';
import { generateQrToken, verifyQrToken } from '../services/qrCodeService.js';

const router = Router();

// POST /api/qr/generate
// Body: { assetId, action, amount? }
// Generates a signed token valid for 15 minutes.
router.post('/generate', (req, res) => {
  const { assetId, action, amount } = req.body;
  if (!assetId || !action) {
    return res.status(400).json({ message: 'assetId and action are required' });
  }
  const allowedActions = ['procure', 'return', 'repair', 'dispose'];
  if (!allowedActions.includes(action)) {
    return res.status(400).json({ message: 'Invalid action, must be one of: procure|return|repair|dispose' });
  }
  try {
    const { token, expiresAt } = generateQrToken({ assetId, action, amount });
    return res.json({ token, expiresAt: expiresAt.toISOString() });
  } catch (err) {
    console.error('QR generation error:', err);
    return res.status(500).json({ message: 'Failed to generate QR token' });
  }
});

// POST /api/scans/validate
// Body: { token }
// Verifies the token and returns decoded payload if valid.
router.post('/validate', (req, res) => {
  const { token } = req.body;
  if (!token) {
    return res.status(400).json({ message: 'token is required' });
  }
  try {
    const payload = verifyQrToken(token);
    return res.json({ valid: true, payload });
  } catch (err) {
    const status = err.statusCode || 400;
    return res.status(status).json({ valid: false, message: err.message });
  }
});

export default router;