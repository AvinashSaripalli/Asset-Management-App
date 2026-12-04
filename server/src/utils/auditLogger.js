import prisma from '../config/db.js';

/**
 * Records an immutable audit trail entry. Accepts an optional Prisma transaction client `tx`.
 */
export async function recordAudit(
  { organizationId, actorId = null, action, entityType, entityId, summary, changes = null, ipAddress = null },
  tx = prisma
) {
  if (!organizationId || !action || !entityType || !entityId) return null;

  return tx.auditLog.create({
    data: {
      organizationId,
      actorId,
      action,
      entityType,
      entityId,
      summary,
      changes,
      ipAddress,
    },
  });
}
