import express from 'express';
import {
  getOnboardings,
  getOnboardingById,
  createOnboarding,
  updateOnboardingChecklist,
} from '../controllers/onboardingController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', getOnboardings);
router.get('/:id', getOnboardingById);
router.post('/', authorize('ADMIN', 'HR'), createOnboarding);
router.patch('/:id/checklist', authorize('ADMIN', 'HR', 'IT'), updateOnboardingChecklist);

export default router;
