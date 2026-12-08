import test from 'node:test';
import assert from 'node:assert/strict';
import { computeBookValue } from './valuation.js';

const category = { depreciationMethod: 'SLM', usefulLifeYears: 3, salvagePercent: 5 };

test('returns current value when cost or purchase date is missing', () => {
  assert.equal(computeBookValue({ currentValue: 1234.56 }), 1234.56);
  assert.equal(computeBookValue({ purchasePrice: 1000, currentValue: 800 }), 800);
});

test('a newly purchased asset is worth close to its cost', () => {
  const value = computeBookValue({
    purchasePrice: 100000,
    purchaseDate: new Date(),
    category,
  });
  assert.ok(value >= 99000 && value <= 100000, `unexpected value ${value}`);
});

test('straight-line depreciation never falls below the salvage floor', () => {
  const tenYearsAgo = new Date(Date.now() - 10 * 365.25 * 86400000);
  assert.equal(
    computeBookValue({ purchasePrice: 10000, purchaseDate: tenYearsAgo, category }),
    500
  );
});

test('written-down value never falls below the salvage floor', () => {
  const tenYearsAgo = new Date(Date.now() - 10 * 365.25 * 86400000);
  assert.equal(
    computeBookValue({
      purchasePrice: 10000,
      purchaseDate: tenYearsAgo,
      category: { depreciationMethod: 'WDV', usefulLifeYears: 3, salvagePercent: 5 },
    }),
    500
  );
});

test('results are rounded to two decimals', () => {
  const value = computeBookValue({
    purchasePrice: 100,
    purchaseDate: new Date(Date.now() - 400 * 86400000),
    category: { depreciationMethod: 'SLM', usefulLifeYears: 3, salvagePercent: 0 },
  });
  assert.equal(value, Math.round(value * 100) / 100);
});
