import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSET_STATUSES,
  ALLOWED_TRANSITIONS,
  canTransition,
  assertTransition,
  assertStatus,
} from './assetLifecycle.js';

test('every asset status has a transition definition', () => {
  for (const status of ASSET_STATUSES) {
    assert.ok(Array.isArray(ALLOWED_TRANSITIONS[status]), `${status} is missing transitions`);
  }
});

test('terminal DISPOSED status has no outgoing transitions', () => {
  assert.deepEqual(ALLOWED_TRANSITIONS.DISPOSED, []);
});

test('valid lifecycle transitions are allowed', () => {
  assert.equal(canTransition('AVAILABLE', 'ASSIGNED'), true);
  assert.equal(canTransition('ASSIGNED', 'AVAILABLE'), true);
  assert.equal(canTransition('ASSIGNED', 'UNDER_REPAIR'), true);
  assert.equal(canTransition('UNDER_REPAIR', 'AVAILABLE'), true);
  assert.equal(canTransition('AVAILABLE', 'DISPOSED'), true);
  assert.equal(canTransition('AVAILABLE', 'LOST'), true);
  assert.equal(canTransition('ASSIGNED', 'LOST'), true);
});

test('invalid lifecycle transitions are rejected', () => {
  assert.equal(canTransition('DISPOSED', 'AVAILABLE'), false);
  assert.equal(canTransition('LOST', 'ASSIGNED'), false);
  assert.equal(canTransition('AVAILABLE', 'RETURNED'), false);
  assert.equal(canTransition('RESERVED', 'UNDER_REPAIR'), false);
  assert.equal(canTransition('NOT_A_STATUS', 'AVAILABLE'), false);
});

test('assertTransition throws a 400 error for invalid transitions', () => {
  assert.throws(
    () => assertTransition('DISPOSED', 'ASSIGNED', 'issue'),
    (error) => error.statusCode === 400 && /Cannot issue/.test(error.message)
  );
});

test('assertTransition permits valid transitions', () => {
  assert.doesNotThrow(() => assertTransition('AVAILABLE', 'ASSIGNED', 'issue'));
});

test('assertStatus enforces an expected status', () => {
  assert.doesNotThrow(() => assertStatus('ASSIGNED', 'ASSIGNED', 'return'));
  assert.throws(
    () => assertStatus('AVAILABLE', ['ASSIGNED'], 'return'),
    (error) => error.statusCode === 400
  );
});
