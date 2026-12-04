import { env } from '../config/env.js';
import prisma from '../config/db.js';

const DEFAULT_SESSION_MS = 12 * 60 * 60 * 1000;

export function sessionDurationMs() {
  const match = /^(\d+)\s*([smhd])$/.exec(String(env.JWT_EXPIRES_IN).trim());
  if (!match) {
    return DEFAULT_SESSION_MS;
  }
  const unitMs = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[match[2]];
  return Number(match[1]) * unitMs;
}

export function mfaKeyMaterial() {
  return env.MFA_ENCRYPTION_KEY || env.JWT_SECRET;
}

export async function createSession({ userId, organizationId, req }) {
  return prisma.session.create({
    data: {
      userId,
      organizationId,
      userAgent: req.get('user-agent')?.slice(0, 255) || null,
      ipAddress: req.ip ? String(req.ip).slice(0, 64) : null,
      expiresAt: new Date(Date.now() + sessionDurationMs()),
    },
  });
}

export async function revokeSession(sessionId, userId) {
  return prisma.session.updateMany({
    where: { id: sessionId, userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeOtherSessions(userId, currentSessionId) {
  return prisma.session.updateMany({
    where: {
      userId,
      revokedAt: null,
      ...(currentSessionId ? { id: { not: currentSessionId } } : {}),
    },
    data: { revokedAt: new Date() },
  });
}

export async function revokeAllSessionsTx(tx, userId) {
  return tx.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
