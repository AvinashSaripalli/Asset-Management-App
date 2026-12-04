import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateRecoveryCodes,
  normalizeRecoveryCode,
  hashRecoveryCode,
  findRecoveryCodeIndex,
} from './recoveryCodes.js';

const KEY = 'test-recovery-key';

test('generates the requested number of unique recovery codes', () => {
  const codes = generateRecoveryCodes(10);
  assert.equal(codes.length, 10);
  assert.equal(new Set(codes).size, 10);
  for (const code of codes) {
    assert.match(code, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  }
});

test('normalizes spacing, hyphens, and casing', () => {
  assert.equal(normalizeRecoveryCode(' abcd-efgh '), 'ABCDEFGH');
  assert.equal(normalizeRecoveryCode('a b c d e f g h'), 'ABCDEFGH');
});

test('recovery code hashes are deterministic and keyed', () => {
  const code = 'ABCD-EFGH';
  const hash = hashRecoveryCode(code, KEY);
  assert.equal(hash, hashRecoveryCode('abcd efgh', KEY));
  assert.notEqual(hash, hashRecoveryCode(code, 'different-key'));
});

test('finds a matching recovery code index case-insensitively', () => {
  const codes = generateRecoveryCodes(5);
  const hashes = codes.map((code) => hashRecoveryCode(code, KEY));
  assert.equal(findRecoveryCodeIndex(codes[3].toLowerCase(), hashes, KEY), 3);
});

test('returns -1 for unknown codes and empty hash lists', () => {
  const hashes = [hashRecoveryCode('ABCD-EFGH', KEY)];
  assert.equal(findRecoveryCodeIndex('ZZZZ-ZZZZ', hashes, KEY), -1);
  assert.equal(findRecoveryCodeIndex('ABCD-EFGH', [], KEY), -1);
  assert.equal(findRecoveryCodeIndex('ABCD-EFGH', null, KEY), -1);
});
