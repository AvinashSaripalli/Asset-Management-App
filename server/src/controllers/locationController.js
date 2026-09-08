import prisma from '../config/db.js';
import { logActivity } from '../utils/auditLogger.js';

export const getLocations = async (req, res, next) => {
  try {
    const locations = await prisma.location.findMany({
      include: {
        _count: { select: { assets: true } },
      },
      orderBy: { name: 'asc' },
    });

    res.status(200).json({ data: locations });
  } catch (error) {
    next(error);
  }
};

export const createLocation = async (req, res, next) => {
  try {
    const { name, building, floor, room } = req.body;

    if (!name) {
      return res.status(400).json({ message: 'Location name is required' });
    }

    const location = await prisma.location.create({
      data: {
        name,
        building: building || null,
        floor: floor || null,
        room: room || null,
      },
    });

    await logActivity({
      userId: req.user.id,
      action: 'CREATE',
      entityType: 'LOCATION',
      entityId: location.id,
      details: { name: location.name },
    });

    res.status(201).json({ data: location, message: 'Location created successfully' });
  } catch (error) {
    next(error);
  }
};

export const updateLocation = async (req, res, next) => {
  try {
    const existing = await prisma.location.findUnique({
      where: { id: req.params.id },
    });

    if (!existing) {
      return res.status(404).json({ message: 'Location not found' });
    }

    const { name, building, floor, room } = req.body;

    const location = await prisma.location.update({
      where: { id: req.params.id },
      data: {
        name: name ?? existing.name,
        building: building ?? existing.building,
        floor: floor ?? existing.floor,
        room: room ?? existing.room,
      },
    });

    await logActivity({
      userId: req.user.id,
      action: 'UPDATE',
      entityType: 'LOCATION',
      entityId: location.id,
      details: { name: location.name },
    });

    res.status(200).json({ data: location, message: 'Location updated successfully' });
  } catch (error) {
    next(error);
  }
};

export const deleteLocation = async (req, res, next) => {
  try {
    const existing = await prisma.location.findUnique({
      where: { id: req.params.id },
    });

    if (!existing) {
      return res.status(404).json({ message: 'Location not found' });
    }

    await prisma.location.delete({
      where: { id: req.params.id },
    });

    await logActivity({
      userId: req.user.id,
      action: 'DELETE',
      entityType: 'LOCATION',
      entityId: req.params.id,
      details: { name: existing.name },
    });

    res.status(200).json({ message: 'Location deleted successfully' });
  } catch (error) {
    next(error);
  }
};
