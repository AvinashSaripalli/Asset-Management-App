import prisma from '../config/db.js';

export const createNotification = async ({ userId, type, title, message, entityType, entityId }) => {
  try {
    if (!userId) return null;
    return await prisma.notification.create({
      data: {
        userId,
        type,
        title,
        message,
        entityType: entityType || null,
        entityId: entityId || null,
      },
    });
  } catch (error) {
    console.error('Failed to create notification:', error.message);
    return null;
  }
};

export const createBulkNotifications = async (userIds, { type, title, message, entityType, entityId }) => {
  try {
    if (!userIds || userIds.length === 0) return null;
    const uniqueIds = [...new Set(userIds.filter(Boolean))];
    if (uniqueIds.length === 0) return null;
    return await prisma.notification.createMany({
      data: uniqueIds.map((userId) => ({
        userId,
        type,
        title,
        message,
        entityType: entityType || null,
        entityId: entityId || null,
      })),
    });
  } catch (error) {
    console.error('Failed to create bulk notifications:', error.message);
    return null;
  }
};

export const notifyRole = async (role, { type, title, message, entityType, entityId }) => {
  try {
    const users = await prisma.user.findMany({
      where: { role },
      select: { id: true },
    });
    const userIds = users.map((u) => u.id);
    return await createBulkNotifications(userIds, { type, title, message, entityType, entityId });
  } catch (error) {
    console.error('Failed to notify role:', error.message);
    return null;
  }
};
