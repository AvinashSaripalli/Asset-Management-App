import crypto from 'node:crypto';

export function stableStringify(value) {
  if (value === undefined || value === null) return 'null';
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  const keys = Object.keys(value).sort();
  return `{${keys
    .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
    .join(',')}}`;
}

export function computeAuditHash(entry) {
  const createdAt =
    entry.createdAt instanceof Date
      ? entry.createdAt.toISOString()
      : new Date(entry.createdAt).toISOString();

  const payload = {
    id: entry.id,
    organizationId: entry.organizationId,
    seq: Number(entry.seq),
    prevHash: entry.prevHash ?? null,
    actorId: entry.actorId ?? null,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId,
    summary: entry.summary ?? '',
    changes: entry.changes ?? null,
    ipAddress: entry.ipAddress ?? null,
    createdAt,
  };

  return crypto.createHash('sha256').update(stableStringify(payload)).digest('hex');
}
