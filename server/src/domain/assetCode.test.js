import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveAssetPrefix, formatAssetCode } from './assetCode.js';

test('deriveAssetPrefix uses initials of each slug segment', () => {
  assert.equal(deriveAssetPrefix('kn-advisors'), 'KA');
  assert.equal(deriveAssetPrefix('aaroghya-dist'), 'AD');
  assert.equal(deriveAssetPrefix('acme'), 'A');
});

test('deriveAssetPrefix caps at four characters and falls back', () => {
  assert.equal(deriveAssetPrefix('alpha-beta-gamma-delta-epsilon'), 'ABGD');
  assert.equal(deriveAssetPrefix(''), 'AST');
  assert.equal(deriveAssetPrefix(null), 'AST');
  assert.equal(deriveAssetPrefix('---'), 'AST');
});

test('formatAssetCode pads the sequence to four digits', () => {
  assert.equal(formatAssetCode('KA', 1), 'KA-0001');
  assert.equal(formatAssetCode('KA', 42), 'KA-0042');
  assert.equal(formatAssetCode('KA', 10000), 'KA-10000');
});
