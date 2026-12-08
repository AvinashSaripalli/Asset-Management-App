import { z } from 'zod';
import prisma from '../config/db.js';
import { withTransaction } from '../config/tenant.js';
import { recordAudit } from '../utils/auditLogger.js';
import { computeBookValue } from '../utils/valuation.js';
import { assertTransition, assertStatus } from '../domain/assetLifecycle.js';
import { deriveAssetPrefix, formatAssetCode } from '../domain/assetCode.js';
import { assertNotAssignedToActor } from '../domain/segregation.js';
import { createApprovalRequest } from '../services/approvalService.js';

const createAssetSchema = z.object({
  name: z.string().trim().min(2, 'Asset name is required').optional(),
  assetCode: z.string().trim().optional(),
  tagNumber: z.string().trim().optional().nullable(),
  serialNumber: z.string().trim().optional().nullable(),
  brand: z.string().trim().optional().nullable(),
  model: z.string().trim().optional().nullable(),
  modelId: z.string().uuid().optional().nullable(),
  categoryId: z.string().uuid('Valid category is required'),
  locationId: z.string().uuid().optional().nullable(),
  condition: z.enum(['NEW', 'GOOD', 'FAIR', 'DAMAGED']).default('NEW'),
  purchaseDate: z.string().optional().nullable(),
  purchasePrice: z.coerce.number().min(0).default(0),
  warrantyEnd: z.string().optional().nullable(),
  vendor: z.string().trim().optional().nullable(),
  invoiceNumber: z.string().trim().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
  specs: z.record(z.any()).optional().nullable(),
});

const updateAssetSchema = createAssetSchema.partial();

const issueSchema = z.object({
  userId: z.string().uuid('Select a valid employee custodian'),
  condition: z.enum(['NEW', 'GOOD', 'FAIR', 'DAMAGED']).default('GOOD'),
  notes: z.string().trim().optional(),
  signatureData: z.string().optional(),
});

const returnSchema = z.object({
  condition: z.enum(['NEW', 'GOOD', 'FAIR', 'DAMAGED']).default('GOOD'),
  locationId: z.string().uuid().optional().nullable(),
  notes: z.string().trim().optional(),
});

const transferSchema = z.object({
  locationId: z.string().uuid('Select a destination location'),
  notes: z.string().trim().optional(),
});

const repairCreateSchema = z.object({
  vendor: z.string().trim().optional().nullable(),
  issueDescription: z.string().min(3, 'Describe the fault or maintenance required'),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
  estimatedCost: z.coerce.number().min(0).default(0),
});

const repairCompleteSchema = z.object({
  actualCost: z.coerce.number().min(0).default(0),
  condition: z.enum(['NEW', 'GOOD', 'FAIR', 'DAMAGED']).default('GOOD'),
  outcome: z.enum(['COMPLETED', 'UNREPAIRABLE']).default('COMPLETED'),
  resolutionNotes: z.string().trim().optional(),
});

const disposeSchema = z.object({
  method: z.enum(['SCRAP', 'SOLD', 'DONATED', 'E_WASTE', 'LOST']).default('SCRAP'),
  salvageValue: z.coerce.number().min(0).default(0),
  notes: z.string().trim().min(2, 'Disposal or write-off reason is required'),
});

function conflictError(message) {
  const error = new Error(message);
  error.statusCode = 409;
  return error;
}

async function assertUniqueIdentifiers(tx, organizationId, { assetCode, tagNumber, serialNumber }, excludeId = null) {
  const exclude = excludeId ? { id: { not: excludeId } } : {};

  if (assetCode) {
    const dup = await tx.asset.findFirst({
      where: { organizationId, assetCode: { equals: assetCode, mode: 'insensitive' }, ...exclude },
      select: { assetCode: true },
    });
    if (dup) throw conflictError(`Asset code "${assetCode}" already exists in this organization`);
  }

  if (tagNumber) {
    const dup = await tx.asset.findFirst({
      where: { organizationId, tagNumber: { equals: tagNumber, mode: 'insensitive' }, ...exclude },
      select: { assetCode: true },
    });
    if (dup) throw conflictError(`Tag number "${tagNumber}" is already used by ${dup.assetCode}`);
  }

  if (serialNumber) {
    const dup = await tx.asset.findFirst({
      where: { organizationId, serialNumber: { equals: serialNumber, mode: 'insensitive' }, ...exclude },
      select: { assetCode: true },
    });
    if (dup) throw conflictError(`Serial number "${serialNumber}" is already registered to ${dup.assetCode}`);
  }
}

