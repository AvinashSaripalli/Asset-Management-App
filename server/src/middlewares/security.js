import crypto from 'crypto';
import helmet from 'helmet';
import { env, isProduction } from '../config/env.js';

// The API only returns JSON. A deny-by-default CSP ensures a response can never be
// coerced into loading scripts/styles if it is ever rendered directly by a browser.
export const securityHeaders = helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'none'"],
      baseUri: ["'none'"],
      formAction: ["'none'"],
      frameAncestors: ["'none'"],
      objectSrc: ["'none'"],
    },
  },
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
