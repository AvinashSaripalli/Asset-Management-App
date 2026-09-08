import prisma from '../config/db.js';

export const logActivity = async ({ userId, action, entityType, entityId, details }) => {
  try {
    await prisma.auditLog.create({
      data: {
        userId,
        action,
        entityType,
        entityId,
        details: details || {},
      },
    });
  } catch (error) {
    console.error('Failed to log activity:', error.message);
  }
};
