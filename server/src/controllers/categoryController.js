import prisma from '../config/db.js';
import { logActivity } from '../utils/auditLogger.js';

export const getCategories = async (req, res, next) => {
  try {
    const categories = await prisma.category.findMany({
      include: {
        _count: { select: { assets: true } },
      },
      orderBy: { name: 'asc' },
    });

    res.status(200).json({ data: categories });
  } catch (error) {
    next(error);
  }
};

export const createCategory = async (req, res, next) => {
  try {
    const { name, description } = req.body;

    if (!name) {
      return res.status(400).json({ message: 'Category name is required' });
    }

    const category = await prisma.category.create({
      data: { name, description },
    });

    await logActivity({
      userId: req.user.id,
      action: 'CREATE',
      entityType: 'CATEGORY',
      entityId: category.id,
      details: { name: category.name },
    });

    res.status(201).json({ data: category, message: 'Category created successfully' });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(400).json({ message: 'Category already exists' });
    }
    next(error);
  }
};

export const updateCategory = async (req, res, next) => {
  try {
    const existing = await prisma.category.findUnique({
      where: { id: req.params.id },
    });

    if (!existing) {
      return res.status(404).json({ message: 'Category not found' });
    }

    const { name, description } = req.body;

    const category = await prisma.category.update({
      where: { id: req.params.id },
      data: {
        name: name ?? existing.name,
        description: description ?? existing.description,
      },
    });

    await logActivity({
      userId: req.user.id,
      action: 'UPDATE',
      entityType: 'CATEGORY',
      entityId: category.id,
      details: { name: category.name },
    });

    res.status(200).json({ data: category, message: 'Category updated successfully' });
  } catch (error) {
    next(error);
  }
};

export const deleteCategory = async (req, res, next) => {
  try {
    const existing = await prisma.category.findUnique({
      where: { id: req.params.id },
    });

    if (!existing) {
      return res.status(404).json({ message: 'Category not found' });
    }

    await prisma.category.delete({
      where: { id: req.params.id },
    });

    await logActivity({
      userId: req.user.id,
      action: 'DELETE',
      entityType: 'CATEGORY',
      entityId: req.params.id,
      details: { name: existing.name },
    });

    res.status(200).json({ message: 'Category deleted successfully' });
  } catch (error) {
    next(error);
  }
};
