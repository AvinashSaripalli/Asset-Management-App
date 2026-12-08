import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import prisma, { basePrisma } from '../config/db.js';
import { runWithTenant } from '../config/tenantContext.js';
import { env, isProduction, mfaTokenSecret } from '../config/env.js';
import { signToken, signMfaToken } from '../middlewares/authMiddleware.js';
import { permissionsForRole } from '../domain/permissions.js';
import { issueCsrfToken, clearCsrfToken, CSRF_COOKIE } from '../middlewares/csrf.js';
import { recordAudit } from '../utils/auditLogger.js';
import {
  generateSecret,
  buildOtpAuthUrl,
  verifyTotp,
} from '../domain/totp.js';
import {
  generateRecoveryCodes,
  hashRecoveryCode,
  findRecoveryCodeIndex,
} from '../domain/recoveryCodes.js';
import { encryptSecret, decryptSecret } from '../utils/secretBox.js';
import {
  mfaKeyMaterial,
  createSession,
  revokeSession,
  revokeOtherSessions,
} from '../utils/sessions.js';

const loginSchema = z.object({
  email: z.string().email('Valid corporate email is required'),
  password: z.string().min(1, 'Password is required'),
});

const mfaCodeSchema = z.object({
  code: z.string().trim().min(6, 'Enter your 6-digit code or a recovery code').max(32),
});

const mfaDisableSchema = z.object({
  password: z.string().min(1, 'Password is required'),
  code: z.string().trim().min(6, 'Enter your authenticator code').max(32),
});

const passwordSchema = z.object({
  password: z.string().min(1, 'Password is required'),
});

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
const SESSION_MS = 12 * 60 * 60 * 1000;
const MFA_COOKIE = 'mfa_token';
const MFA_CHALLENGE_MS = 5 * 60 * 1000;

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: isProduction,
  path: '/',
  maxAge: SESSION_MS,
};

const clearCookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: isProduction,
  path: '/',
};

const mfaCookieOptions = { ...clearCookieOptions, maxAge: MFA_CHALLENGE_MS };

function sessionUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isMspOperator: user.isMspOperator,
    organizationId: user.organizationId,
    organization: user.organization,
    department: user.department,
    designation: user.designation,
    mfaEnabled: Boolean(user.mfaEnabled),
    permissions: permissionsForRole(user.role),
  };
}

function lockUntilMessage(previousAttempts) {
  const wouldLock = (previousAttempts || 0) + 1 >= MAX_FAILED_ATTEMPTS;
  return wouldLock
    ? `Too many failed attempts. Account locked for ${LOCK_MINUTES} minutes.`
    : 'Invalid email or password';
}

async function completeLogin({ user, req, res, context }) {
  return runWithTenant(context, async () => {
    const freshUser = await prisma.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() },
    });

    const session = await createSession({
      userId: user.id,
      organizationId: user.organizationId,
      req,
    });

    await recordAudit({
      organizationId: user.organizationId,
      actorId: user.id,
      action: 'LOGIN',
      entityType: 'USER',
      entityId: user.id,
      summary: `${user.name} signed in`,
      ipAddress: req.ip,
    });

    const token = signToken(freshUser, session.id);
    res.cookie('token', token, cookieOptions);
    res.clearCookie(MFA_COOKIE, clearCookieOptions);
    issueCsrfToken(res);

    return res.json({
      user: sessionUser({ ...user, mfaEnabled: freshUser.mfaEnabled }),
    });
  });
}

