import crypto from 'crypto';
import helmet from 'helmet';
import { env, isProduction } from '../config/env.js';

export const securityHeaders = helmet({
  contentSecurityPolicy: false,
  crossOriginResourcePolicy: { policy: 'same-site' },
  referrerPolicy: { policy: 'no-referrer' },
  hsts: isProduction ? { maxAge: 15552000, includeSubDomains: true, preload: true } : false,
});

export function requestId(req, res, next) {
  const incoming = req.headers['x-request-id'];
  const id = typeof incoming === 'string' && incoming.length <= 128 ? incoming : crypto.randomUUID();
  req.id = id;
  res.setHeader('x-request-id', id);
  next();
}

export function requireTrustedProxy() {
  return env.TRUST_PROXY > 0 ? env.TRUST_PROXY : false;
}
