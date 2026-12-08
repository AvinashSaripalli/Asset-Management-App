import { Prisma } from '@prisma/client';

export const DEFAULT_POLICY_TEMPLATES = Object.freeze([
  {
    name: 'Default Return Approval',
    description: 'IT inspects physical condition and accessories before taking custody into stock.',
    subjectType: 'RETURN',
    priority: 100,
    conditions: null,
    stages: [
      {
        name: 'IT physical inspection',
        mode: 'ANY',
        approverRoles: ['IT'],
        requiredApprovals: 1,
        maxAmount: null,
      },
    ],
  },
  {
    name: 'Default Repair Approval',
    description: 'Manager authorises a repair ticket before work begins.',
    subjectType: 'REPAIR',
    priority: 100,
    conditions: null,
    stages: [
      {
        name: 'Manager repair review',
        mode: 'ANY',
        approverRoles: ['MANAGER'],
        requiredApprovals: 1,
        maxAmount: null,
      },
    ],
  },
  {
    name: 'Default Procurement Approval',
    description: 'Manager approves purchase request before Finance receives goods into stock.',
    subjectType: 'PROCUREMENT',
    priority: 100,
    conditions: null,
    stages: [
      {
        name: 'Manager budget approval',
        mode: 'ANY',
        approverRoles: ['MANAGER'],
        requiredApprovals: 1,
        maxAmount: null,
      },
    ],
  },
  {
    name: 'Default Disposal Approval',
    description: 'Manager approves asset disposal before IT executes physical retirement.',
    subjectType: 'DISPOSAL',
    priority: 100,
    conditions: null,
    stages: [
      {
        name: 'Manager disposal approval',
        mode: 'ANY',
        approverRoles: ['MANAGER'],
        requiredApprovals: 1,
        maxAmount: null,
      },
    ],
  },
]);

function asNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function matchesPolicyConditions(conditions, context = {}) {
  if (!conditions || typeof conditions !== 'object') return true;

  const amount = asNumber(context.amount) ?? 0;
  const minAmount = asNumber(conditions.minAmount);
  const maxAmount = asNumber(conditions.maxAmount);

  if (minAmount !== null && amount < minAmount) return false;
  if (maxAmount !== null && amount > maxAmount) return false;

  if (Array.isArray(conditions.priorities) && conditions.priorities.length > 0) {
    if (!conditions.priorities.includes(context.priority)) return false;
  }
  if (Array.isArray(conditions.departments) && conditions.departments.length > 0) {
    if (!conditions.departments.includes(context.department)) return false;
  }
  if (Array.isArray(conditions.categoryIds) && conditions.categoryIds.length > 0) {
    if (!conditions.categoryIds.includes(context.categoryId)) return false;
  }

  return true;
}

function snapshotFromPolicy(policy) {
  return {
    policyId: policy.id,
    policyName: policy.name,
    stages: policy.stages
      .slice()
      .sort((a, b) => a.sequence - b.sequence)
      .map((stage) => ({
        sequence: stage.sequence,
        name: stage.name,
        mode: stage.mode,
        approverRoles: [...stage.approverRoles],
        requiredApprovals: stage.requiredApprovals,
        maxAmount: stage.maxAmount === null || stage.maxAmount === undefined ? null : Number(stage.maxAmount),
      })),
  };
}

function fallbackPolicy(subjectType) {
  const template = DEFAULT_POLICY_TEMPLATES.find((item) => item.subjectType === subjectType);
  if (!template) {
    const error = new Error(`No approval policy configured for ${subjectType}`);
    error.statusCode = 400;
    throw error;
  }
  return {
    policyId: null,
    policyName: `${template.name} (built-in)`,
    stages: template.stages.map((stage, index) => ({
      sequence: index + 1,
      name: stage.name,
      mode: stage.mode,
      approverRoles: [...stage.approverRoles],
      requiredApprovals: stage.requiredApprovals,
      maxAmount: stage.maxAmount,
    })),
  };
}

/**
 * Resolves the highest-priority active policy whose conditions match the
 * request context. Falls back to a built-in template so operations never fail
 * just because an organization has not customised its policies yet.
 */
export async function resolveApprovalPolicy(tx, { organizationId, subjectType, amount, context = {} }) {
  const policies = await tx.approvalPolicy.findMany({
    where: { organizationId, subjectType, isActive: true },
    include: { stages: { orderBy: { sequence: 'asc' } } },
    orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
  });

  const match = policies.find((policy) =>
    matchesPolicyConditions(policy.conditions, { ...context, amount })
  );

  if (!match || match.stages.length === 0) {
    return fallbackPolicy(subjectType);
  }

  return snapshotFromPolicy(match);
}

export async function ensureDefaultPolicies(tx, organizationId, createdById = null) {
  const count = await tx.approvalPolicy.count({ where: { organizationId } });
  if (count > 0) return { created: 0 };

  let created = 0;
  for (const template of DEFAULT_POLICY_TEMPLATES) {
    try {
      await tx.approvalPolicy.create({
        data: {
          organizationId,
          name: template.name,
          description: template.description,
          subjectType: template.subjectType,
          priority: template.priority,
          conditions: template.conditions ?? Prisma.JsonNull,
          createdById,
          stages: {
            create: template.stages.map((stage, index) => ({
              organizationId,
              sequence: index + 1,
              name: stage.name,
              mode: stage.mode,
              approverRoles: stage.approverRoles,
              requiredApprovals: stage.requiredApprovals,
              maxAmount: stage.maxAmount,
            })),
          },
        },
      });
      created += 1;
    } catch (error) {
      if (error.code !== 'P2002') throw error;
    }
  }

  return { created };
}
