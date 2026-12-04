import test from 'node:test';
import assert from 'node:assert/strict';
import { encryptSecret, decryptSecret } from './secretBox.js';

const KEY = 'test-encryption-key-material';

test('encrypted secrets round-trip', () => {
  const plaintext = 'GEZDGNBVGY3TQOJQ';
  const stored = encryptSecret(plaintext, KEY);
  assert.match(stored, /^v1:/);
  assert.equal(decryptSecret(stored, KEY), plaintext);
});

test('encryption is randomized', () => {
  assert.notEqual(encryptSecret('same-input', KEY), encryptSecret('same-input', KEY));
});

test('decryption fails with the wrong key or tampered payload', () => {
  const stored = encryptSecret('GEZDGNBVGY3TQOJQ', KEY);
  assert.throws(() => decryptSecret(stored, 'wrong-key'));
  const tampered = stored.slice(0, -4) + 'AAAA';
  assert.throws(() => decryptSecret(tampered, KEY));
});

test('malformed or unsupported payloads are rejected', () => {
  assert.throws(() => decryptSecret('plaintext', KEY), /Unsupported/);
  assert.throws(() => decryptSecret('v1:only:two', KEY), /Malformed/);
});
