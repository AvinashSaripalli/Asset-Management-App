import jwt from 'jsonwebtoken';
import crypto from 'crypto';

const SECRET = process.env.QR_SECRET;

/**
 * Generate a signed QR code token for an asset action.
 * Payload: assetId, action (procure|return|repair|dispose), amount (optional), expiresIn minutes.
 * Returns an object { token, expiresAt }.
 */
export function generateQrToken({ assetId, action, amount }) {
  if (!SECRET) throw new Error('QR_SECRET not configured');
  const payload = {
    assetId,
    action,
    amount: Number(amount) || 0,
    iat: Math.floor(Date.now() / 1000),
  };
  const token = jwt.sign(payload, SECRET, { algorithm: 'HS256', header: { typ: 'JWT', alg: 'HS256' } });
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
  return { token, expiresAt };
}

/**
 * Verify a QR code token and return the decoded payload.
 * Throws if invalid/expired.
 */
export function verifyQrToken(token) {
  if (!SECRET) throw new Error('QR_SECRET not configured');
  const payload = jwt.verify(token, SECRET, { algorithms: ['HS256'] });
  // token is valid for 15 minutes; we also check expiry explicitly
  const iat = payload.iat;
  const maxIat = Math.floor(Date.now() / 1000) - 15 * 60;
  if (iat < maxIat) {
    const error = new Error('QR token expired');
    error.statusCode = 410;
    throw error;
  }
  return payload;
}

export function generateRandomTag(length = 12) {
  return crypto.randomBytes(length).toString('hex');
}