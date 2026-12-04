import { z } from 'zod';
import prisma from '../config/db.js';
import { withTransaction } from '../config/tenant.js';
import { recordAudit } from '../utils/auditLogger.js';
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

    const [assets, totalUsers, expiringWarranties, recentAudits] = await Promise.all([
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
      },
      statusCounts,
      expiringWarranties,
      recentAudits,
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
        },
      });

      if (!person) {
        const err = new Error('Employee not found');
        err.statusCode = 404;
        throw err;
      }

      assertDifferentActor(req.user.id, person.id, 'complete exit clearance for');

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
