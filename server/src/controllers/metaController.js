import { z } from 'zod';
import prisma from '../config/db.js';
import { withTransaction } from '../config/tenant.js';
import { recordAudit } from '../utils/auditLogger.js';
import { computeAuditHash } from '../domain/auditChain.js';
import { revokeAllSessionsTx } from '../utils/sessions.js';
import { assertDifferentActor } from '../domain/segregation.js';

const createCategorySchema = z.object({
  name: z.string().min(2),
  code: z.string().min(2).max(12),
  depreciationMethod: z.enum(['SLM', 'WDV']).default('SLM'),
  usefulLifeYears: z.coerce.number().int().min(1).max(30).default(3),
  salvagePercent: z.coerce.number().min(0).max(50).default(5),
});

const createLocationSchema = z.object({
  name: z.string().min(2),
  code: z.string().min(2).max(16),
  building: z.string().optional().nullable(),
  floor: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
});

const createDepartmentSchema = z.object({
  name: z.string().min(2),
  code: z.string().min(2).max(12),
  headName: z.string().optional().nullable(),
});

const createModelSchema = z.object({
  name: z.string().min(2),
  modelNumber: z.string().min(1).max(64),
  manufacturer: z.string().trim().optional().nullable(),
  categoryId: z.string().uuid('Valid category is required'),
  description: z.string().trim().optional().nullable(),
  specifications: z.record(z.any()).optional().nullable(),
  defaultUsefulLifeYears: z.coerce.number().int().min(1).max(40).optional().nullable(),
  defaultSalvagePercent: z.coerce.number().min(0).max(100).optional().nullable(),
  defaultWarrantyMonths: z.coerce.number().int().min(0).max(240).optional().nullable(),
  status: z.enum(['ACTIVE', 'RETIRED']).default('ACTIVE'),
});

const createCustodianSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  employeeId: z.string().optional().nullable(),
  department: z.string().optional().nullable(),
  designation: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
});

export const getDashboardSummary = async (req, res, next) => {
  try {
    const orgId = req.organizationId;
    const now = new Date();
    const in30Days = new Date(now.getTime() + 30 * 86400000);

    const [assets, totalUsers, expiringWarranties, recentAudits, overdueWorkOrders, duePlans] = await Promise.all([
      prisma.asset.findMany({
        where: { organizationId: orgId, archivedAt: null },
        select: { status: true, purchasePrice: true, currentValue: true },
      }),
      prisma.user.count({ where: { organizationId: orgId, status: 'ACTIVE' } }),
      prisma.asset.findMany({
        where: {
          organizationId: orgId,
          archivedAt: null,
          warrantyEnd: { lte: in30Days },
        },
        take: 5,
        orderBy: { warrantyEnd: 'asc' },
        select: { id: true, assetCode: true, name: true, warrantyEnd: true, status: true },
      }),
      prisma.auditLog.findMany({
        where: { organizationId: orgId },
        take: 8,
        orderBy: { createdAt: 'desc' },
        include: { actor: { select: { id: true, name: true, role: true } } },
      }),
      prisma.workOrder.findMany({
        where: { organizationId: orgId, dueDate: { lt: now }, status: { in: ['OPEN', 'IN_PROGRESS', 'ON_HOLD'] } },
        take: 5,
        orderBy: { dueDate: 'asc' },
        select: { id: true, title: true, dueDate: true, status: true, priority: true, asset: { select: { assetCode: true, name: true } } },
      }),
      prisma.maintenancePlan.findMany({
        where: { organizationId: orgId, isActive: true, nextDueAt: { lte: in30Days } },
        take: 5,
        orderBy: { nextDueAt: 'asc' },
        select: { id: true, name: true, nextDueAt: true, frequencyDays: true, asset: { select: { assetCode: true, name: true } } },
      }),
    ]);

    const statusCounts = {};
    let totalPurchaseValue = 0;
    let totalBookValue = 0;

    for (const a of assets) {
      statusCounts[a.status] = (statusCounts[a.status] || 0) + 1;
      totalPurchaseValue += Number(a.purchasePrice || 0);
      totalBookValue += Number(a.currentValue || 0);
    }

    res.json({
      metrics: {
        totalAssets: assets.length,
        availableAssets: statusCounts.AVAILABLE || 0,
        assignedAssets: statusCounts.ASSIGNED || 0,
        underRepairAssets: statusCounts.UNDER_REPAIR || 0,
        totalUsers,
        totalPurchaseValue,
        totalBookValue,
        overdueWorkOrders: overdueWorkOrders.length,
        dueMaintenancePlans: duePlans.length,
      },
      statusCounts,
      expiringWarranties,
      recentAudits,
      overdueWorkOrders,
      dueMaintenancePlans: duePlans,
    });
  } catch (err) {
    next(err);
  }
};

