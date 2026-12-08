import { z } from 'zod';
import prisma from '../config/db.js';
import { withTransaction } from '../config/tenant.js';
import { recordAudit } from '../utils/auditLogger.js';

const WORK_ORDER_STATUSES = ['OPEN', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'CANCELLED'];
const WORK_ORDER_TYPES = ['CORRECTIVE', 'PREVENTIVE'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

const createWorkOrderSchema = z.object({
  assetId: z.string().uuid(),
  title: z.string().trim().min(2),
  description: z.string().trim().optional().nullable(),
  type: z.enum(WORK_ORDER_TYPES).default('CORRECTIVE'),
  priority: z.enum(PRIORITIES).default('MEDIUM'),
  assignedToId: z.string().uuid().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  repairTicketId: z.string().uuid().optional().nullable(),
  planId: z.string().uuid().optional().nullable(),
  tasks: z.array(z.string().trim().min(1)).optional().default([]),
  laborCost: z.coerce.number().min(0).optional().default(0),
  partsCost: z.coerce.number().min(0).optional().default(0),
  downtimeMinutes: z.coerce.number().int().min(0).optional().default(0),
});

const updateWorkOrderSchema = z.object({
  title: z.string().trim().min(2).optional(),
  description: z.string().trim().optional().nullable(),
  priority: z.enum(PRIORITIES).optional(),
  status: z.enum(WORK_ORDER_STATUSES).optional(),
  assignedToId: z.string().uuid().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  resolutionNotes: z.string().trim().optional().nullable(),
  repairTicketId: z.string().uuid().optional().nullable(),
  laborCost: z.coerce.number().min(0).optional(),
  partsCost: z.coerce.number().min(0).optional(),
  downtimeMinutes: z.coerce.number().int().min(0).optional(),
});

const createPlanSchema = z.object({
  assetId: z.string().uuid(),
  name: z.string().trim().min(2),
  description: z.string().trim().optional().nullable(),
  frequencyDays: z.coerce.number().int().min(1).max(3650),
  nextDueAt: z.string(),
  priority: z.enum(PRIORITIES).default('MEDIUM'),
  checklistTemplate: z.array(z.string().trim().min(1)).optional().default([]),
  isActive: z.boolean().optional().default(true),
});

const updatePlanSchema = createPlanSchema.partial();

function httpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

const WO_INCLUDE = {
  asset: { select: { id: true, assetCode: true, name: true, status: true, location: { select: { id: true, name: true } } } },
  assignedTo: { select: { id: true, name: true, email: true, role: true } },
  createdBy: { select: { id: true, name: true } },
  plan: { select: { id: true, name: true, frequencyDays: true } },
  repairTicket: { select: { id: true, status: true, issueDescription: true } },
  tasks: { orderBy: { sequence: 'asc' } },
};

async function assertAsset(tx, organizationId, assetId) {
  const asset = await tx.asset.findFirst({ where: { id: assetId, organizationId, archivedAt: null }, select: { id: true, assetCode: true, name: true } });
  if (!asset) throw httpError(404, 'Asset not found');
  return asset;
}

async function assertUser(tx, organizationId, userId) {
  if (!userId) return null;
  const user = await tx.user.findFirst({ where: { id: userId, organizationId, status: 'ACTIVE' }, select: { id: true, name: true } });
  if (!user) throw httpError(404, 'Assigned user not found in this organization');
  return user;
}

export const listWorkOrders = async (req, res, next) => {
  try {
    const orgId = req.organizationId;
    const { status = '', type = '', assetId = '', assignedToId = '', search = '', overdue = '' } = req.query;
    const where = {
      organizationId: orgId,
      ...(status ? { status } : {}),
      ...(type ? { type } : {}),
      ...(assetId ? { assetId } : {}),
      ...(assignedToId ? { assignedToId } : {}),
      ...(overdue === 'true' ? { dueDate: { lt: new Date() }, status: { in: ['OPEN', 'IN_PROGRESS', 'ON_HOLD'] } } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: String(search), mode: 'insensitive' } },
              { description: { contains: String(search), mode: 'insensitive' } },
              { asset: { assetCode: { contains: String(search), mode: 'insensitive' } } },
              { asset: { name: { contains: String(search), mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const now = new Date();
    const [items, statusGroups, overdueCount] = await Promise.all([
      prisma.workOrder.findMany({ where, orderBy: [{ status: 'asc' }, { dueDate: 'asc' }, { createdAt: 'desc' }], take: 200, include: WO_INCLUDE }),
      prisma.workOrder.groupBy({ by: ['status'], where: { organizationId: orgId }, _count: { _all: true } }),
      prisma.workOrder.count({ where: { organizationId: orgId, dueDate: { lt: now }, status: { in: ['OPEN', 'IN_PROGRESS', 'ON_HOLD'] } } }),
    ]);

    const statusCounts = statusGroups.reduce((acc, row) => { acc[row.status] = row._count._all; return acc; }, {});
    res.json({ items, statusCounts, overdueCount });
  } catch (err) { next(err); }
};

export const getWorkOrder = async (req, res, next) => {
  try {
    const item = await prisma.workOrder.findFirst({ where: { id: req.params.id, organizationId: req.organizationId }, include: WO_INCLUDE });
    if (!item) return res.status(404).json({ message: 'Work order not found' });
    res.json({ workOrder: item });
  } catch (err) { next(err); }
};

export const createWorkOrder = async (req, res, next) => {
  try {
    const data = createWorkOrderSchema.parse(req.body);
    const orgId = req.organizationId;

    const workOrder = await withTransaction(orgId, async (tx) => {
      await assertAsset(tx, orgId, data.assetId);
      await assertUser(tx, orgId, data.assignedToId);
      if (data.repairTicketId) {
        const repair = await tx.repairTicket.findFirst({ where: { id: data.repairTicketId, organizationId: orgId } });
        if (!repair) throw httpError(404, 'Repair ticket not found');
      }
      if (data.planId) {
        const plan = await tx.maintenancePlan.findFirst({ where: { id: data.planId, organizationId: orgId } });
        if (!plan) throw httpError(404, 'Maintenance plan not found');
      }

      const created = await tx.workOrder.create({
        data: {
          organizationId: orgId,
          assetId: data.assetId,
          title: data.title,
          description: data.description || null,
          type: data.type,
          priority: data.priority,
          assignedToId: data.assignedToId || null,
          dueDate: data.dueDate ? new Date(data.dueDate) : null,
          repairTicketId: data.repairTicketId || null,
          planId: data.planId || null,
          createdById: req.user.id,
          laborCost: data.laborCost ?? 0,
          partsCost: data.partsCost ?? 0,
          downtimeMinutes: data.downtimeMinutes ?? 0,
          tasks: data.tasks?.length ? { create: data.tasks.map((title, i) => ({ title, sequence: i + 1 })) } : undefined,
        },
        include: WO_INCLUDE,
      });

      await recordAudit({
        organizationId: orgId,
        actorId: req.user.id,
        action: 'WORK_ORDER_CREATED',
        entityType: 'WORK_ORDER',
        entityId: created.id,
        summary: `Created work order "${created.title}" for ${created.asset.assetCode}`,
        changes: { type: created.type, priority: created.priority, assetId: created.assetId },
        ipAddress: req.ip,
      }, tx);

      return created;
    });

    res.status(201).json({ workOrder });
  } catch (err) { next(err); }
};

export const updateWorkOrder = async (req, res, next) => {
  try {
    const data = updateWorkOrderSchema.parse(req.body);
    const orgId = req.organizationId;

    const workOrder = await withTransaction(orgId, async (tx) => {
      const existing = await tx.workOrder.findFirst({ where: { id: req.params.id, organizationId: orgId }, include: { tasks: true, asset: { select: { assetCode: true } } } });
      if (!existing) throw httpError(404, 'Work order not found');
      if (data.assignedToId !== undefined) await assertUser(tx, orgId, data.assignedToId);
      if (data.repairTicketId !== undefined && data.repairTicketId) {
        const repair = await tx.repairTicket.findFirst({ where: { id: data.repairTicketId, organizationId: orgId } });
        if (!repair) throw httpError(404, 'Repair ticket not found');
      }

      if (data.status === 'COMPLETED') {
        const incomplete = existing.tasks.filter((t) => !t.isCompleted);
        if (incomplete.length > 0) throw httpError(400, `Cannot complete work order: ${incomplete.length} task(s) still open`);
      }

      const nextStatus = data.status || existing.status;
      const patch = {
        ...data,
        ...(data.assignedToId !== undefined ? { assignedToId: data.assignedToId || null } : {}),
        ...(data.dueDate !== undefined ? { dueDate: data.dueDate ? new Date(data.dueDate) : null } : {}),
      };
      if (nextStatus === 'IN_PROGRESS' && !existing.startedAt) patch.startedAt = new Date();
      if (nextStatus === 'COMPLETED') patch.completedAt = new Date();
      if (nextStatus !== 'COMPLETED' && existing.status === 'COMPLETED') patch.completedAt = null;

      const updated = await tx.workOrder.update({ where: { id: existing.id }, data: patch, include: WO_INCLUDE });

      await recordAudit({
        organizationId: orgId,
        actorId: req.user.id,
        action: 'WORK_ORDER_UPDATED',
        entityType: 'WORK_ORDER',
        entityId: updated.id,
        summary: `Updated work order "${updated.title}" (${updated.status})`,
        changes: data,
        ipAddress: req.ip,
      }, tx);

      return updated;
    });

    res.json({ workOrder });
  } catch (err) { next(err); }
};

export const updateWorkOrderTask = async (req, res, next) => {
  try {
    const body = z.object({ isCompleted: z.boolean(), notes: z.string().trim().optional().nullable() }).parse(req.body);
    const orgId = req.organizationId;
    const task = await withTransaction(orgId, async (tx) => {
      const wo = await tx.workOrder.findFirst({ where: { id: req.params.id, organizationId: orgId }, select: { id: true, title: true } });
      if (!wo) throw httpError(404, 'Work order not found');
      const existing = await tx.workOrderTask.findFirst({ where: { id: req.params.taskId, workOrderId: wo.id } });
      if (!existing) throw httpError(404, 'Task not found');
      const updated = await tx.workOrderTask.update({
        where: { id: existing.id },
        data: { isCompleted: body.isCompleted, completedAt: body.isCompleted ? new Date() : null, ...(body.notes !== undefined ? { notes: body.notes } : {}) },
      });
      await recordAudit({
        organizationId: orgId,
        actorId: req.user.id,
        action: 'WORK_ORDER_TASK_UPDATED',
        entityType: 'WORK_ORDER',
        entityId: wo.id,
        summary: `${body.isCompleted ? 'Completed' : 'Reopened'} task "${existing.title}" on "${wo.title}"`,
        changes: { taskId: existing.id, isCompleted: body.isCompleted },
        ipAddress: req.ip,
      }, tx);
      return updated;
    });
    res.json({ task });
  } catch (err) { next(err); }
};

export const listMaintenancePlans = async (req, res, next) => {
  try {
    const orgId = req.organizationId;
    const { assetId = '', active = '' } = req.query;
    const plans = await prisma.maintenancePlan.findMany({
      where: { organizationId: orgId, ...(assetId ? { assetId } : {}), ...(active === 'true' ? { isActive: true } : active === 'false' ? { isActive: false } : {}) },
      orderBy: [{ isActive: 'desc' }, { nextDueAt: 'asc' }],
      include: {
        asset: { select: { id: true, assetCode: true, name: true, status: true } },
        createdBy: { select: { id: true, name: true } },
        _count: { select: { workOrders: true } },
      },
    });
    res.json({ plans });
  } catch (err) { next(err); }
};

export const createMaintenancePlan = async (req, res, next) => {
  try {
    const data = createPlanSchema.parse(req.body);
    const orgId = req.organizationId;
    const plan = await withTransaction(orgId, async (tx) => {
      await assertAsset(tx, orgId, data.assetId);
      const created = await tx.maintenancePlan.create({
        data: {
          organizationId: orgId,
          assetId: data.assetId,
          name: data.name,
          description: data.description || null,
          frequencyDays: data.frequencyDays,
          nextDueAt: new Date(data.nextDueAt),
          priority: data.priority,
          checklistTemplate: data.checklistTemplate || [],
          isActive: data.isActive ?? true,
          createdById: req.user.id,
        },
        include: { asset: { select: { id: true, assetCode: true, name: true } } },
      });
      await recordAudit({
        organizationId: orgId,
        actorId: req.user.id,
        action: 'MAINTENANCE_PLAN_CREATED',
        entityType: 'MAINTENANCE_PLAN',
        entityId: created.id,
        summary: `Created maintenance plan "${created.name}" for ${created.asset.assetCode}`,
        changes: { frequencyDays: created.frequencyDays, nextDueAt: created.nextDueAt },
        ipAddress: req.ip,
      }, tx);
      return created;
    });
    res.status(201).json({ plan });
  } catch (err) { next(err); }
};

export const updateMaintenancePlan = async (req, res, next) => {
  try {
    const data = updatePlanSchema.parse(req.body);
    const orgId = req.organizationId;
    const plan = await withTransaction(orgId, async (tx) => {
      const existing = await tx.maintenancePlan.findFirst({ where: { id: req.params.id, organizationId: orgId } });
      if (!existing) throw httpError(404, 'Maintenance plan not found');
      if (data.assetId) await assertAsset(tx, orgId, data.assetId);
      const updated = await tx.maintenancePlan.update({
        where: { id: existing.id },
        data: {
          ...data,
          ...(data.nextDueAt ? { nextDueAt: new Date(data.nextDueAt) } : {}),
          ...(data.checklistTemplate ? { checklistTemplate: data.checklistTemplate } : {}),
        },
        include: { asset: { select: { id: true, assetCode: true, name: true } } },
      });
      await recordAudit({
        organizationId: orgId,
        actorId: req.user.id,
        action: 'MAINTENANCE_PLAN_UPDATED',
        entityType: 'MAINTENANCE_PLAN',
        entityId: updated.id,
        summary: `Updated maintenance plan "${updated.name}"`,
        changes: data,
        ipAddress: req.ip,
      }, tx);
      return updated;
    });
    res.json({ plan });
  } catch (err) { next(err); }
};

export const generateDueWorkOrders = async (req, res, next) => {
  try {
    const orgId = req.organizationId;
    const now = new Date();
    const result = await withTransaction(orgId, async (tx) => {
      const duePlans = await tx.maintenancePlan.findMany({
        where: { organizationId: orgId, isActive: true, nextDueAt: { lte: now } },
        include: { asset: { select: { id: true, assetCode: true, name: true, archivedAt: true } } },
      });

      let created = 0;
      for (const plan of duePlans) {
        if (plan.asset.archivedAt) continue;
        const existingOpen = await tx.workOrder.findFirst({
          where: { organizationId: orgId, planId: plan.id, status: { in: ['OPEN', 'IN_PROGRESS', 'ON_HOLD'] } },
          select: { id: true },
        });
        if (existingOpen) continue;

        const checklist = Array.isArray(plan.checklistTemplate) ? plan.checklistTemplate : [];
        const wo = await tx.workOrder.create({
          data: {
            organizationId: orgId,
            assetId: plan.assetId,
            planId: plan.id,
            title: `PM: ${plan.name}`,
            description: plan.description || `Scheduled preventive maintenance for ${plan.asset.assetCode}`,
            type: 'PREVENTIVE',
            priority: plan.priority,
            status: 'OPEN',
            dueDate: plan.nextDueAt,
            createdById: req.user.id,
            tasks: checklist.length ? { create: checklist.map((title, i) => ({ title: String(title), sequence: i + 1 })) } : undefined,
          },
        });

        const nextDueAt = new Date(plan.nextDueAt);
        while (nextDueAt <= now) nextDueAt.setDate(nextDueAt.getDate() + plan.frequencyDays);
        await tx.maintenancePlan.update({ where: { id: plan.id }, data: { lastGeneratedAt: now, nextDueAt } });

        await recordAudit({
          organizationId: orgId,
          actorId: req.user.id,
          action: 'WORK_ORDER_GENERATED',
          entityType: 'WORK_ORDER',
          entityId: wo.id,
          summary: `Generated PM work order for ${plan.asset.assetCode} (${plan.name})`,
          changes: { planId: plan.id, nextDueAt },
          ipAddress: req.ip,
        }, tx);
        created += 1;
      }

      return { created, checked: duePlans.length };
    });

    res.json(result);
  } catch (err) { next(err); }
};
