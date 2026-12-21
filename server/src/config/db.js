import { PrismaClient, Prisma } from '@prisma/client';
import { env } from './env.js';
import { getTenant } from './tenantContext.js';

// Prisma serializes DECIMAL/NUMERIC as JSON strings by default. Money fields are
// bounded to NUMERIC(14,2), which fits safely within IEEE-754 integer precision,
// so keep the API contract numeric for clients.
Prisma.Decimal.prototype.toJSON = function toJSON() {
  return this.toNumber();
};

const connectionUrl = env.APP_DATABASE_URL || env.DATABASE_URL;

export const basePrisma = new PrismaClient({
  datasources: { db: { url: connectionUrl } },
  log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

const TENANT_MODELS = new Set([
  'Organization',
  'User',
  'Location',
  'Stockroom',
  'StockItem',
  'StockMovement',
  'TransferOrder',
  'AssetLoan',
  'Category',
  'EnterpriseModel',
  'Department',
  'Asset',
  'CustodyEvent',
  'RepairTicket',
  'MaintenancePlan',
  'WorkOrder',
  'WorkOrderTask',
  'RecoveryClaim',
  'FloorAudit',
  'AuditLog',
  'AuditChain',
  'Session',
  'AssetSequence',
  'ApprovalPolicy',
  'ApprovalPolicyStage',
  'ApprovalRequest',
  'ApprovalStageInstance',
  'ApprovalDecision',
  'Vendor',
  'VendorContract',
  'SoftwareLicense',
  'LicenseAssignment',
  'AgentEnrollmentToken',
  'AgentDevice',
  'DeviceSnapshot',
  'Notification',
  'DiscoveredSoftware',
  'ProhibitedSoftware',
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
