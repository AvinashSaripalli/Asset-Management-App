import { PrismaClient } from '@prisma/client';
import { env } from './env.js';
import { getTenant } from './tenantContext.js';

const connectionUrl = env.APP_DATABASE_URL || env.DATABASE_URL;

export const basePrisma = new PrismaClient({
  datasources: { db: { url: connectionUrl } },
  log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

const TENANT_MODELS = new Set([
  'Organization',
  'User',
  'Location',
  'Category',
  'Asset',
  'CustodyEvent',
  'RepairTicket',
  'FloorAudit',
  'AuditLog',
  'Session',
]);

function delegateName(model) {
  return model.charAt(0).toLowerCase() + model.slice(1);
}

export async function applyTenantSettings(tx, context) {
  const actorOrgId = context.actorOrgId || context.activeOrgId || '';
  const activeOrgId = context.activeOrgId || '';
  const userId = context.userId || '';
  const isMsp = context.isMsp ? 'true' : 'false';

  await tx.$executeRaw`SELECT set_config('app.actor_organization_id', ${actorOrgId}, true)`;
  await tx.$executeRaw`SELECT set_config('app.current_organization_id', ${activeOrgId}, true)`;
  await tx.$executeRaw`SELECT set_config('app.current_user_id', ${userId}, true)`;
  await tx.$executeRaw`SELECT set_config('app.is_msp', ${isMsp}, true)`;
}

const prisma = basePrisma.$extends({
  query: {
    $allModels: {
      async $allOperations({ model, operation, args, query }) {
        const context = getTenant();
        if (!context || !context.activeOrgId || !TENANT_MODELS.has(model)) {
          return query(args);
        }

        return basePrisma.$transaction(async (tx) => {
          await applyTenantSettings(tx, context);
          return tx[delegateName(model)][operation](args);
        });
      },
    },
  },
});

export default prisma;
