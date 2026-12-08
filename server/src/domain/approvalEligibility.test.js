import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateDecisionEligibility } from './approvalEligibility.js';

const stage = {
  sequence: 1,
  approverRoles: ['MANAGER'],
  maxAmount: null,
};

function request(overrides = {}) {
  return {
    requestedById: 'requester-1',
    requestedForId: null,
    amount: 5000,
    ...overrides,
  };
}

test('allows an eligible approver', () => {
  const result = evaluateDecisionEligibility({ id: 'manager-1', role: 'MANAGER' }, request(), stage);
  assert.equal(result.ok, true);
});

test('blocks the requester from approving their own request', () => {
  const result = evaluateDecisionEligibility(
    { id: 'requester-1', role: 'MANAGER' },
    request(),
    stage
  );
  assert.equal(result.ok, false);
  assert.match(result.reason, /your own request/i);
});

test('blocks the beneficiary from approving their own request', () => {
  const result = evaluateDecisionEligibility(
    { id: 'employee-1', role: 'MANAGER' },
    request({ requestedForId: 'employee-1' }),
    stage
  );
  assert.equal(result.ok, false);
  assert.match(result.reason, /Beneficiaries/i);
});

test('blocks a role that is not assigned to the stage', () => {
  const result = evaluateDecisionEligibility({ id: 'finance-1', role: 'FINANCE' }, request(), stage);
  assert.equal(result.ok, false);
  assert.match(result.reason, /requires MANAGER/);
});

test('admin can decide outside the stage roles but not their own request', () => {
  assert.equal(
    evaluateDecisionEligibility({ id: 'admin-1', role: 'ADMIN' }, request(), stage).ok,
    true
  );
  assert.equal(
    evaluateDecisionEligibility({ id: 'requester-1', role: 'ADMIN' }, request(), stage).ok,
    false
  );
});

test('blocks approvals beyond the stage delegated limit', () => {
  const limitedStage = { ...stage, maxAmount: 1000 };
  const result = evaluateDecisionEligibility(
    { id: 'manager-1', role: 'MANAGER' },
    request({ amount: 1001 }),
    limitedStage
  );
  assert.equal(result.ok, false);
  assert.match(result.reason, /delegated approval limit/i);
  assert.equal(
    evaluateDecisionEligibility(
      { id: 'manager-1', role: 'MANAGER' },
      request({ amount: 1000 }),
      limitedStage
    ).ok,
    true
  );
});