export const login = async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    const { email, password } = loginSchema.parse(req.body);
    const normalizedEmail = email.toLowerCase().trim();

    const rows = await basePrisma.$queryRaw`SELECT * FROM auth_lookup_user(${normalizedEmail})`;
    const row = rows[0];

    if (!row || !row.password) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const user = {
      ...row,
      organization: {
        id: row.organizationId,
        name: row.organizationName,
        slug: row.organizationSlug,
        currency: row.organizationCurrency,
      },
    };

    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      const minutesLeft = Math.max(1, Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000));
      return res.status(429).json({
        message: `Account temporarily locked after repeated failures. Try again in ${minutesLeft} minute(s).`,
      });
    }

    if (!user.isOperator) {
      return res.status(403).json({
        message: 'Portal access is restricted to authorized operators (Admin, IT, HR, Finance, Manager).',
      });
    }

    if (user.status !== 'ACTIVE') {
      return res.status(403).json({ message: 'This account is not active. Contact an administrator.' });
    }

    const validPassword = await bcrypt.compare(password, user.password);

    const context = {
      actorOrgId: user.organizationId,
      activeOrgId: user.organizationId,
      userId: user.id,
      isMsp: Boolean(user.isMspOperator),
    };

    if (!validPassword) {
      await runWithTenant(context, async () => {
        const attempts = (user.failedLoginAttempts || 0) + 1;
        const lockUntil = attempts >= MAX_FAILED_ATTEMPTS
          ? new Date(Date.now() + LOCK_MINUTES * 60000)
          : null;

        await prisma.user.update({
          where: { id: user.id },
          data: {
            failedLoginAttempts: lockUntil ? 0 : attempts,
            lockedUntil: lockUntil,
          },
        });

        await recordAudit({
          organizationId: user.organizationId,
          actorId: user.id,
          action: 'LOGIN_FAILED',
          entityType: 'USER',
          entityId: user.id,
          summary: `Failed sign-in attempt for ${user.email}`,
          ipAddress: req.ip,
        });
      });

      return res.status(401).json({
        message: lockUntilMessage(user.failedLoginAttempts),
      });
    }

    if (user.mfaEnabled) {
      await runWithTenant(context, async () => {
        await prisma.user.update({
          where: { id: user.id },
          data: { failedLoginAttempts: 0, lockedUntil: null },
        });
      });

      res.cookie(MFA_COOKIE, signMfaToken(user), mfaCookieOptions);
      issueCsrfToken(res);
      return res.json({ mfaRequired: true });
    }

    return completeLogin({ user, req, res, context });
  } catch (err) {
    next(err);
  }
};

export const verifyMfa = async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    const { code } = mfaCodeSchema.parse(req.body || {});

    let decoded;
    try {
      const token = req.cookies?.[MFA_COOKIE];
      if (!token) {
        return res.status(401).json({ message: 'Verification session expired. Please sign in again.' });
      }
      decoded = jwt.verify(token, mfaTokenSecret);
    } catch {
      return res.status(401).json({ message: 'Verification session expired. Please sign in again.' });
    }

    if (!decoded?.id || !decoded?.org || decoded.typ !== 'mfa') {
      return res.status(401).json({ message: 'Verification session expired. Please sign in again.' });
    }

    const context = {
      actorOrgId: decoded.org,
      activeOrgId: decoded.org,
      userId: decoded.id,
      isMsp: Boolean(decoded.msp),
    };

    return runWithTenant(context, async () => {
      try {
        const user = await prisma.user.findUnique({
          where: { id: decoded.id },
          include: {
            organization: {
              select: { id: true, name: true, slug: true, currency: true },
            },
          },
        });

        if (
          !user ||
          !user.isOperator ||
          user.status !== 'ACTIVE' ||
          user.organizationId !== decoded.org ||
          Boolean(user.isMspOperator) !== Boolean(decoded.msp) ||
          Number(decoded.tv ?? -1) !== Number(user.tokenVersion ?? 0)
        ) {
          return res.status(401).json({ message: 'Invalid or unauthorized session' });
        }

        if (!user.mfaEnabled || !user.mfaSecret) {
          return res.status(400).json({ message: 'Multi-factor authentication is not enabled for this account' });
        }

        let matched = false;
        let consumedIndex = -1;

        if (/^\d{6}$/.test(code)) {
          const secret = decryptSecret(user.mfaSecret, mfaKeyMaterial());
          matched = verifyTotp(secret, code);
        }

        if (!matched) {
          consumedIndex = findRecoveryCodeIndex(code, user.mfaRecoveryCodes, mfaKeyMaterial());
          matched = consumedIndex >= 0;
        }

        if (!matched) {
          await recordAudit({
            organizationId: user.organizationId,
            actorId: user.id,
            action: 'MFA_FAILED',
            entityType: 'USER',
            entityId: user.id,
            summary: `Failed multi-factor verification for ${user.email}`,
            ipAddress: req.ip,
          });
          return res.status(401).json({ message: 'Invalid verification code' });
        }

        const data = {
          failedLoginAttempts: 0,
          lockedUntil: null,
          lastLoginAt: new Date(),
        };
        if (consumedIndex >= 0) {
          data.mfaRecoveryCodes = user.mfaRecoveryCodes.filter((_, index) => index !== consumedIndex);
        }

        const freshUser = await prisma.user.update({ where: { id: user.id }, data });
        const session = await createSession({
          userId: user.id,
          organizationId: user.organizationId,
          req,
        });

        await recordAudit({
          organizationId: user.organizationId,
          actorId: user.id,
          action: 'LOGIN',
          entityType: 'USER',
          entityId: user.id,
          summary: `${user.name} signed in with multi-factor authentication`,
          ipAddress: req.ip,
        });

        res.cookie('token', signToken(freshUser, session.id), cookieOptions);
        res.clearCookie(MFA_COOKIE, clearCookieOptions);
        issueCsrfToken(res);

        return res.json({
          user: sessionUser({ ...user, mfaEnabled: true, organization: user.organization }),
        });
      } catch (err) {
        return next(err);
      }
    });
  } catch (err) {
    return next(err);
  }
};

