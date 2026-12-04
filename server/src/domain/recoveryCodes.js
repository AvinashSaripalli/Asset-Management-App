import crypto from 'node:crypto';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizeRecoveryCode(code) {
  return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function generateRecoveryCodes(count = 10, groups = 2, groupLength = 4) {
  const codes = new Set();

  while (codes.size < count) {
    const parts = [];
    for (let group = 0; group < groups; group += 1) {
      let part = '';
      for (let index = 0; index < groupLength; index += 1) {
        part += ALPHABET[crypto.randomInt(ALPHABET.length)];
      }
      parts.push(part);
    }
    codes.add(parts.join('-'));
  }

  return [...codes];
}

export function hashRecoveryCode(code, keyMaterial) {
  return crypto
    .createHmac('sha256', String(keyMaterial))
    .update(normalizeRecoveryCode(code))
    .digest('hex');
}

export function findRecoveryCodeIndex(code, hashes, keyMaterial) {
  if (!Array.isArray(hashes) || hashes.length === 0) {
    return -1;
  }

  const candidate = Buffer.from(hashRecoveryCode(code, keyMaterial));
  for (let index = 0; index < hashes.length; index += 1) {
    const stored = Buffer.from(String(hashes[index]));
    if (stored.length === candidate.length && crypto.timingSafeEqual(stored, candidate)) {
      return index;
    }
  }
  return -1;
}
