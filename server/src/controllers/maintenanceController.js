import prisma from '../config/db.js';
import { logActivity } from '../utils/auditLogger.js';

export const createMaintenance = async (req, res, next) => {
  try {
    const { assetId, description, cost, performedAt } = req.body;

    if (!assetId || !description) {
      return res.status(400).json({ message: 'Asset and description are required' });
    }

    const asset = await prisma.asset.findUnique({
      where: { id: assetId },
    });

    if (!asset) {
      return res.status(404).json({ message: 'Asset not found' });
    }

    const maintenance = await prisma.maintenance.create({
      data: {
        assetId,
        description,
        cost: cost || 0,
        performedAt: performedAt ? new Date(performedAt) : new Date(),
        performedById: req.user.id,
      },
    });

    if (asset.status !== 'LOST' && asset.status !== 'DISPOSED') {
      await prisma.asset.update({
        where: { id: assetId },
        data: { status: 'UNDER_REPAIR' },
      });
    }

    await logActivity({
      userId: req.user.id,
      action: 'MAINTENANCE',
      entityType: 'ASSET',
      entityId: assetId,
      details: { maintenanceId: maintenance.id, description },
    });

    res.status(201).json({ data: maintenance, message: 'Maintenance record created' });
  } catch (error) {
    next(error);
  }
};

export const getMaintenanceByAsset = async (req, res, next) => {
  try {
    const records = await prisma.maintenance.findMany({
      where: { assetId: req.params.assetId },
      include: {
        user: { select: { id: true, name: true } },
      },
      orderBy: { performedAt: 'desc' },
    });

    res.status(200).json({ data: records });
  } catch (error) {
    next(error);
  }
};

export const getAllMaintenance = async (req, res, next) => {
  try {
    const records = await prisma.maintenance.findMany({
      include: {
        asset: { select: { id: true, name: true, tagNumber: true } },
        user: { select: { id: true, name: true } },
      },
      orderBy: { performedAt: 'desc' },
    });

    res.status(200).json({ data: records });
  } catch (error) {
    next(error);
  }
};

export const deleteMaintenance = async (req, res, next) => {
  try {
    const existing = await prisma.maintenance.findUnique({
      where: { id: req.params.id },
    });

    if (!existing) {
      return res.status(404).json({ message: 'Maintenance record not found' });
    }

    await prisma.maintenance.delete({
      where: { id: req.params.id },
    });

    await logActivity({
      userId: req.user.id,
      action: 'DELETE',
      entityType: 'MAINTENANCE',
      entityId: req.params.id,
    });

    res.status(200).json({ message: 'Maintenance record deleted' });
  } catch (error) {
    next(error);
  }
};