export const setupMfa = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, email: true, name: true, mfaEnabled: true },
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    if (user.mfaEnabled) {
      return res.status(400).json({ message: 'Multi-factor authentication is already enabled' });
    }

    const secret = generateSecret();
    await prisma.user.update({
      where: { id: user.id },
      data: { mfaPendingSecret: encryptSecret(secret, mfaKeyMaterial()) },
    });

    return res.json({
      secret,
      otpauthUrl: buildOtpAuthUrl({
        secret,
        accountName: user.email,
        issuer: env.MFA_ISSUER,
      }),
    });
  } catch (err) {
    return next(err);
  }
};

export const enableMfa = async (req, res, next) => {
  try {
    const { code } = mfaCodeSchema.parse(req.body || {});
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        email: true,
        name: true,
        mfaEnabled: true,
        mfaPendingSecret: true,
      },
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    if (user.mfaEnabled) {
      return res.status(400).json({ message: 'Multi-factor authentication is already enabled' });
    }
    if (!user.mfaPendingSecret) {
      return res.status(400).json({ message: 'Start MFA setup before enabling it' });
    }

    const secret = decryptSecret(user.mfaPendingSecret, mfaKeyMaterial());
    if (!verifyTotp(secret, code)) {
      return res.status(401).json({ message: 'Invalid authenticator code' });
    }

    const recoveryCodes = generateRecoveryCodes(10);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        mfaSecret: user.mfaPendingSecret,
        mfaPendingSecret: null,
        mfaEnabled: true,
        mfaEnabledAt: new Date(),
        mfaRecoveryCodes: recoveryCodes.map((entry) => hashRecoveryCode(entry, mfaKeyMaterial())),
      },
    });

    await recordAudit({
      organizationId: req.user.organizationId,
      actorId: req.user.id,
      action: 'MFA_ENABLED',
      entityType: 'USER',
      entityId: user.id,
      summary: `${user.name} enabled multi-factor authentication`,
      ipAddress: req.ip,
    });

    return res.json({
      message: 'Multi-factor authentication enabled',
      recoveryCodes,
    });
  } catch (err) {
    return next(err);
  }
};

export const disableMfa = async (req, res, next) => {
  try {
    const { password, code } = mfaDisableSchema.parse(req.body || {});
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        name: true,
        password: true,
        mfaEnabled: true,
        mfaSecret: true,
        mfaRecoveryCodes: true,
      },
    });

    if (!user || !user.password) {
      return res.status(401).json({ message: 'Invalid password' });
    }
    if (!user.mfaEnabled) {
      return res.status(400).json({ message: 'Multi-factor authentication is not enabled' });
    }
    if (!(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: 'Invalid password' });
    }

    let matched = false;
    if (/^\d{6}$/.test(code) && user.mfaSecret) {
      matched = verifyTotp(decryptSecret(user.mfaSecret, mfaKeyMaterial()), code);
    }
    if (!matched) {
      matched = findRecoveryCodeIndex(code, user.mfaRecoveryCodes, mfaKeyMaterial()) >= 0;
    }
    if (!matched) {
      return res.status(401).json({ message: 'Invalid authenticator code' });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        mfaEnabled: false,
        mfaSecret: null,
        mfaPendingSecret: null,
        mfaRecoveryCodes: [],
        mfaEnabledAt: null,
      },
    });

    await revokeOtherSessions(user.id, req.sessionId);

    await recordAudit({
      organizationId: req.user.organizationId,
      actorId: req.user.id,
      action: 'MFA_DISABLED',
      entityType: 'USER',
      entityId: user.id,
      summary: `${user.name} disabled multi-factor authentication`,
      ipAddress: req.ip,
    });

    return res.json({ message: 'Multi-factor authentication disabled' });
  } catch (err) {
    return next(err);
  }
};

