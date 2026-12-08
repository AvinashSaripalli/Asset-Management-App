import { z } from 'zod';
import prisma from '../config/db.js';
import { withTransaction } from '../config/tenant.js';
import { recordAudit } from '../utils/auditLogger.js';
import { ensureDefaultPolicies } from '../domain/approvalPolicy.js';
import {
  listApprovals,
  getApproval,
  pendingApprovalCount,
  decideApproval,
  cancelApproval,
  receiveProcurement,
  processDisposal,
  inspectReturn,
  settleRecoveryClaim,
  canManagePolicies,
} from '../services/approvalService.js';

const decisionSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  comment: z.string().trim().max(1000).optional().nullable(),
});

const cancelSchema = z.object({
  reason: z.string().trim().max(1000).optional().nullable(),
});

const receiveProcurementSchema = z.object({
  poNumber: z.string().trim().optional().nullable(),
  invoiceNumber: z.string().trim().optional().nullable(),
  actualUnitCost: z.coerce.number().min(0).optional(),
  quantity: z.coerce.number().int().min(1).max(100).optional(),
  locationId: z.string().uuid().optional().nullable(),
  vendor: z.string().trim().optional().nullable(),
  purchaseDate: z.string().optional().nullable(),
  warrantyEnd: z.string().optional().nullable(),
  serialNumbers: z.array(z.string().trim()).optional(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

const processDisposalSchema = z.object({
  method: z.enum(['SCRAP', 'SOLD', 'DONATED', 'E_WASTE', 'LOST']).optional(),
  salvageValue: z.coerce.number().min(0).optional(),
  vendor: z.string().trim().optional().nullable(),
  certificateRef: z.string().trim().optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

const inspectReturnSchema = z.object({
  coreAssetPresent: z.boolean().default(true),
  condition: z.enum(['NEW', 'GOOD', 'FAIR', 'DAMAGED']).default('GOOD'),
  locationId: z.string().uuid().optional().nullable(),
  missingAccessories: z.array(z.string().trim()).default([]),
  damageOrShortageAmount: z.coerce.number().min(0).default(0),
  notes: z.string().trim().max(1000).optional().nullable(),
});

const settleClaimSchema = z.object({
  resolution: z.enum(['DEDUCTED_IN_FNF', 'PAID_REPLACED', 'WAIVED']),
  settledAmount: z.coerce.number().min(0).optional(),
  settlementNotes: z.string().trim().max(1000).optional().nullable(),
});

const stageSchema = z.object({
  name: z.string().trim().min(2, 'Stage name is required'),
  mode: z.enum(['ANY', 'ALL']).default('ANY'),
  approverRoles: z
    .array(z.enum(['ADMIN', 'IT', 'HR', 'FINANCE', 'MANAGER', 'EMPLOYEE']))
    .min(1, 'Select at least one approver role'),
  requiredApprovals: z.coerce.number().int().min(1).default(1),
  maxAmount: z.coerce.number().min(0).optional().nullable(),
});

const policySchema = z.object({
  name: z.string().trim().min(2, 'Policy name is required'),
  description: z.string().trim().max(1000).optional().nullable(),
  subjectType: z.enum(['RETURN', 'REPAIR', 'PROCUREMENT', 'DISPOSAL']),
  priority: z.coerce.number().int().min(0).max(1000).default(100),
  isActive: z.boolean().default(true),
  conditions: z.record(z.any()).optional().nullable(),
  stages: z.array(stageSchema).min(1, 'Add at least one approval stage'),
});

const policyUpdateSchema = policySchema.partial().extend({
  stages: z.array(stageSchema).min(1).optional(),
});

function sanitizeStages(stages) {
  return stages.map((stage, index) => ({
    sequence: index + 1,
    name: stage.name,
    mode: stage.mode,
    approverRoles: stage.approverRoles,
    requiredApprovals: stage.mode === 'ANY' ? 1 : Math.max(1, stage.requiredApprovals || 1),
    maxAmount: stage.maxAmount === undefined || stage.maxAmount === '' ? null : stage.maxAmount,
  }));
}

export const listApprovalInbox = async (req, res, next) => {
  try {
    const scope = ['all', 'requests', 'fulfillment'].includes(req.query.scope)
      ? req.query.scope
      : 'inbox';
    if (scope === 'all' && !canManagePolicies(req.user)) {
      return res.status(403).json({ message: 'Only approval administrators can view all requests' });
    }

    const result = await listApprovals({
      organizationId: req.organizationId,
      user: req.user,
      scope,
      status: req.query.status,
      subjectType: req.query.subjectType,
      search: req.query.search || '',
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
};

export const getApprovalDetail = async (req, res, next) => {
  try {
    const request = await getApproval({
      organizationId: req.organizationId,
      user: req.user,
      requestId: req.params.id,
    });
    res.json({ request });
  } catch (err) {
    next(err);
  }
};

export const getPendingCount = async (req, res, next) => {
  try {
    const count = await pendingApprovalCount({
      organizationId: req.organizationId,
      user: req.user,
    });
    res.json({ count });
  } catch (err) {
    next(err);
  }
};

export const submitDecision = async (req, res, next) => {
  try {
    const data = decisionSchema.parse(req.body);
    const request = await decideApproval({
      organizationId: req.organizationId,
      user: req.user,
      requestId: req.params.id,
      decision: data.decision,
      comment: data.comment || null,
      ipAddress: req.ip,
    });
    res.json({ request });
  } catch (err) {
    next(err);
  }
};

export const cancelApprovalRequest = async (req, res, next) => {
  try {
    const data = cancelSchema.parse(req.body);
    const request = await cancelApproval({
      organizationId: req.organizationId,
      user: req.user,
      requestId: req.params.id,
      reason: data.reason || null,
      ipAddress: req.ip,
    });
    res.json({ request });
  } catch (err) {
    next(err);
  }
};

export const receiveApprovedProcurement = async (req, res, next) => {
  try {
    const data = receiveProcurementSchema.parse(req.body || {});
    const result = await receiveProcurement({
      organizationId: req.organizationId,
      user: req.user,
      requestId: req.params.id,
      fulfillment: data,
      ipAddress: req.ip,
    });
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
};

export const processApprovedDisposal = async (req, res, next) => {
  try {
    const data = processDisposalSchema.parse(req.body || {});
    const result = await processDisposal({
      organizationId: req.organizationId,
      user: req.user,
      requestId: req.params.id,
      fulfillment: data,
      ipAddress: req.ip,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
};

export const inspectReturnRequest = async (req, res, next) => {
  try {
    const data = inspectReturnSchema.parse(req.body || {});
    const result = await inspectReturn({
      organizationId: req.organizationId,
      user: req.user,
      requestId: req.params.id,
      inspection: data,
      ipAddress: req.ip,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
};

export const settleClaim = async (req, res, next) => {
  try {
    const data = settleClaimSchema.parse(req.body);
    const claim = await settleRecoveryClaim({
      organizationId: req.organizationId,
      user: req.user,
      claimId: req.params.claimId,
      resolution: data.resolution,
      settledAmount: data.settledAmount,
      settlementNotes: data.settlementNotes,
      ipAddress: req.ip,
    });
    res.json({ claim });
  } catch (err) {
    next(err);
  }
};

export const listApprovalPolicies = async (req, res, next) => {
  try {
    await withTransaction(req.organizationId, async (tx) => {
      await ensureDefaultPolicies(tx, req.organizationId, req.user.id);
    });

    const policies = await prisma.approvalPolicy.findMany({
      where: { organizationId: req.organizationId },
      include: { stages: { orderBy: { sequence: 'asc' } } },
      orderBy: [{ subjectType: 'asc' }, { priority: 'asc' }, { name: 'asc' }],
    });

    res.json({ policies });
  } catch (err) {
    next(err);
  }
};

export const createApprovalPolicy = async (req, res, next) => {
  try {
    const data = policySchema.parse(req.body);

    const policy = await withTransaction(req.organizationId, async (tx) => {
      const created = await tx.approvalPolicy.create({
        data: {
          organizationId: req.organizationId,
          name: data.name,
          description: data.description || null,
          subjectType: data.subjectType,
          priority: data.priority,
          isActive: data.isActive,
          conditions: data.conditions || undefined,
          createdById: req.user.id,
          stages: {
            create: sanitizeStages(data.stages).map((stage) => ({
              organizationId: req.organizationId,
              ...stage,
            })),
          },
        },
        include: { stages: { orderBy: { sequence: 'asc' } } },
      });

      await recordAudit(
        {
          organizationId: req.organizationId,
          actorId: req.user.id,
          action: 'APPROVAL_POLICY_CREATED',
          entityType: 'APPROVAL_POLICY',
          entityId: created.id,
          summary: `Created ${created.subjectType} approval policy "${created.name}"`,
          changes: { stages: created.stages.length, priority: created.priority },
        },
        tx
      );

      return created;
    });

    res.status(201).json({ policy });
  } catch (err) {
    next(err);
  }
};

export const updateApprovalPolicy = async (req, res, next) => {
  try {
    const data = policyUpdateSchema.parse(req.body);

    const policy = await withTransaction(req.organizationId, async (tx) => {
      const existing = await tx.approvalPolicy.findFirst({
        where: { id: req.params.id, organizationId: req.organizationId },
      });
      if (!existing) {
        const error = new Error('Approval policy not found');
        error.statusCode = 404;
        throw error;
      }

      if (data.stages) {
        await tx.approvalPolicyStage.deleteMany({ where: { policyId: existing.id } });
      }

      const updated = await tx.approvalPolicy.update({
        where: { id: existing.id },
        data: {
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.description !== undefined ? { description: data.description || null } : {}),
          ...(data.subjectType !== undefined ? { subjectType: data.subjectType } : {}),
          ...(data.priority !== undefined ? { priority: data.priority } : {}),
          ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
          ...(data.conditions !== undefined ? { conditions: data.conditions || null } : {}),
          ...(data.stages
            ? {
                stages: {
                  create: sanitizeStages(data.stages).map((stage) => ({
                    organizationId: req.organizationId,
                    ...stage,
                  })),
                },
              }
            : {}),
        },
        include: { stages: { orderBy: { sequence: 'asc' } } },
      });

      await recordAudit(
        {
          organizationId: req.organizationId,
          actorId: req.user.id,
          action: 'APPROVAL_POLICY_UPDATED',
          entityType: 'APPROVAL_POLICY',
          entityId: updated.id,
          summary: `Updated approval policy "${updated.name}"`,
          changes: { isActive: updated.isActive, stages: updated.stages.length },
        },
        tx
      );

      return updated;
    });

    res.json({ policy });
  } catch (err) {
    next(err);
  }
};

export const archiveApprovalPolicy = async (req, res, next) => {
  try {
    const policy = await withTransaction(req.organizationId, async (tx) => {
      const existing = await tx.approvalPolicy.findFirst({
        where: { id: req.params.id, organizationId: req.organizationId },
      });
      if (!existing) {
        const error = new Error('Approval policy not found');
        error.statusCode = 404;
        throw error;
      }

      const updated = await tx.approvalPolicy.update({
        where: { id: existing.id },
        data: { isActive: false },
        include: { stages: { orderBy: { sequence: 'asc' } } },
      });

      await recordAudit(
        {
          organizationId: req.organizationId,
          actorId: req.user.id,
          action: 'APPROVAL_POLICY_ARCHIVED',
          entityType: 'APPROVAL_POLICY',
          entityId: updated.id,
          summary: `Archived approval policy "${updated.name}"`,
        },
        tx
      );

      return updated;
    });

    res.json({ policy });
  } catch (err) {
    next(err);
  }
};