export const listOrganizations = async (req, res, next) => {
  try {
    if (!req.user.isMspOperator) {
      const org = await prisma.organization.findUnique({ where: { id: req.user.organizationId } });
      return res.json({ organizations: org ? [org] : [] });
    }
    const organizations = await prisma.organization.findMany({
      orderBy: [{ isInternal: 'desc' }, { name: 'asc' }],
    });
    res.json({ organizations });
  } catch (err) {
    next(err);
  }
};

export const listCategories = async (req, res, next) => {
  try {
    const categories = await prisma.category.findMany({
      where: { organizationId: req.organizationId },
      orderBy: { name: 'asc' },
      include: { _count: { select: { assets: true } } },
    });
    res.json({ categories });
  } catch (err) {
    next(err);
  }
};

export const createCategory = async (req, res, next) => {
  try {
    const data = createCategorySchema.parse(req.body);
    const category = await prisma.category.create({
      data: {
        ...data,
        code: data.code.toUpperCase(),
        organizationId: req.organizationId,
      },
    });
    res.status(201).json({ category });
  } catch (err) {
    next(err);
  }
};

export const listLocations = async (req, res, next) => {
  try {
    const locations = await prisma.location.findMany({
      where: { organizationId: req.organizationId },
      orderBy: { name: 'asc' },
      include: { _count: { select: { assets: true } } },
    });
    res.json({ locations });
  } catch (err) {
    next(err);
  }
};

export const createLocation = async (req, res, next) => {
  try {
    const data = createLocationSchema.parse(req.body);
    const location = await prisma.location.create({
      data: {
        ...data,
        code: data.code.toUpperCase(),
        organizationId: req.organizationId,
      },
    });
    res.status(201).json({ location });
  } catch (err) {
    next(err);
  }
};

export const listDepartments = async (req, res, next) => {
  try {
    const departments = await prisma.department.findMany({
      where: { organizationId: req.organizationId },
      orderBy: { name: 'asc' },
    });
    res.json({ departments });
  } catch (err) {
    next(err);
  }
};

export const createDepartment = async (req, res, next) => {
  try {
    const data = createDepartmentSchema.parse(req.body);
    const department = await prisma.department.create({
      data: {
        ...data,
        code: data.code.toUpperCase(),
        organizationId: req.organizationId,
      },
    });
    res.status(201).json({ department });
  } catch (err) {
    next(err);
  }
};

export const listModels = async (req, res, next) => {
  try {
    const models = await prisma.enterpriseModel.findMany({
      where: { organizationId: req.organizationId },
      orderBy: [{ manufacturer: 'asc' }, { name: 'asc' }],
      include: {
        category: { select: { id: true, name: true, code: true } },
        _count: { select: { assets: true } },
      },
    });
    res.json({ models });
  } catch (err) {
    next(err);
  }
};