async function generateNextAssetCode(tx, org) {
  const prefix = deriveAssetPrefix(org.slug);

  const rows = await tx.$queryRaw`
    INSERT INTO "AssetSequence" ("organizationId", "lastValue")
    VALUES (${org.id}, 1)
    ON CONFLICT ("organizationId")
    DO UPDATE SET "lastValue" = "AssetSequence"."lastValue" + 1
    RETURNING "lastValue"`;
  let sequence = Number(rows[0].lastValue);

  // The row lock is held until this transaction commits, so concurrent creates can
  // never receive the same number. Skip legacy codes that already occupy a number.
  while (true) {
    const candidate = formatAssetCode(prefix, sequence);
    const existing = await tx.asset.findFirst({
      where: { organizationId: org.id, assetCode: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;

    const bumped = await tx.$queryRaw`
      UPDATE "AssetSequence"
      SET "lastValue" = "lastValue" + 1
      WHERE "organizationId" = ${org.id}
      RETURNING "lastValue"`;
    sequence = Number(bumped[0].lastValue);
  }
}

export const listAssets = async (req, res, next) => {
  try {
    const orgId = req.organizationId;
    const { search = '', status = '', categoryId = '', locationId = '', page = 1, limit = 25 } = req.query;

    const where = {
      organizationId: orgId,
      archivedAt: null,
      ...(status ? { status } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(locationId ? { locationId } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: String(search), mode: 'insensitive' } },
              { assetCode: { contains: String(search), mode: 'insensitive' } },
              { serialNumber: { contains: String(search), mode: 'insensitive' } },
              { brand: { contains: String(search), mode: 'insensitive' } },
              { model: { contains: String(search), mode: 'insensitive' } },
              { assignedTo: { name: { contains: String(search), mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const skip = (Math.max(1, Number(page)) - 1) * Math.min(100, Number(limit));
    const take = Math.min(100, Math.max(1, Number(limit)));

    const [items, total, statusGroups] = await Promise.all([
      prisma.asset.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          category: { select: { id: true, name: true, code: true } },
          location: { select: { id: true, name: true, code: true, building: true } },
          assignedTo: { select: { id: true, name: true, email: true, department: true, employeeId: true } },
          enterpriseModel: { select: { id: true, name: true, modelNumber: true, manufacturer: true } },
        },
      }),
      prisma.asset.count({ where }),
      prisma.asset.groupBy({
        by: ['status'],
        where: { organizationId: orgId, archivedAt: null },
        _count: { _all: true },
      }),
    ]);

    const statusCounts = statusGroups.reduce((acc, row) => {
      acc[row.status] = row._count._all;
      return acc;
    }, {});

    res.json({
      items,
      total,
      page: Number(page),
      limit: take,
      statusCounts,
    });
  } catch (err) {
    next(err);
  }
};

export const getAsset = async (req, res, next) => {
  try {
    const asset = await prisma.asset.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.organizationId,
        archivedAt: null,
      },
      include: {
        category: true,
        enterpriseModel: true,
        location: true,
        assignedTo: {
          select: { id: true, name: true, email: true, department: true, designation: true, employeeId: true, phone: true },
        },
        custodyEvents: {
          orderBy: { createdAt: 'desc' },
          take: 25,
          include: {
            user: { select: { id: true, name: true, employeeId: true } },
            performedBy: { select: { id: true, name: true, role: true } },
          },
        },
        repairs: {
          orderBy: { openedAt: 'desc' },
          include: {
            reportedBy: { select: { id: true, name: true } },
          },
        },
      },
    });

    if (!asset) {
      return res.status(404).json({ message: 'Asset not found' });
    }

    const totalRepairSpend = asset.repairs.reduce(
      (sum, r) => sum + Number(r.status === 'COMPLETED' || r.status === 'UNREPAIRABLE' ? r.actualCost || r.estimatedCost : r.estimatedCost || 0),
      0
    );
    const computedBookValue = computeBookValue(asset);
    const tco = Number(asset.purchasePrice || 0) + totalRepairSpend;

    res.json({
      asset: {
        ...asset,
        computedBookValue,
        totalRepairSpend,
        tco,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const createAsset = async (req, res, next) => {
  try {
    const data = createAssetSchema.parse(req.body);
    const orgId = req.organizationId;

    const created = await withTransaction(req.organizationId, async (tx) => {
      const org = await tx.organization.findUnique({ where: { id: orgId } });
      const customCode = data.assetCode?.trim() || null;
      const assetCode = customCode || (await generateNextAssetCode(tx, org));
      const tagNumber = data.tagNumber?.trim() || assetCode;
      const serialNumber = data.serialNumber?.trim() || null;

      await assertUniqueIdentifiers(tx, orgId, { assetCode: customCode, tagNumber, serialNumber });

      let modelRecord = null;
      if (data.modelId) {
        modelRecord = await tx.enterpriseModel.findFirst({
          where: { id: data.modelId, organizationId: orgId },
          include: { category: { select: { id: true, name: true } } },
        });
        if (!modelRecord) {
          const err = new Error('Selected enterprise model not found in this organization');
          err.statusCode = 404;
          throw err;
        }
        if (modelRecord.status !== 'ACTIVE') {
          const err = new Error('Cannot create assets from a retired model');
          err.statusCode = 400;
          throw err;
        }
        if (modelRecord.categoryId !== data.categoryId) {
          const err = new Error('Selected model does not belong to the chosen category');
          err.statusCode = 400;
          throw err;
        }
      }

      const name = data.name?.trim() || modelRecord?.name;
      if (!name) {
        const err = new Error('Asset name is required');
        err.statusCode = 400;
        throw err;
      }
      const brand = data.brand ?? modelRecord?.manufacturer ?? null;
      const model = data.model ?? modelRecord?.modelNumber ?? null;
      const warrantyEnd = data.warrantyEnd
        ? new Date(data.warrantyEnd)
        : modelRecord?.defaultWarrantyMonths != null && data.purchaseDate
          ? new Date(new Date(data.purchaseDate).setMonth(new Date(data.purchaseDate).getMonth() + modelRecord.defaultWarrantyMonths))
          : null;

      const asset = await tx.asset.create({
        data: {
          organizationId: orgId,
          assetCode,
          tagNumber,
          serialNumber,
          name,
          brand,
          model,
          modelId: modelRecord?.id || null,
          categoryId: data.categoryId,
          locationId: data.locationId || null,
          condition: data.condition,
          status: 'AVAILABLE',
          purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : null,
          purchasePrice: data.purchasePrice,
          currentValue: data.purchasePrice,
          currency: org.currency || 'INR',
          warrantyEnd,
          vendor: data.vendor || null,
          invoiceNumber: data.invoiceNumber || null,
          notes: data.notes || null,
          specs: data.specs ?? modelRecord?.specifications ?? null,
        },
        include: {
          category: { select: { id: true, name: true } },
          location: { select: { id: true, name: true } },
          enterpriseModel: { select: { id: true, name: true, modelNumber: true, manufacturer: true } },
        },
      });

      await recordAudit(
        {
          organizationId: orgId,
          actorId: req.user.id,
          action: 'ASSET_CREATED',
          entityType: 'ASSET',
          entityId: asset.id,
          summary: `Registered asset ${asset.assetCode} (${asset.name})`,
          changes: { assetCode: asset.assetCode, purchasePrice: Number(asset.purchasePrice), modelId: asset.modelId },
          ipAddress: req.ip,
        },
        tx
      );

      return asset;
    });

    res.status(201).json({ asset: created });
  } catch (err) {
    next(err);
  }
};

export const updateAsset = async (req, res, next) => {
  try {
    const data = updateAssetSchema.parse(req.body);
    const orgId = req.organizationId;

    const updated = await withTransaction(req.organizationId, async (tx) => {
      const existing = await tx.asset.findFirst({
        where: { id: req.params.id, organizationId: orgId, archivedAt: null },
      });
      if (!existing) {
        const err = new Error('Asset not found');
        err.statusCode = 404;
        throw err;
      }

      const has = (key) => Object.prototype.hasOwnProperty.call(data, key);
      const trimmedCode = has('assetCode') ? data.assetCode?.trim() || null : null;
      const nextTag = has('tagNumber') ? data.tagNumber?.trim() || null : null;
      const nextSerial = has('serialNumber') ? data.serialNumber?.trim() || null : null;

      await assertUniqueIdentifiers(
        tx,
        orgId,
        { assetCode: trimmedCode, tagNumber: nextTag, serialNumber: nextSerial },
        existing.id
      );

      const targetModelId = has('modelId') ? data.modelId || null : existing.modelId;
      const targetCategory = has('categoryId') ? data.categoryId : existing.categoryId;
      let modelRecord = null;
      if (targetModelId) {
        modelRecord = await tx.enterpriseModel.findFirst({
          where: { id: targetModelId, organizationId: orgId },
          select: { id: true, categoryId: true, status: true, name: true, modelNumber: true, manufacturer: true, specifications: true },
        });
        if (!modelRecord) {
          const err = new Error('Selected enterprise model not found in this organization');
          err.statusCode = 404;
          throw err;
        }
        if (modelRecord.status !== 'ACTIVE' && has('modelId') && data.modelId) {
          const err = new Error('Cannot link an asset to a retired model');
          err.statusCode = 400;
          throw err;
        }
        if (modelRecord.categoryId !== targetCategory) {
          const err = new Error('Selected model does not belong to the chosen category');
          err.statusCode = 400;
          throw err;
        }
      }

      const asset = await tx.asset.update({
        where: { id: existing.id },
        data: {
          ...data,
          ...(trimmedCode ? { assetCode: trimmedCode } : {}),
          ...(has('tagNumber') ? { tagNumber: nextTag } : {}),
          ...(has('serialNumber') ? { serialNumber: nextSerial } : {}),
          ...(has('modelId') ? { modelId: data.modelId || null } : {}),
          ...(has('modelId') && modelRecord && !has('brand') ? { brand: modelRecord.manufacturer || existing.brand } : {}),
          ...(has('modelId') && modelRecord && !has('model') ? { model: modelRecord.modelNumber || existing.model } : {}),
          purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : data.purchaseDate === null ? null : existing.purchaseDate,
          warrantyEnd: data.warrantyEnd ? new Date(data.warrantyEnd) : data.warrantyEnd === null ? null : existing.warrantyEnd,
        },
        include: {
          category: { select: { id: true, name: true } },
          location: { select: { id: true, name: true } },
          assignedTo: { select: { id: true, name: true, email: true } },
          enterpriseModel: { select: { id: true, name: true, modelNumber: true, manufacturer: true } },
        },
      });

      await recordAudit(
        {
          organizationId: orgId,
          actorId: req.user.id,
          action: 'ASSET_UPDATED',
          entityType: 'ASSET',
          entityId: asset.id,
          summary: `Updated details for ${asset.assetCode}`,
          changes: data,
          ipAddress: req.ip,
        },
        tx
      );

      return asset;
    });

    res.json({ asset: updated });
  } catch (err) {
    next(err);
  }
};

export const issueAsset = async (req, res, next) => {
  try {
    const { userId, condition, notes, signatureData } = issueSchema.parse(req.body);
    const orgId = req.organizationId;

    const result = await withTransaction(req.organizationId, async (tx) => {
      const asset = await tx.asset.findFirst({
        where: { id: req.params.id, organizationId: orgId, archivedAt: null },
      });
      if (!asset) {
        const err = new Error('Asset not found');
        err.statusCode = 404;
        throw err;
      }

      assertTransition(asset.status, 'ASSIGNED', 'issue');

      const recipient = await tx.user.findFirst({
        where: { id: userId, organizationId: orgId },
        select: { id: true, name: true, status: true },
      });
      if (!recipient) {
        const err = new Error('Recipient employee not found in this organization');
        err.statusCode = 404;
        throw err;
      }
      if (recipient.status !== 'ACTIVE') {
        const err = new Error(`Cannot issue equipment to ${recipient.status.toLowerCase()} employee`);
        err.statusCode = 400;
        throw err;
      }

      const receiptNumber = `DEL-${asset.assetCode}-${Date.now().toString().slice(-6)}`;

      const updatedAsset = await tx.asset.update({
        where: { id: asset.id },
        data: {
          status: 'ASSIGNED',
          assignedToId: recipient.id,
          condition,
        },
        include: {
          category: { select: { id: true, name: true } },
          location: { select: { id: true, name: true } },
          assignedTo: { select: { id: true, name: true, email: true, department: true } },
        },
      });

      const custodyEvent = await tx.custodyEvent.create({
        data: {
          organizationId: orgId,
          assetId: asset.id,
          userId: recipient.id,
          performedById: req.user.id,
          eventType: 'ISSUED',
          condition,
          receiptNumber,
          signatureData: signatureData || null,
          notes: notes || `Issued to ${recipient.name}`,
        },
      });

      await recordAudit(
        {
          organizationId: orgId,
          actorId: req.user.id,
          action: 'ASSET_ISSUED',
          entityType: 'ASSET',
          entityId: asset.id,
          summary: `Issued ${asset.assetCode} to ${recipient.name} (${receiptNumber})`,
          changes: { fromStatus: asset.status, toStatus: 'ASSIGNED', assignedToId: recipient.id },
          ipAddress: req.ip,
        },
        tx
      );

      return { asset: updatedAsset, custodyEvent };
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
};

export const returnAsset = async (req, res, next) => {
  try {
    const { condition, locationId, notes } = returnSchema.parse(req.body);
    const orgId = req.organizationId;

    const result = await withTransaction(req.organizationId, async (tx) => {
      const asset = await tx.asset.findFirst({
        where: { id: req.params.id, organizationId: orgId, archivedAt: null },
        include: { assignedTo: { select: { id: true, name: true } } },
      });
      if (!asset) {
        const err = new Error('Asset not found');
        err.statusCode = 404;
        throw err;
      }

      assertStatus(asset.status, 'ASSIGNED', 'return');

      const approvalRequest = await createApprovalRequest(tx, {
        organizationId: orgId,
        subjectType: 'RETURN',
        subjectId: asset.id,
        assetId: asset.id,
        requestedById: req.user.id,
        requestedForId: asset.assignedToId,
        amount: 0,
        currency: asset.currency,
        summary: `Return ${asset.assetCode} from ${asset.assignedTo?.name || 'custodian'} to stock`,
        payload: {
          assetId: asset.id,
          assetCode: asset.assetCode,
          condition,
          locationId: locationId || null,
          notes: notes || null,
        },
        context: { categoryId: asset.categoryId },
      });

      return { asset, pendingApproval: true, approvalRequest };
    });

    res.status(202).json(result);
  } catch (err) {
    next(err);
  }
};

export const transferAsset = async (req, res, next) => {
  try {
    const { locationId, notes } = transferSchema.parse(req.body);
    const orgId = req.organizationId;

    const result = await withTransaction(req.organizationId, async (tx) => {
      const asset = await tx.asset.findFirst({
        where: { id: req.params.id, organizationId: orgId, archivedAt: null },
        include: { location: { select: { name: true } } },
      });
      if (!asset) {
        const err = new Error('Asset not found');
        err.statusCode = 404;
        throw err;
      }

      const destLoc = await tx.location.findFirst({
        where: { id: locationId, organizationId: orgId },
      });
      if (!destLoc) {
        const err = new Error('Destination location not found');
        err.statusCode = 404;
        throw err;
      }

      const updated = await tx.asset.update({
        where: { id: asset.id },
        data: { locationId: destLoc.id },
        include: { location: true },
      });

      const event = await tx.custodyEvent.create({
        data: {
          organizationId: orgId,
          assetId: asset.id,
          userId: asset.assignedToId,
          performedById: req.user.id,
          eventType: 'TRANSFERRED',
          condition: asset.condition,
          receiptNumber: `TRF-${asset.assetCode}-${Date.now().toString().slice(-6)}`,
          notes: notes || `Moved from ${asset.location?.name || 'Unassigned'} to ${destLoc.name}`,
        },
      });

      await recordAudit(
        {
          organizationId: orgId,
          actorId: req.user.id,
          action: 'ASSET_TRANSFERRED',
          entityType: 'ASSET',
          entityId: asset.id,
          summary: `Transferred ${asset.assetCode} to ${destLoc.name}`,
          changes: { fromLocation: asset.location?.name || null, toLocation: destLoc.name },
          ipAddress: req.ip,
        },
        tx
      );

      return { asset: updated, custodyEvent: event };
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
};

export const createRepair = async (req, res, next) => {
  try {
    const data = repairCreateSchema.parse(req.body);
    const orgId = req.organizationId;

    const result = await withTransaction(req.organizationId, async (tx) => {
      const asset = await tx.asset.findFirst({
        where: { id: req.params.id, organizationId: orgId, archivedAt: null },
      });
      if (!asset) {
        const err = new Error('Asset not found');
        err.statusCode = 404;
        throw err;
      }
      assertTransition(asset.status, 'UNDER_REPAIR', 'open a repair for');

      const ticket = await tx.repairTicket.create({
        data: {
          organizationId: orgId,
          assetId: asset.id,
          reportedById: req.user.id,
          vendor: data.vendor || null,
          issueDescription: data.issueDescription,
          priority: data.priority,
          estimatedCost: data.estimatedCost,
          status: 'PENDING_APPROVAL',
        },
      });

      const updated = await tx.asset.update({
        where: { id: asset.id },
        data: { status: 'UNDER_REPAIR' },
      });

      const approvalRequest = await createApprovalRequest(tx, {
        organizationId: orgId,
        subjectType: 'REPAIR',
        subjectId: ticket.id,
        assetId: asset.id,
        requestedById: req.user.id,
        requestedForId: asset.assignedToId,
        amount: data.estimatedCost,
        currency: asset.currency,
        summary: `Repair ${asset.assetCode}: ${data.issueDescription}`,
        payload: {
          assetId: asset.id,
          ticketId: ticket.id,
          vendor: data.vendor || null,
          issueDescription: data.issueDescription,
          priority: data.priority,
          estimatedCost: data.estimatedCost,
        },
        context: {
          priority: data.priority,
          categoryId: asset.categoryId,
          department: req.user.department,
        },
      });

      await recordAudit(
        {
          organizationId: orgId,
          actorId: req.user.id,
          action: 'REPAIR_REQUESTED',
          entityType: 'ASSET',
          entityId: asset.id,
          summary: `Requested ${data.priority} repair approval for ${asset.assetCode}: ${data.issueDescription}`,
          changes: { ticketId: ticket.id, estimatedCost: data.estimatedCost, approvalRequestId: approvalRequest.id },
          ipAddress: req.ip,
        },
        tx
      );

      return { asset: updated, ticket, pendingApproval: true, approvalRequest };
    });

    res.status(202).json(result);
  } catch (err) {
    next(err);
  }
};

export const completeRepair = async (req, res, next) => {
  try {
    const data = repairCompleteSchema.parse(req.body);
    const orgId = req.organizationId;

    const result = await withTransaction(req.organizationId, async (tx) => {
      const ticket = await tx.repairTicket.findFirst({
        where: { id: req.params.repairId, assetId: req.params.id, organizationId: orgId },
        include: { asset: true },
      });
      if (!ticket) {
        const err = new Error('Repair ticket not found');
        err.statusCode = 404;
        throw err;
      }
      if (ticket.status === 'COMPLETED' || ticket.status === 'UNREPAIRABLE') {
        const err = new Error('Repair ticket is already closed');
        err.statusCode = 400;
        throw err;
      }
      if (ticket.status === 'PENDING_APPROVAL') {
        const err = new Error('Repair ticket is awaiting approval and cannot be completed yet');
        err.statusCode = 400;
        throw err;
      }
      if (ticket.status === 'REJECTED') {
        const err = new Error('Repair ticket was rejected during approval');
        err.statusCode = 400;
        throw err;
      }

      assertStatus(ticket.asset.status, 'UNDER_REPAIR', 'close a repair for');

      const updatedTicket = await tx.repairTicket.update({
        where: { id: ticket.id },
        data: {
          status: data.outcome,
          actualCost: data.actualCost,
          resolutionNotes: data.resolutionNotes || null,
          completedAt: new Date(),
        },
      });

      const nextStatus =
        data.outcome === 'UNREPAIRABLE'
          ? 'UNDER_REPAIR'
          : ticket.asset.assignedToId
            ? 'ASSIGNED'
            : 'AVAILABLE';

      if (data.outcome !== 'UNREPAIRABLE') {
        assertTransition('UNDER_REPAIR', nextStatus, 'complete a repair for');
      }

      const updatedAsset = await tx.asset.update({
        where: { id: ticket.assetId },
        data: {
          status: nextStatus,
          condition: data.condition,
        },
      });

      await tx.custodyEvent.create({
        data: {
          organizationId: orgId,
          assetId: ticket.assetId,
          userId: ticket.asset.assignedToId,
          performedById: req.user.id,
          eventType: 'REPAIR_IN',
          condition: data.condition,
          receiptNumber: `RCL-${ticket.asset.assetCode}-${Date.now().toString().slice(-6)}`,
          notes: data.resolutionNotes || `Repair closed as ${data.outcome} (Cost: ${data.actualCost})`,
        },
      });

      let disposalApproval = null;
      if (data.outcome === 'UNREPAIRABLE') {
        disposalApproval = await createApprovalRequest(tx, {
          organizationId: orgId,
          subjectType: 'DISPOSAL',
          subjectId: ticket.asset.id,
          assetId: ticket.asset.id,
          requestedById: req.user.id,
          amount: 0,
          currency: ticket.asset.currency,
          summary: `Dispose unrepairable ${ticket.asset.assetCode}: ${data.resolutionNotes || ticket.issueDescription}`,
          payload: {
            assetId: ticket.asset.id,
            assetCode: ticket.asset.assetCode,
            method: 'E_WASTE',
            salvageValue: 0,
            notes: data.resolutionNotes || 'Marked unrepairable after vendor diagnosis',
          },
          context: { categoryId: ticket.asset.categoryId, department: req.user.department },
        });
      }

      await recordAudit(
        {
          organizationId: orgId,
          actorId: req.user.id,
          action: 'REPAIR_CLOSED',
          entityType: 'ASSET',
          entityId: ticket.assetId,
          summary: `Closed repair for ${ticket.asset.assetCode} (${data.outcome}) · Cost ${data.actualCost}`,
          changes: { actualCost: data.actualCost, nextStatus, disposalApprovalId: disposalApproval?.id || null },
          ipAddress: req.ip,
        },
        tx
      );

      return {
        asset: updatedAsset,
        ticket: updatedTicket,
        pendingDisposalApproval: Boolean(disposalApproval),
        disposalApproval,
      };
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
};

export const disposeAsset = async (req, res, next) => {
  try {
    const data = disposeSchema.parse(req.body);
    const orgId = req.organizationId;

    const result = await withTransaction(req.organizationId, async (tx) => {
      const asset = await tx.asset.findFirst({
        where: { id: req.params.id, organizationId: orgId, archivedAt: null },
      });
      if (!asset) {
        const err = new Error('Asset not found');
        err.statusCode = 404;
        throw err;
      }
      assertNotAssignedToActor(asset, req.user.id, 'dispose of');
      if (asset.status === 'ASSIGNED' && data.method !== 'LOST') {
        const err = new Error('Return assigned asset to stock before disposing');
        err.statusCode = 400;
        throw err;
      }

      const nextStatus = data.method === 'LOST' ? 'LOST' : 'DISPOSED';
      assertTransition(asset.status, nextStatus, 'dispose of');

      const approvalRequest = await createApprovalRequest(tx, {
        organizationId: orgId,
        subjectType: 'DISPOSAL',
        subjectId: asset.id,
        assetId: asset.id,
        requestedById: req.user.id,
        amount: data.salvageValue,
        currency: asset.currency,
        summary: `Dispose ${asset.assetCode} (${data.method}): ${data.notes}`,
        payload: {
          assetId: asset.id,
          assetCode: asset.assetCode,
          method: data.method,
          salvageValue: data.salvageValue,
          notes: data.notes,
        },
        context: { categoryId: asset.categoryId, department: req.user.department },
      });

      return { asset, pendingApproval: true, approvalRequest };
    });

    res.status(202).json(result);
  } catch (err) {
    next(err);
  }
};

export const archiveAsset = async (req, res, next) => {
  try {
    const orgId = req.organizationId;

    await withTransaction(req.organizationId, async (tx) => {
      const asset = await tx.asset.findFirst({
        where: { id: req.params.id, organizationId: orgId, archivedAt: null },
      });
      if (!asset) {
        const err = new Error('Asset not found');
        err.statusCode = 404;
        throw err;
      }
      if (asset.status === 'ASSIGNED') {
        const err = new Error('Cannot archive an actively assigned asset. Return it first.');
        err.statusCode = 400;
        throw err;
      }

      assertTransition(asset.status, 'DISPOSED', 'archive');

      await tx.asset.update({
        where: { id: asset.id },
        data: { archivedAt: new Date(), status: 'DISPOSED' },
      });

      await recordAudit(
        {
          organizationId: orgId,
          actorId: req.user.id,
          action: 'ASSET_ARCHIVED',
          entityType: 'ASSET',
          entityId: asset.id,
          summary: `Archived asset ${asset.assetCode}`,
          ipAddress: req.ip,
        },
        tx
      );
    });

    res.json({ message: 'Asset archived cleanly' });
  } catch (err) {
    next(err);
  }
};
