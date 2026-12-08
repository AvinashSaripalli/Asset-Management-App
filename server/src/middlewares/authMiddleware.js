import jwt from 'jsonwebtoken';
import prisma from '../config/db.js';
import { env, mfaTokenSecret } from '../config/env.js';
import { runWithTenant } from '../config/tenantContext.js';
import { permissionsForRole, hasAllPermissions } from '../domain/permissions.js';

export const signToken = (user, sessionId) =>
  jwt.sign(
    {
      id: user.id,
      tv: user.tokenVersion ?? 0,
      org: user.organizationId,
      msp: Boolean(user.isMspOperator),
      typ: 'session',
      sid: sessionId,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );

export const signMfaToken = (user) =>
  jwt.sign(
    {
      id: user.id,
      tv: user.tokenVersion ?? 0,
      org: user.organizationId,
      msp: Boolean(user.isMspOperator),
      typ: 'mfa',
    },
    mfaTokenSecret,
    { expiresIn: '5m' }
  );

export const protect = async (req, res, next) => {
  let decoded;
  try {
    let token = req.cookies?.token;
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    decoded = jwt.verify(token, env.JWT_SECRET);
    if (!decoded?.id || !decoded?.org || decoded.typ !== 'session' || !decoded.sid) {
      return res.status(401).json({ message: 'Session expired. Please sign in again.' });
    }
  } catch {
    return res.status(401).json({ message: 'Session expired or invalid token' });
  }

  const requestedOrgId = req.headers['x-organization-id'];
  const activeOrgId =
    decoded.msp && requestedOrgId ? String(requestedOrgId) : decoded.org;

  const context = {
    actorOrgId: decoded.org,
    activeOrgId,
    userId: decoded.id,
    isMsp: Boolean(decoded.msp),
  };

  return runWithTenant(context, async () => {
    try {
      const user = await prisma.user.findUnique({
        where: { id: decoded.id },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isOperator: true,
          isMspOperator: true,
          organizationId: true,
          department: true,
          designation: true,
          status: true,
          tokenVersion: true,
          mfaEnabled: true,
        },
      });

      if (!user || !user.isOperator || user.status !== 'ACTIVE') {
        return res.status(401).json({ message: 'Invalid or unauthorized session' });
      }

      const session = await prisma.session.findFirst({
        where: {
          id: String(decoded.sid),
          userId: user.id,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
      });

      if (!session) {
        return res
          .status(401)
          .json({ message: 'Session has been revoked or expired. Please sign in again.' });
      }

      if (Number(decoded.tv ?? -1) !== Number(user.tokenVersion ?? 0)) {
        return res
          .status(401)
          .json({ message: 'Session has been revoked. Please sign in again.' });
      }

      if (user.organizationId !== decoded.org || Boolean(user.isMspOperator) !== Boolean(decoded.msp)) {
        return res.status(401).json({ message: 'Session is no longer valid. Please sign in again.' });
      }

      if (Date.now() - new Date(session.lastUsedAt).getTime() > 60_000) {
        await prisma.session.update({
          where: { id: session.id },
          data: { lastUsedAt: new Date() },
        });
      }

      if (activeOrgId !== user.organizationId) {
        const targetOrg = await prisma.organization.findUnique({
          where: { id: activeOrgId },
          select: { id: true },
        });
        if (!targetOrg) {
          return res.status(404).json({ message: 'Selected organization not found' });
        }
      }

      const { tokenVersion, ...safeUser } = user;
      req.user = { ...safeUser, permissions: permissionsForRole(safeUser.role) };
      req.organizationId = activeOrgId;
      req.sessionId = session.id;

      return next();
    } catch {
      return res.status(401).json({ message: 'Session expired or invalid token' });
    }
  });
};

export const requirePermission = (...permissions) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required' });
  }
  if (!hasAllPermissions(req.user, permissions)) {
    return res.status(403).json({
      message: 'Access denied. You do not have permission to perform this action.',
    });
  }
  return next();
};

export const authorize = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required' });
  }
  if (req.user.role === 'ADMIN' || allowedRoles.includes(req.user.role)) {
    return next();
  }
  return res.status(403).json({
    message: `Access denied. Required role: ${allowedRoles.join(', ')}`,
  });
};
