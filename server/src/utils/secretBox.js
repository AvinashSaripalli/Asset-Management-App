import crypto from 'node:crypto';

const KEY_LENGTH = 32;
const SALT = 'eam.mfa.secret.v1';

function deriveKey(keyMaterial) {
  return crypto.scryptSync(String(keyMaterial), SALT, KEY_LENGTH);
}

export function encryptSecret(plaintext, keyMaterial) {
  const key = deriveKey(keyMaterial);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function decryptSecret(stored, keyMaterial) {
  if (typeof stored !== 'string' || !stored.startsWith('v1:')) {
    throw new Error('Unsupported MFA secret format');
  }

  const [, ivPart, tagPart, payloadPart] = stored.split(':');
  if (!ivPart || !tagPart || !payloadPart) {
    throw new Error('Malformed MFA secret');
  }

  const key = deriveKey(keyMaterial);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivPart, 'base64'));
  decipher.setAuthTag(Buffer.from(tagPart, 'base64'));
  return Buffer.concat([
    decipher.update(Buffer.from(payloadPart, 'base64')),
    decipher.final(),
  ]).toString('utf8');
}
