import crypto from 'node:crypto';
import { withTransaction } from '../config/tenant.js';
import { computeAuditHash } from '../domain/auditChain.js';

async function writeAudit(
  tx,
  { organizationId, actorId = null, action, entityType, entityId, summary, changes = null, ipAddress = null }
) {
  const now = new Date();
  const id = crypto.randomUUID();

  // Atomically advance this tenant's chain tail. The RETURNING value on the
  // conflict branch exposes the previous hash under a row-level lock, which
  // serializes concurrent writers within an organization.
  const rows = await tx.$queryRaw`
    INSERT INTO "AuditChain" ("organizationId", "lastSeq", "lastHash")
    VALUES (${organizationId}, 1, NULL)
    ON CONFLICT ("organizationId")
    DO UPDATE SET "lastSeq" = "AuditChain"."lastSeq" + 1
    RETURNING "lastSeq", "lastHash"
  `;

  const seq = Number(rows[0].lastSeq);
  const prevHash = rows[0].lastHash || null;

  const hash = computeAuditHash({
    id,
    organizationId,
    seq,
    prevHash,
    actorId,
    action,
    entityType,
    entityId,
    summary,
    changes,
    ipAddress,
    createdAt: now,
  });

  await tx.$executeRaw`
    UPDATE "AuditChain" SET "lastHash" = ${hash} WHERE "organizationId" = ${organizationId}
  `;

  return tx.auditLog.create({
    data: {
      id,
      organizationId,
      actorId,
      action,
      entityType,
      entityId,
      summary: summary ?? '',
      changes,
      ipAddress,
      seq,
      prevHash,
      hash,
      createdAt: now,
    },
  });
}

/**
 * Records an immutable, hash-chained audit trail entry. Pass the active Prisma
 * transaction client as `tx` when the caller already holds one; otherwise the
 * entry is written in its own tenant-scoped transaction.
 */
export async function recordAudit(entry, tx = null) {
  if (!entry.organizationId || !entry.action || !entry.entityType || !entry.entityId) {
    return null;
  }
  if (tx) return writeAudit(tx, entry);
  return withTransaction(entry.organizationId, (client) => writeAudit(client, entry));
}
