import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_POLICY_TEMPLATES, matchesPolicyConditions } from './approvalPolicy.js';

test('policy conditions match when absent', () => {
  assert.equal(matchesPolicyConditions(null, { amount: 5000 }), true);
  assert.equal(matchesPolicyConditions(undefined, { amount: 5000 }), true);
});

test('policy conditions enforce amount bands', () => {
  const conditions = { minAmount: 1000, maxAmount: 10000 };
  assert.equal(matchesPolicyConditions(conditions, { amount: 1000 }), true);
  assert.equal(matchesPolicyConditions(conditions, { amount: 10000 }), true);
  assert.equal(matchesPolicyConditions(conditions, { amount: 999 }), false);
  assert.equal(matchesPolicyConditions(conditions, { amount: 10001 }), false);
});

test('policy conditions match optional context filters', () => {
  const conditions = {
    priorities: ['HIGH', 'CRITICAL'],
    departments: ['IT'],
    categoryIds: ['cat-1'],
  };
  assert.equal(
    matchesPolicyConditions(conditions, { priority: 'HIGH', department: 'IT', categoryId: 'cat-1' }),
    true
  );
  assert.equal(
    matchesPolicyConditions(conditions, { priority: 'LOW', department: 'IT', categoryId: 'cat-1' }),
    false
  );
  assert.equal(
    matchesPolicyConditions(conditions, { priority: 'HIGH', department: 'HR', categoryId: 'cat-1' }),
    false
  );
  assert.equal(
    matchesPolicyConditions(conditions, { priority: 'HIGH', department: 'IT', categoryId: 'cat-2' }),
    false
  );
});

test('default templates cover every wired subject type', () => {
  for (const subjectType of ['RETURN', 'REPAIR', 'PROCUREMENT', 'DISPOSAL']) {
    const template = DEFAULT_POLICY_TEMPLATES.find((item) => item.subjectType === subjectType);
    assert.ok(template, `missing default template for ${subjectType}`);
    assert.ok(template.stages.length > 0);
    assert.ok(template.stages.every((stage) => stage.approverRoles.length > 0));
  }
});

test('disposal default requires manager approval stage', () => {
  const policy = DEFAULT_POLICY_TEMPLATES.find((item) => item.subjectType === 'DISPOSAL');
  assert.equal(policy.stages.length, 1);
  assert.deepEqual(policy.stages[0].approverRoles, ['MANAGER']);
});
