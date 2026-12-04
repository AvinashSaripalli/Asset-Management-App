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
  LOCATION_MANAGE: 'location:manage',
  FLOOR_AUDIT_RUN: 'floor-audit:run',
  REPORT_READ: 'report:read',
  AUDIT_LOG_READ: 'audit-log:read',
  SETTINGS_MANAGE: 'settings:manage',
});

export function can(user, permission) {
  if (!permission) return true;
  return Boolean(user?.permissions?.includes(permission));
}
