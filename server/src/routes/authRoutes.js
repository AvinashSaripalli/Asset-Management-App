import express from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import { mfaLimiter } from '../middlewares/rateLimit.js';
import {
  login,
  verifyMfa,
  setupMfa,
  enableMfa,
  disableMfa,
  regenerateRecoveryCodes,
  logout,
  getMe,
  getCsrfToken,
  listSessions,
  revokeSessionById,
  revokeAllSessions,
} from '../controllers/authController.js';

const router = express.Router();

router.post('/login', login);
router.post('/mfa/verify', mfaLimiter, verifyMfa);
router.post('/mfa/setup', protect, setupMfa);
router.post('/mfa/enable', protect, enableMfa);
router.post('/mfa/disable', protect, disableMfa);
router.post('/mfa/recovery-codes', protect, regenerateRecoveryCodes);
router.get('/sessions', protect, listSessions);
router.post('/sessions/revoke-all', protect, revokeAllSessions);
router.delete('/sessions/:id', protect, revokeSessionById);
router.post('/logout', protect, logout);
router.get('/me', protect, getMe);
router.get('/csrf', protect, getCsrfToken);

export default router;
