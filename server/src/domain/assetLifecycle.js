export const ASSET_STATUSES = Object.freeze([
  'AVAILABLE',
  'RESERVED',
  'ASSIGNED',
  'UNDER_REPAIR',
  'RETURNED',
  'DISPOSED',
  'LOST',
]);

export const ALLOWED_TRANSITIONS = Object.freeze({
  AVAILABLE: Object.freeze(['RESERVED', 'ASSIGNED', 'UNDER_REPAIR', 'LOST', 'DISPOSED']),
  RESERVED: Object.freeze(['AVAILABLE', 'ASSIGNED', 'LOST', 'DISPOSED']),
  ASSIGNED: Object.freeze(['RETURNED', 'AVAILABLE', 'UNDER_REPAIR', 'LOST']),
  RETURNED: Object.freeze(['AVAILABLE', 'UNDER_REPAIR', 'LOST', 'DISPOSED']),
  UNDER_REPAIR: Object.freeze(['AVAILABLE', 'ASSIGNED', 'LOST', 'DISPOSED']),
  LOST: Object.freeze(['AVAILABLE', 'DISPOSED']),
  DISPOSED: Object.freeze([]),
});

export function canTransition(fromStatus, toStatus) {
  const allowed = ALLOWED_TRANSITIONS[fromStatus];
  return Array.isArray(allowed) && allowed.includes(toStatus);
}

export function assertTransition(fromStatus, toStatus, action = 'perform this action on') {
  if (!canTransition(fromStatus, toStatus)) {
    const error = new Error(
      `Cannot ${action} this asset while its status is ${fromStatus} (target: ${toStatus})`
    );
    error.statusCode = 400;
    throw error;
  }
}

export function assertStatus(currentStatus, expectedStatuses, action = 'perform this action on') {
  const expected = Array.isArray(expectedStatuses) ? expectedStatuses : [expectedStatuses];
  if (!expected.includes(currentStatus)) {
    const error = new Error(
      `Cannot ${action} this asset while its status is ${currentStatus} (expected: ${expected.join(' or ')})`
    );
    error.statusCode = 400;
    throw error;
  }
}
