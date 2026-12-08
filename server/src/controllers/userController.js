import bcrypt from 'bcryptjs';
import prisma from '../config/db.js';

export const getUsers = async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        _count: { select: { createdAssets: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.status(200).json({ data: users });
  } catch (error) {
    next(error);
  }
};

export const getUserDirectory = async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        department: true,
        designation: true,
        company: true,
        phone: true,
      },
      orderBy: { name: 'asc' },
    });
    res.status(200).json({ data: users });
  } catch (error) {
    next(error);
  }
};

export const updateUserRole = async (req, res, next) => {
  try {
    const { role } = req.body;

    if (!['ADMIN', 'MANAGER', 'VIEWER', 'HR', 'IT', 'ACCOUNTS'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }

    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: { role },
      select: { id: true, name: true, email: true, role: true },
    });

    res.status(200).json({ data: user, message: 'User role updated' });
  } catch (error) {
    next(error);
  }
};

export const deleteUser = async (req, res, next) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ message: 'You cannot delete your own account' });
    }

    const existing = await prisma.user.findUnique({
      where: { id: req.params.id },
    });

    if (!existing) {
      return res.status(404).json({ message: 'User not found' });
    }

    await prisma.user.delete({
      where: { id: req.params.id },
    });

    res.status(200).json({ message: 'User deleted' });
  } catch (error) {
    next(error);
  }
};