export const regenerateRecoveryCodes = async (req, res, next) => {
  try {
    const { password } = passwordSchema.parse(req.body || {});
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, name: true, password: true, mfaEnabled: true },
    });

    if (!user || !user.password) {
      return res.status(401).json({ message: 'Invalid password' });
    }
    if (!(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: 'Invalid password' });
    }
    if (!user.mfaEnabled) {
      return res.status(400).json({ message: 'Multi-factor authentication is not enabled' });
    }

    const recoveryCodes = generateRecoveryCodes(10);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        mfaRecoveryCodes: recoveryCodes.map((entry) => hashRecoveryCode(entry, mfaKeyMaterial())),
      },
    });

    await recordAudit({
      organizationId: req.user.organizationId,
      actorId: req.user.id,
      action: 'MFA_RECOVERY_CODES_REGENERATED',
      entityType: 'USER',
      entityId: user.id,
      summary: `${user.name} regenerated MFA recovery codes`,
      ipAddress: req.ip,
    });

    return res.json({
      message: 'Recovery codes regenerated',
      recoveryCodes,
    });
  } catch (err) {
    return next(err);
  }
};

export const logout = async (req, res, next) => {
  try {
    if (req.user) {
      if (req.sessionId) {
        await revokeSession(req.sessionId, req.user.id);
      }
      await recordAudit({
        organizationId: req.user.organizationId,
        actorId: req.user.id,
        action: 'LOGOUT',
        entityType: 'USER',
        entityId: req.user.id,
        summary: `${req.user.name} signed out`,
        ipAddress: req.ip,
      });
    }
    res.clearCookie('token', clearCookieOptions);
    res.clearCookie(MFA_COOKIE, clearCookieOptions);
    clearCsrfToken(res);
    res.json({ message: 'Signed out' });
  } catch (err) {
    next(err);
  }
};

export const getMe = async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    if (!req.cookies?.[CSRF_COOKIE]) {
      issueCsrfToken(res);
    }
    const activeOrg = await prisma.organization.findUnique({
      where: { id: req.organizationId },
      select: { id: true, name: true, slug: true, isInternal: true, currency: true, plan: true },
    });

    res.json({
      user: req.user,
      activeOrganization: activeOrg,
    });
  } catch (err) {
    next(err);
  }
};

export const getCsrfToken = async (_req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    const csrfToken = issueCsrfToken(res);
    res.json({ csrfToken });
  } catch (err) {
    next(err);
  }
};

export const listSessions = async (req, res, next) => {
  try {
    const sessions = await prisma.session.findMany({
      where: {
        userId: req.user.id,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        userAgent: true,
        ipAddress: true,
        createdAt: true,
        lastUsedAt: true,
        expiresAt: true,
      },
    });

    res.json({
      sessions: sessions.map((session) => ({
        ...session,
        current: session.id === req.sessionId,
      })),
    });
  } catch (err) {
    next(err);
  }
};

export const revokeSessionById = async (req, res, next) => {
  try {
    const sessionId = z.string().uuid().parse(req.params.id);
    const result = await revokeSession(sessionId, req.user.id);

    if (!result.count) {
      return res.status(404).json({ message: 'Session not found' });
    }

    await recordAudit({
      organizationId: req.user.organizationId,
      actorId: req.user.id,
      action: 'SESSION_REVOKED',
      entityType: 'USER',
      entityId: req.user.id,
      summary: `${req.user.name} revoked a session`,
      ipAddress: req.ip,
    });

    const current = sessionId === req.sessionId;
    if (current) {
      res.clearCookie('token', clearCookieOptions);
      res.clearCookie(MFA_COOKIE, clearCookieOptions);
      clearCsrfToken(res);
    }

    return res.json({
      message: current ? 'Signed out' : 'Session revoked',
      current,
    });
  } catch (err) {
    return next(err);
  }
};

export const revokeAllSessions = async (req, res, next) => {
  try {
    const result = await revokeOtherSessions(req.user.id, req.sessionId);

    await recordAudit({
      organizationId: req.user.organizationId,
      actorId: req.user.id,
      action: 'SESSIONS_REVOKED',
      entityType: 'USER',
      entityId: req.user.id,
      summary: `${req.user.name} revoked ${result.count} other session(s)`,
      ipAddress: req.ip,
    });

    res.json({ message: 'Other sessions revoked', revoked: result.count });
  } catch (err) {
    next(err);
  }
};
