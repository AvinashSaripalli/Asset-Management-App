import test from 'node:test';
import assert from 'node:assert/strict';
import { computeAuditHash, stableStringify } from './auditChain.js';

const baseEntry = {
  id: '11111111-1111-1111-1111-111111111111',
  organizationId: 'org-1',
  seq: 7,
  prevHash: 'a'.repeat(64),
  actorId: 'user-1',
  action: 'ASSET_UPDATED',
  entityType: 'ASSET',
  entityId: 'asset-1',
  summary: 'Updated asset',
  changes: { name: 'Laptop', status: 'AVAILABLE' },
  ipAddress: '127.0.0.1',
  createdAt: new Date('2026-12-05T10:00:00.000Z'),
};

test('audit hash is deterministic for identical entries', () => {
  assert.equal(computeAuditHash(baseEntry), computeAuditHash({ ...baseEntry }));
});

test('audit hash ignores JSON key ordering', () => {
  const reordered = {
    ...baseEntry,
    changes: { status: 'AVAILABLE', name: 'Laptop' },
  };
  assert.equal(computeAuditHash(baseEntry), computeAuditHash(reordered));
});

test('audit hash accepts Date or ISO timestamp for createdAt', () => {
  const isoEntry = { ...baseEntry, createdAt: baseEntry.createdAt.toISOString() };
  assert.equal(computeAuditHash(baseEntry), computeAuditHash(isoEntry));
});

test('audit hash changes when chained onto a different previous hash', () => {
  const forked = { ...baseEntry, prevHash: 'b'.repeat(64) };
  assert.notEqual(computeAuditHash(baseEntry), computeAuditHash(forked));
});

test('audit hash changes when the payload is tampered with', () => {
  const tampered = {
    ...baseEntry,
    changes: { name: 'Laptop', status: 'DISPOSED' },
  };
  assert.notEqual(computeAuditHash(baseEntry), computeAuditHash(tampered));
});

test('stable stringify preserves array order', () => {
  assert.notEqual(stableStringify([1, 2]), stableStringify([2, 1]));
});
