import { basePrisma, applyTenantSettings } from './db.js';
import { getTenant } from './tenantContext.js';

export function withTransaction(organizationId, callback) {
  if (!organizationId) {
    throw new Error('withTransaction requires an organizationId');
  }

  const context = getTenant() || {};
  const txContext = {
    ...context,
    activeOrgId: organizationId,
    actorOrgId: context.actorOrgId || organizationId,
  };

  return basePrisma.$transaction(async (tx) => {
    await applyTenantSettings(tx, txContext);
    return callback(tx);
  });
}

export function withTenant(organizationId, callback) {
  return withTransaction(organizationId, callback);
}
