import express from 'express';
import { getUsers, getUserDirectory, updateUserRole, deleteUser } from '../controllers/userController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.get('/directory', protect, getUserDirectory);
router.get('/', protect, authorize('ADMIN'), getUsers);
router.put('/:id/role', protect, authorize('ADMIN'), updateUserRole);
router.delete('/:id', protect, authorize('ADMIN'), deleteUser);

export default router;
