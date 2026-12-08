import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PERMISSIONS,
  ROLE_PERMISSIONS,
  permissionsForRole,
  hasPermission,
  hasAnyPermission,
  hasAllPermissions,
} from './permissions.js';
import { assertDifferentActor, assertNotAssignedToActor } from './segregation.js';

test('every defined role has a permission list', () => {
  for (const role of ['ADMIN', 'IT', 'HR', 'FINANCE', 'MANAGER', 'EMPLOYEE']) {
    assert.ok(Array.isArray(ROLE_PERMISSIONS[role]), `${role} is missing permissions`);
  }
});

test('ADMIN has every permission', () => {
  for (const permission of Object.values(PERMISSIONS)) {
    assert.equal(hasPermission('ADMIN', permission), true, `ADMIN missing ${permission}`);
  }
});

test('EMPLOYEE has no operator permissions', () => {
  assert.deepEqual(permissionsForRole('EMPLOYEE'), []);
  assert.equal(hasPermission('EMPLOYEE', PERMISSIONS.ASSET_READ), false);
});

test('role mappings preserve route intent', () => {
  assert.equal(hasPermission('IT', PERMISSIONS.ASSET_CREATE), true);
  assert.equal(hasPermission('HR', PERMISSIONS.ASSET_CREATE), false);
  assert.equal(hasPermission('HR', PERMISSIONS.ASSET_ISSUE), true);
  assert.equal(hasPermission('FINANCE', PERMISSIONS.ASSET_DISPOSE), true);
  assert.equal(hasPermission('FINANCE', PERMISSIONS.ASSET_CREATE), false);
  assert.equal(hasPermission('MANAGER', PERMISSIONS.FLOOR_AUDIT_RUN), true);
  assert.equal(hasPermission('FINANCE', PERMISSIONS.AUDIT_LOG_READ), true);
  assert.equal(hasPermission('HR', PERMISSIONS.AUDIT_LOG_READ), false);
  assert.equal(hasPermission('IT', PERMISSIONS.ASSET_ARCHIVE), false);
  assert.equal(hasPermission('ADMIN', PERMISSIONS.ASSET_ARCHIVE), true);
  assert.equal(hasPermission('IT', PERMISSIONS.REPORT_READ), true);
  assert.equal(hasPermission('IT', PERMISSIONS.PEOPLE_MANAGE), true);
  assert.equal(hasPermission('IT', PERMISSIONS.AUDIT_LOG_READ), true);
  assert.equal(hasPermission('FINANCE', PERMISSIONS.PEOPLE_READ), false);
  assert.equal(hasPermission('IT', PERMISSIONS.MODEL_MANAGE), true);
  assert.equal(hasPermission('MANAGER', PERMISSIONS.MODEL_MANAGE), true);
  assert.equal(hasPermission('HR', PERMISSIONS.MODEL_MANAGE), false);
});

test('unknown or missing roles resolve to no permissions', () => {
  assert.deepEqual(permissionsForRole('NOPE'), []);
  assert.deepEqual(permissionsForRole(undefined), []);
  assert.equal(hasPermission(undefined, PERMISSIONS.ASSET_READ), false);
});

test('user objects are accepted as permission subjects', () => {
  assert.equal(hasPermission({ role: 'IT' }, PERMISSIONS.REPAIR_MANAGE), true);
  assert.equal(hasPermission({ role: 'HR' }, PERMISSIONS.REPAIR_MANAGE), false);
});

test('any/all permission helpers behave correctly', () => {
  const required = [PERMISSIONS.ASSET_READ, PERMISSIONS.ASSET_DISPOSE];
  assert.equal(hasAnyPermission('FINANCE', required), true);
  assert.equal(hasAllPermissions('FINANCE', required), true);
  assert.equal(hasAllPermissions('HR', required), false);
});

test('permission lists are copies and cannot mutate the role mapping', () => {
  const list = permissionsForRole('IT');
  list.push('fake:permission');
  assert.equal(permissionsForRole('IT').includes('fake:permission'), false);
  assert.equal(hasPermission('IT', 'fake:permission'), false);
});

test('segregation blocks self-service actions', () => {
  assert.throws(
    () => assertDifferentActor('user-1', 'user-1', 'complete exit clearance for'),
    (error) => error.statusCode === 403 && /Segregation of duties/.test(error.message)
  );
  assert.doesNotThrow(() => assertDifferentActor('user-1', 'user-2', 'complete exit clearance for'));
  assert.doesNotThrow(() => assertDifferentActor('user-1', null, 'complete exit clearance for'));
});

test('segregation blocks disposing an asset held by the actor', () => {
  assert.throws(
    () => assertNotAssignedToActor({ assignedToId: 'user-1' }, 'user-1', 'dispose of'),
    (error) => error.statusCode === 403
  );
  assert.doesNotThrow(() => assertNotAssignedToActor({ assignedToId: 'user-2' }, 'user-1', 'dispose of'));
  assert.doesNotThrow(() => assertNotAssignedToActor({ assignedToId: null }, 'user-1', 'dispose of'));
});
