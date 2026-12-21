export const PERMISSIONS = Object.freeze({
  DASHBOARD_READ: 'dashboard:read',
  ASSET_READ: 'asset:read',
  ASSET_CREATE: 'asset:create',
  ASSET_UPDATE: 'asset:update',
  ASSET_ARCHIVE: 'asset:archive',
  ASSET_ISSUE: 'asset:issue',
  ASSET_RETURN: 'asset:return',
  ASSET_TRANSFER: 'asset:transfer',
  ASSET_DISPOSE: 'asset:dispose',
  REPAIR_MANAGE: 'repair:manage',
  PEOPLE_READ: 'people:read',
  PEOPLE_MANAGE: 'people:manage',
  CATEGORY_MANAGE: 'category:manage',
  MODEL_MANAGE: 'model:manage',
  LOCATION_MANAGE: 'location:manage',
  INVENTORY_MANAGE: 'inventory:manage',
  FLOOR_AUDIT_RUN: 'floor-audit:run',
  REPORT_READ: 'report:read',
  AUDIT_LOG_READ: 'audit-log:read',
  SETTINGS_MANAGE: 'settings:manage',
  APPROVAL_READ: 'approval:read',
  APPROVAL_DECIDE: 'approval:decide',
  APPROVAL_POLICY_MANAGE: 'approval-policy:manage',
  PROCUREMENT_RECEIVE: 'procurement:receive',
  DEVICE_READ: 'device:read',
  DEVICE_MANAGE: 'device:manage',
});

const ALL = Object.values(PERMISSIONS);

export const ROLE_PERMISSIONS = Object.freeze({
  ADMIN: Object.freeze([...ALL]),
  IT: Object.freeze([
    PERMISSIONS.DASHBOARD_READ,
    PERMISSIONS.ASSET_READ,
    PERMISSIONS.ASSET_CREATE,
    PERMISSIONS.ASSET_UPDATE,
    PERMISSIONS.ASSET_ISSUE,
    PERMISSIONS.ASSET_RETURN,
    PERMISSIONS.ASSET_TRANSFER,
    PERMISSIONS.ASSET_DISPOSE,
    PERMISSIONS.REPAIR_MANAGE,
    PERMISSIONS.PEOPLE_READ,
    PERMISSIONS.PEOPLE_MANAGE,
    PERMISSIONS.CATEGORY_MANAGE,
    PERMISSIONS.MODEL_MANAGE,
    PERMISSIONS.LOCATION_MANAGE,
    PERMISSIONS.FLOOR_AUDIT_RUN,
    PERMISSIONS.REPORT_READ,
    PERMISSIONS.AUDIT_LOG_READ,
    PERMISSIONS.SETTINGS_MANAGE,
    PERMISSIONS.APPROVAL_READ,
    PERMISSIONS.APPROVAL_DECIDE,
    PERMISSIONS.DEVICE_READ,
    PERMISSIONS.DEVICE_MANAGE,
  ]),
  HR: Object.freeze([
    PERMISSIONS.DASHBOARD_READ,
    PERMISSIONS.ASSET_READ,
    PERMISSIONS.ASSET_ISSUE,
    PERMISSIONS.ASSET_RETURN,
    PERMISSIONS.PEOPLE_READ,
    PERMISSIONS.PEOPLE_MANAGE,
    PERMISSIONS.REPORT_READ,
    PERMISSIONS.APPROVAL_READ,
    PERMISSIONS.APPROVAL_DECIDE,
  ]),
  FINANCE: Object.freeze([
    PERMISSIONS.DASHBOARD_READ,
    PERMISSIONS.ASSET_READ,
    PERMISSIONS.ASSET_DISPOSE,
    PERMISSIONS.REPORT_READ,
    PERMISSIONS.AUDIT_LOG_READ,
    PERMISSIONS.APPROVAL_READ,
    PERMISSIONS.APPROVAL_DECIDE,
    PERMISSIONS.PROCUREMENT_RECEIVE,
  ]),
  MANAGER: Object.freeze([
    PERMISSIONS.DASHBOARD_READ,
    PERMISSIONS.ASSET_READ,
    PERMISSIONS.ASSET_CREATE,
    PERMISSIONS.ASSET_UPDATE,
    PERMISSIONS.ASSET_ISSUE,
    PERMISSIONS.ASSET_RETURN,
    PERMISSIONS.ASSET_TRANSFER,
        PERMISSIONS.REPAIR_MANAGE,
    PERMISSIONS.PEOPLE_READ,
    PERMISSIONS.PEOPLE_MANAGE,
    PERMISSIONS.CATEGORY_MANAGE,
    PERMISSIONS.MODEL_MANAGE,
    PERMISSIONS.LOCATION_MANAGE,
    PERMISSIONS.INVENTORY_MANAGE,
    PERMISSIONS.FLOOR_AUDIT_RUN,
    PERMISSIONS.REPORT_READ,
    PERMISSIONS.AUDIT_LOG_READ,
    PERMISSIONS.SETTINGS_MANAGE,
    PERMISSIONS.APPROVAL_READ,
    PERMISSIONS.APPROVAL_DECIDE,
    PERMISSIONS.DEVICE_READ,
  ]),
  EMPLOYEE: Object.freeze([]),
});

export function permissionsForRole(role) {
  return [...(ROLE_PERMISSIONS[role] || [])];
}

function resolveRole(subject) {
  return typeof subject === 'string' ? subject : subject?.role;
}

export function hasPermission(subject, permission) {
  const role = resolveRole(subject);
  if (role === 'ADMIN') return true;
  return permissionsForRole(role).includes(permission);
}

export function hasAnyPermission(subject, permissions) {
  return permissions.some((permission) => hasPermission(subject, permission));
}

export function hasAllPermissions(subject, permissions) {
  return permissions.every((permission) => hasPermission(subject, permission));
}

