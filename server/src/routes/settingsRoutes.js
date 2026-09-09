import express from 'express';
import {
  getSettings,
  updateSettings,
  getEmailSettings,
  updateEmailSettings,
  sendTestEmailHandler,
} from '../controllers/settingsController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', getSettings);
router.put('/', authorize('ADMIN'), updateSettings);
router.get('/email', authorize('ADMIN'), getEmailSettings);
router.put('/email', authorize('ADMIN'), updateEmailSettings);
router.post('/email/test', authorize('ADMIN'), sendTestEmailHandler);

export default router;