export const createModel = async (req, res, next) => {
  try {
    const data = createModelSchema.parse(req.body);
    const model = await prisma.enterpriseModel.create({
      data: {
        ...data,
        modelNumber: data.modelNumber.trim(),
        manufacturer: data.manufacturer?.trim() || null,
        organizationId: req.organizationId,
      },
      include: { category: { select: { id: true, name: true, code: true } } },
    });

    await recordAudit({
      organizationId: req.organizationId,
      actorId: req.user.id,
      action: 'MODEL_CREATED',
      entityType: 'ENTERPRISE_MODEL',
      entityId: model.id,
      summary: `Created enterprise model ${[model.manufacturer, model.name, model.modelNumber].filter(Boolean).join(' ')}`,
      changes: { categoryId: model.categoryId, status: model.status },
      ipAddress: req.ip,
    });

    res.status(201).json({ model });
  } catch (err) {
    next(err);
  }
};

export const updateModel = async (req, res, next) => {
  try {
    const data = createModelSchema.partial().parse(req.body);
    const existing = await prisma.enterpriseModel.findFirst({
      where: { id: req.params.id, organizationId: req.organizationId },
    });
    if (!existing) return res.status(404).json({ message: 'Model not found' });

    const model = await prisma.enterpriseModel.update({
      where: { id: existing.id },
      data: {
        ...data,
        ...(data.modelNumber !== undefined ? { modelNumber: data.modelNumber.trim() } : {}),
        ...(data.manufacturer !== undefined ? { manufacturer: data.manufacturer?.trim() || null } : {}),
      },
      include: { category: { select: { id: true, name: true, code: true } } },
    });

    await recordAudit({
      organizationId: req.organizationId,
      actorId: req.user.id,
      action: 'MODEL_UPDATED',
      entityType: 'ENTERPRISE_MODEL',
      entityId: model.id,
      summary: `Updated enterprise model ${[model.manufacturer, model.name, model.modelNumber].filter(Boolean).join(' ')}`,
      changes: data,
      ipAddress: req.ip,
    });

    res.json({ model });
  } catch (err) {
    next(err);
  }
};

