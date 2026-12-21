import prisma from '../config/db.js';

export const getNotifications = async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));
    const skip = (page - 1) * limit;

    const baseWhere = { organizationId: req.organizationId, userId: req.user.id };
    const where = req.query.unreadOnly === 'true' ? { ...baseWhere, read: false } : baseWhere;

    const [notifications, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { ...baseWhere, read: false } }),
    ]);

    res.status(200).json({
      data: notifications,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      unreadCount,
    });
  } catch (error) {
    next(error);
  }
};

export const getUnreadCount = async (req, res, next) => {
  try {
    const count = await prisma.notification.count({
      where: { organizationId: req.organizationId, userId: req.user.id, read: false },
    });
    res.status(200).json({ count });
  } catch (error) {
    next(error);
  }
};

export const markAsRead = async (req, res, next) => {
  try {
    const existing = await prisma.notification.findFirst({
      where: { id: req.params.id, organizationId: req.organizationId, userId: req.user.id },
    });
    if (!existing) {
      return res.status(404).json({ message: 'Notification not found' });
    }
    const notification = await prisma.notification.update({
      where: { id: existing.id },
      data: { read: true, readAt: existing.readAt || new Date() },
    });
    res.status(200).json({ data: notification });
  } catch (error) {
    next(error);
  }
};

export const markAllAsRead = async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { organizationId: req.organizationId, userId: req.user.id, read: false },
      data: { read: true, readAt: new Date() },
    });
    res.status(200).json({ message: 'All notifications marked as read' });
  } catch (error) {
    next(error);
  }
};

export const deleteNotification = async (req, res, next) => {
  try {
    const result = await prisma.notification.deleteMany({
      where: { id: req.params.id, organizationId: req.organizationId, userId: req.user.id },
    });
    if (result.count === 0) {
      return res.status(404).json({ message: 'Notification not found' });
    }
    res.status(200).json({ message: 'Notification deleted' });
  } catch (error) {
    next(error);
  }
};
