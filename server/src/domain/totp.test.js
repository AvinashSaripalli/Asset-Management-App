import test from 'node:test';
import assert from 'node:assert/strict';
import {
  base32Encode,
  base32Decode,
  generateSecret,
  generateTotp,
  verifyTotp,
  buildOtpAuthUrl,
} from './totp.js';

const RFC_SECRET_ASCII = '12345678901234567890';
const RFC_SECRET_BASE32 = base32Encode(Buffer.from(RFC_SECRET_ASCII));

test('base32 encode/decode round-trips the RFC 6238 secret', () => {
  assert.equal(RFC_SECRET_BASE32, 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
  assert.equal(base32Decode(RFC_SECRET_BASE32).toString(), RFC_SECRET_ASCII);
});

test('base32 decode tolerates lowercase, spaces, and padding', () => {
  const padded = `${RFC_SECRET_BASE32.toLowerCase().slice(0, 8)} ${RFC_SECRET_BASE32.toLowerCase().slice(8)}==`;
  assert.equal(base32Decode(padded).toString(), RFC_SECRET_ASCII);
});

test('base32 decode rejects invalid characters', () => {
  assert.throws(() => base32Decode('GEZDGNBV1'), /Invalid base32/);
});

test('generated secrets are valid 20-byte base32 values', () => {
  const secret = generateSecret();
  assert.match(secret, /^[A-Z2-7]+$/);
  assert.equal(base32Decode(secret).length, 20);
  assert.notEqual(generateSecret(), generateSecret());
});

test('TOTP matches RFC 6238 SHA-1 test vectors', () => {
  const vectors = [
    [59, '94287082'],
    [1111111109, '07081804'],
    [1111111111, '14050471'],
    [1234567890, '89005924'],
    [2000000000, '69279037'],
    [20000000000, '65353130'],
  ];
  for (const [seconds, expected] of vectors) {
    assert.equal(generateTotp(RFC_SECRET_BASE32, { timestamp: seconds * 1000, digits: 8 }), expected);
  }
});

test('TOTP verification accepts the current step and adjacent window', () => {
  const timestamp = 1_700_000_000_000;
  const code = generateTotp(RFC_SECRET_BASE32, { timestamp });
  assert.equal(verifyTotp(RFC_SECRET_BASE32, code, { timestamp }), true);
  assert.equal(verifyTotp(RFC_SECRET_BASE32, code, { timestamp: timestamp + 30_000 }), true);
  assert.equal(verifyTotp(RFC_SECRET_BASE32, code, { timestamp: timestamp - 30_000 }), true);
  assert.equal(verifyTotp(RFC_SECRET_BASE32, code, { timestamp: timestamp + 120_000 }), false);
});

test('TOTP verification rejects wrong and malformed codes', () => {
  const timestamp = 1_700_000_000_000;
  const code = generateTotp(RFC_SECRET_BASE32, { timestamp });
  const wrong = String((Number(code) + 1) % 1_000_000).padStart(6, '0');
  assert.equal(verifyTotp(RFC_SECRET_BASE32, wrong, { timestamp }), false);
  assert.equal(verifyTotp(RFC_SECRET_BASE32, 'abcdef', { timestamp }), false);
  assert.equal(verifyTotp(RFC_SECRET_BASE32, '', { timestamp }), false);
});

test('otpauth URL includes issuer, account, and secret', () => {
  const url = buildOtpAuthUrl({
    secret: RFC_SECRET_BASE32,
    accountName: 'admin@example.com',
    issuer: 'AssetFlow',
  });
  assert.match(url, /^otpauth:\/\/totp\//);
  assert.match(url, /AssetFlow%3Aadmin%40example\.com/);
  assert.match(url, new RegExp(`secret=${RFC_SECRET_BASE32}`));
  assert.match(url, /issuer=AssetFlow/);
});