export const listUsers = async (req, res, next) => {
  try {
    const { search = '' } = req.query;
    const users = await prisma.user.findMany({
      where: {
        organizationId: req.organizationId,
        ...(search
          ? {
              OR: [
                { name: { contains: String(search), mode: 'insensitive' } },
                { email: { contains: String(search), mode: 'insensitive' } },
                { employeeId: { contains: String(search), mode: 'insensitive' } },
                { department: { contains: String(search), mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ isOperator: 'desc' }, { name: 'asc' }],
      select: {
        id: true,
        employeeId: true,
        name: true,
        email: true,
        role: true,
        isOperator: true,
        department: true,
        designation: true,
        phone: true,
        status: true,
        _count: { select: { assignedAssets: true } },
        assignedAssets: {
          where: { archivedAt: null },
          select: { id: true, assetCode: true, name: true, status: true, condition: true },
        },
      },
    });
    res.json({ users });
  } catch (err) {
    next(err);
  }
};

export const createCustodian = async (req, res, next) => {
  try {
    const data = createCustodianSchema.parse(req.body);
    const custodian = await prisma.user.create({
      data: {
        organizationId: req.organizationId,
        name: data.name,
        email: data.email.toLowerCase(),
        employeeId: data.employeeId || `EMP-${Date.now().toString().slice(-4)}`,
        department: data.department || null,
        designation: data.designation || null,
        phone: data.phone || null,
        role: 'EMPLOYEE',
        isOperator: false,
      },
    });

    await recordAudit({
      organizationId: req.organizationId,
      actorId: req.user.id,
      action: 'CUSTODIAN_CREATED',
      entityType: 'USER',
      entityId: custodian.id,
      summary: `Added employee custodian ${custodian.name}`,
      ipAddress: req.ip,
    });

    res.status(201).json({ user: custodian });
  } catch (err) {
    next(err);
  }
};

export const getUserCustody = async (req, res, next) => {
  try {
    const person = await prisma.user.findFirst({
      where: { id: req.params.id, organizationId: req.organizationId },
      select: {
        id: true,
        employeeId: true,
        name: true,
        email: true,
        department: true,
        designation: true,
        phone: true,
        role: true,
        isOperator: true,
        status: true,
        assignedAssets: {
          where: { archivedAt: null },
          include: {
            category: { select: { name: true } },
            location: { select: { name: true } },
          },
        },
        custodyHeld: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          include: {
            asset: { select: { id: true, assetCode: true, name: true } },
            performedBy: { select: { name: true } },
          },
        },
        recoveryClaimsHeld: {
          orderBy: { createdAt: 'desc' },
          include: {
            asset: { select: { id: true, assetCode: true, name: true } },
            settledBy: { select: { name: true, role: true } },
          },
        },
      },
    });

    if (!person) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    res.json({ person });
  } catch (err) {
    next(err);
  }
};

const exitClearanceSchema = z.object({
  reclaimAll: z.boolean().default(false),
  condition: z.enum(['NEW', 'GOOD', 'FAIR', 'DAMAGED']).default('GOOD'),
  locationId: z.string().uuid().optional().nullable(),
  remarks: z.string().trim().optional(),
});

export const processExitClearance = async (req, res, next) => {
  try {
    const { reclaimAll, condition, locationId, remarks } = exitClearanceSchema.parse(req.body || {});
    const orgId = req.organizationId;

    const result = await withTransaction(req.organizationId, async (tx) => {
      const person = await tx.user.findFirst({
        where: { id: req.params.id, organizationId: orgId },
        include: {
          organization: { select: { name: true } },
          assignedAssets: { where: { archivedAt: null } },
          recoveryClaimsHeld: { where: { status: 'PENDING_SETTLEMENT' } },
        },
      });

      if (!person) {
        const err = new Error('Employee not found');
        err.statusCode = 404;
        throw err;
      }

      assertDifferentActor(req.user.id, person.id, 'complete exit clearance for');

      if (person.recoveryClaimsHeld.length > 0) {
        const totalPending = person.recoveryClaimsHeld.reduce(
          (sum, c) => sum + Number(c.estimatedAmount || 0),
          0
        );
        const err = new Error(
          `Exit clearance blocked: ${person.name} has ${person.recoveryClaimsHeld.length} unsettled recovery claim(s) totaling ₹${totalPending.toLocaleString('en-IN')}. Settle or waive all claims in HR/Finance before completing exit.`
        );
        err.statusCode = 400;
        throw err;
      }

      if (person.assignedAssets.length > 0 && !reclaimAll) {
        const err = new Error(
          `Exit clearance blocked: ${person.name} still holds ${person.assignedAssets.length} active asset(s). Reclaim items before completing exit.`
        );
        err.statusCode = 400;
        throw err;
      }

      const reclaimedAssets = [];
      for (const ast of person.assignedAssets) {
        await tx.asset.update({
          where: { id: ast.id },
          data: {
            status: 'AVAILABLE',
            assignedToId: null,
            condition,
            ...(locationId ? { locationId } : {}),
          },
        });

        await tx.custodyEvent.create({
          data: {
            organizationId: orgId,
            assetId: ast.id,
            userId: person.id,
            performedById: req.user.id,
            eventType: 'RETURNED',
            condition,
            receiptNumber: `EXIT-${ast.assetCode}-${Date.now().toString().slice(-6)}`,
            notes: remarks || `Reclaimed during exit clearance of ${person.name}`,
          },
        });

        reclaimedAssets.push({ assetCode: ast.assetCode, name: ast.name });
      }

      const updatedUser = await tx.user.update({
        where: { id: person.id },
        data: { status: 'EXITED', isOperator: false, tokenVersion: { increment: 1 } },
        select: { id: true, name: true, employeeId: true, department: true, status: true },
      });

      await revokeAllSessionsTx(tx, person.id);

      const certificateNumber = `NODUES-${person.employeeId || 'EMP'}-${Date.now().toString().slice(-6)}`;

      await recordAudit(
        {
          organizationId: orgId,
          actorId: req.user.id,
          action: 'EXIT_CLEARANCE_COMPLETED',
          entityType: 'USER',
          entityId: person.id,
          summary: `Completed exit clearance for ${person.name} (${reclaimedAssets.length} assets reclaimed) · ${certificateNumber}`,
          changes: { certificateNumber, reclaimedAssets },
          ipAddress: req.ip,
        },
        tx
      );

      return {
        user: updatedUser,
        reclaimedCount: reclaimedAssets.length,
        reclaimedAssets,
        noDuesCertificate: {
          certificateNumber,
          organizationName: person.organization.name,
          employeeName: person.name,
          employeeId: person.employeeId,
          department: person.department,
          clearedBy: req.user.name,
          clearedAt: new Date().toISOString(),
          remarks: remarks || 'All company IT assets verified & settled.',
          reclaimedAssets,
        },
      };
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
};

export const verifyAuditLogs = async (req, res, next) => {
  try {
    const [logs, chain] = await Promise.all([
      prisma.auditLog.findMany({
        where: { organizationId: req.organizationId, hash: { not: null } },
        orderBy: { seq: 'asc' },
        select: {
          id: true,
          organizationId: true,
          actorId: true,
          action: true,
          entityType: true,
          entityId: true,
          summary: true,
          changes: true,
          ipAddress: true,
          seq: true,
          prevHash: true,
          hash: true,
          createdAt: true,
        },
      }),
      prisma.auditChain.findUnique({
        where: { organizationId: req.organizationId },
        select: { lastSeq: true, lastHash: true },
      }),
    ]);

    const problems = [];
    let prevHash = null;
    let prevSeq = null;

    for (const log of logs) {
      if (prevSeq !== null && log.seq !== prevSeq + 1) {
        problems.push({ id: log.id, seq: log.seq, reason: 'Sequence discontinuity' });
      }
      if ((log.prevHash || null) !== prevHash) {
        problems.push({ id: log.id, seq: log.seq, reason: 'Broken previous-hash link' });
      }
      if (computeAuditHash(log) !== log.hash) {
        problems.push({ id: log.id, seq: log.seq, reason: 'Hash mismatch' });
      }
      prevHash = log.hash;
      prevSeq = log.seq;
    }

    const chainSeq = chain?.lastSeq ?? 0;
    const chainHash = chain?.lastHash ?? null;
    if (chainSeq !== (prevSeq ?? 0)) {
      problems.push({
        id: null,
        seq: chainSeq,
        reason: 'Chain tail sequence does not match the audit log tail',
      });
    }
    if (chainHash !== prevHash) {
      problems.push({
        id: null,
        seq: chainSeq,
        reason: 'Chain tail hash does not match the audit log tail',
      });
    }

    res.json({
      valid: problems.length === 0,
      checked: logs.length,
      head: prevHash,
      chainSeq,
      problems: problems.slice(0, 50),
    });
  } catch (err) {
    next(err);
  }
};

export const listAuditLogs = async (req, res, next) => {
  try {
    const logs = await prisma.auditLog.findMany({
      where: { organizationId: req.organizationId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { actor: { select: { id: true, name: true, role: true } } },
    });
    res.json({ logs });
  } catch (err) {
    next(err);
  }
};

export const listRepairs = async (req, res, next) => {
  try {
    const { status = '', assetId = '' } = req.query;
    const tickets = await prisma.repairTicket.findMany({
      where: {
        organizationId: req.organizationId,
        ...(status ? { status } : {}),
        ...(assetId ? { assetId } : {}),
      },
      orderBy: { openedAt: 'desc' },
      take: 200,
      include: {
        asset: { select: { id: true, assetCode: true, name: true } },
        reportedBy: { select: { id: true, name: true } },
      },
    });
    res.json({ tickets });
  } catch (err) {
    next(err);
  }
};
