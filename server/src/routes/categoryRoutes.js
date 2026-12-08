import express from 'express';
import {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../controllers/categoryController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.get('/', protect, getCategories);
router.post('/', protect, authorize('ADMIN', 'MANAGER'), createCategory);
router.put('/:id', protect, authorize('ADMIN', 'MANAGER'), updateCategory);
router.delete('/:id', protect, authorize('ADMIN'), deleteCategory);

export default router;
