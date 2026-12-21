import crypto from 'crypto';
import { isProduction } from '../config/env.js';

export const CSRF_COOKIE = 'csrf_token';

const baseCookie = {
  httpOnly: false,
  sameSite: 'lax',
  secure: isProduction,
  path: '/',
};

export function issueCsrfToken(res) {
  const token = crypto.randomBytes(32).toString('hex');
  res.cookie(CSRF_COOKIE, token, { ...baseCookie, maxAge: 12 * 60 * 60 * 1000 });
  return token;
}

export function clearCsrfToken(res) {
  res.clearCookie(CSRF_COOKIE, baseCookie);
}

function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const EXEMPT_PATHS = new Set([
  '/api/auth/login',
  '/api/agent/enroll',
  '/api/agent/heartbeat',
  '/api/agent/snapshot',
]);

export function csrfProtect(req, res, next) {
  if (SAFE_METHODS.has(req.method) || EXEMPT_PATHS.has(req.path)) {
    return next();
  }

  const headerToken = req.headers['x-csrf-token'];
  const cookieToken = req.cookies?.[CSRF_COOKIE];

  if (!timingSafeEqual(headerToken, cookieToken)) {
    return res.status(403).json({ message: 'Invalid or missing CSRF token. Refresh the page and try again.' });
  }

  return next();
}
