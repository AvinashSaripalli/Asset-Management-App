import prisma from '../config/db.js';

/**
 * Create in-app notifications for specific user IDs within an organization.
 * Non-fatal: notification failures should not abort primary business transactions.
 */
export async function notifyUsers({ organizationId, userIds, type = 'INFO', title, message, link = null, client = prisma }) {
  try {
    const uniqueIds = [...new Set((userIds || []).filter(Boolean))];
    if (!organizationId || uniqueIds.length === 0 || !title || !message) return [];

    await client.notification.createMany({
      data: uniqueIds.map((userId) => ({
        organizationId,
        userId,
        type,
        title,
        message,
        link,
      })),
    });
    return uniqueIds;
  } catch (err) {
    console.warn('Notification dispatch failed:', err.message);
    return [];
  }
}

/**
 * Create in-app notifications for all active users holding any of the given roles.
 */
export async function notifyRoles({
  organizationId,
  roles,
  excludeUserIds = [],
  type = 'INFO',
  title,
  message,
  link = null,
  client = prisma,
}) {
  try {
    const roleList = [...new Set((roles || []).filter(Boolean))];
    if (!organizationId || roleList.length === 0) return [];

    const recipients = await client.user.findMany({
      where: {
        organizationId,
        status: 'ACTIVE',
        role: { in: roleList },
        ...(excludeUserIds.length ? { id: { notIn: excludeUserIds.filter(Boolean) } } : {}),
      },
      select: { id: true },
    });

    return notifyUsers({
      organizationId,
      userIds: recipients.map((u) => u.id),
      type,
      title,
      message,
      link,
      client,
    });
  } catch (err) {
    console.warn('Role notification dispatch failed:', err.message);
    return [];
  }
}
