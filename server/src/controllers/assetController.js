import { z } from 'zod';
import prisma from '../config/db.js';
import { withTransaction } from '../config/tenant.js';
import { recordAudit } from '../utils/auditLogger.js';
import { computeBookValue } from '../utils/valuation.js';
import { assertTransition, assertStatus } from '../domain/assetLifecycle.js';
import { assertNotAssignedToActor } from '../domain/segregation.js';

const createAssetSchema = z.object({
  name: z.string().min(2, 'Asset name is required'),
  assetCode: z.string().trim().optional(),
  tagNumber: z.string().trim().optional().nullable(),
  serialNumber: z.string().trim().optional().nullable(),
  brand: z.string().trim().optional().nullable(),
  model: z.string().trim().optional().nullable(),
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

async function generateNextAssetCode(tx, org) {
  const prefix = org.slug
    .split('-')
    .map((s) => s[0])
    .join('')
    .toUpperCase()
    .slice(0, 4) || 'AST';

  const count = await tx.asset.count({ where: { organizationId: org.id } });
  let seq = count + 1;
  while (true) {
    const candidate = `${prefix}-${String(seq).padStart(4, '0')}`;
    const existing = await tx.asset.findFirst({
      where: { organizationId: org.id, assetCode: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
    seq += 1;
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
      const assetCode = data.assetCode?.trim() || (await generateNextAssetCode(tx, org));

      const asset = await tx.asset.create({
        data: {
          organizationId: orgId,
          assetCode,
          tagNumber: data.tagNumber || assetCode,
          serialNumber: data.serialNumber || null,
          name: data.name,
          brand: data.brand || null,
          model: data.model || null,
          categoryId: data.categoryId,
          locationId: data.locationId || null,
          condition: data.condition,
          status: 'AVAILABLE',
          purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : null,
          purchasePrice: data.purchasePrice,
          currentValue: data.purchasePrice,
          currency: org.currency || 'INR',
          warrantyEnd: data.warrantyEnd ? new Date(data.warrantyEnd) : null,
          vendor: data.vendor || null,
          invoiceNumber: data.invoiceNumber || null,
          notes: data.notes || null,
          specs: data.specs || null,
        },
        include: {
          category: { select: { id: true, name: true } },
          location: { select: { id: true, name: true } },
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
          changes: { assetCode: asset.assetCode, purchasePrice: asset.purchasePrice },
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

      const asset = await tx.asset.update({
        where: { id: existing.id },
        data: {
          ...data,
          purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : data.purchaseDate === null ? null : existing.purchaseDate,
          warrantyEnd: data.warrantyEnd ? new Date(data.warrantyEnd) : data.warrantyEnd === null ? null : existing.warrantyEnd,
        },
        include: {
          category: { select: { id: true, name: true } },
          location: { select: { id: true, name: true } },
          assignedTo: { select: { id: true, name: true, email: true } },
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

      const previousHolder = asset.assignedTo;
      const receiptNumber = `RET-${asset.assetCode}-${Date.now().toString().slice(-6)}`;

      const updatedAsset = await tx.asset.update({
        where: { id: asset.id },
        data: {
          status: 'AVAILABLE',
          assignedToId: null,
          condition,
          ...(locationId ? { locationId } : {}),
        },
        include: {
          category: { select: { id: true, name: true } },
          location: { select: { id: true, name: true } },
        },
      });

      const custodyEvent = await tx.custodyEvent.create({
        data: {
          organizationId: orgId,
          assetId: asset.id,
          userId: previousHolder?.id || null,
          performedById: req.user.id,
          eventType: 'RETURNED',
          condition,
          receiptNumber,
          notes: notes || `Returned to IT pool by ${previousHolder?.name || 'custodian'}`,
        },
      });

      await recordAudit(
        {
          organizationId: orgId,
          actorId: req.user.id,
          action: 'ASSET_RETURNED',
          entityType: 'ASSET',
          entityId: asset.id,
          summary: `Returned ${asset.assetCode} from ${previousHolder?.name || 'employee'} to stock`,
          changes: { fromStatus: 'ASSIGNED', toStatus: 'AVAILABLE', condition },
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
          status: 'OPEN',
        },
      });

      const updated = await tx.asset.update({
        where: { id: asset.id },
        data: { status: 'UNDER_REPAIR' },
      });

      await tx.custodyEvent.create({
        data: {
          organizationId: orgId,
          assetId: asset.id,
          userId: asset.assignedToId,
          performedById: req.user.id,
          eventType: 'REPAIR_OUT',
          condition: 'FAIR',
          receiptNumber: `REP-${asset.assetCode}-${Date.now().toString().slice(-6)}`,
          notes: `Sent for repair (${data.priority}): ${data.issueDescription}`,
        },
      });

      await recordAudit(
        {
          organizationId: orgId,
          actorId: req.user.id,
          action: 'REPAIR_OPENED',
          entityType: 'ASSET',
          entityId: asset.id,
          summary: `Logged ${data.priority} repair for ${asset.assetCode}: ${data.issueDescription}`,
          changes: { ticketId: ticket.id, estimatedCost: data.estimatedCost },
          ipAddress: req.ip,
        },
        tx
      );

      return { asset: updated, ticket };
    });

    res.status(201).json(result);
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
          ? 'DISPOSED'
          : ticket.asset.assignedToId
            ? 'ASSIGNED'
            : 'AVAILABLE';

      assertTransition('UNDER_REPAIR', nextStatus, 'complete a repair for');

      const updatedAsset = await tx.asset.update({
        where: { id: ticket.assetId },
        data: {
          status: nextStatus,
          condition: data.condition,
          ...(data.outcome === 'UNREPAIRABLE'
            ? {
                assignedToId: null,
                disposalMethod: 'SCRAP',
                disposalNotes: data.resolutionNotes || 'Marked unrepairable after vendor diagnosis',
                disposedAt: new Date(),
              }
            : {}),
        },
      });

      await tx.custodyEvent.create({
        data: {
          organizationId: orgId,
          assetId: ticket.assetId,
          userId: ticket.asset.assignedToId,
          performedById: req.user.id,
          eventType: data.outcome === 'UNREPAIRABLE' ? 'DISPOSED' : 'REPAIR_IN',
          condition: data.condition,
          receiptNumber: `RCL-${ticket.asset.assetCode}-${Date.now().toString().slice(-6)}`,
          notes: data.resolutionNotes || `Repair closed as ${data.outcome} (Cost: ${data.actualCost})`,
        },
      });

      await recordAudit(
        {
          organizationId: orgId,
          actorId: req.user.id,
          action: 'REPAIR_CLOSED',
          entityType: 'ASSET',
          entityId: ticket.assetId,
          summary: `Closed repair for ${ticket.asset.assetCode} (${data.outcome}) · Cost ${data.actualCost}`,
          changes: { actualCost: data.actualCost, nextStatus },
          ipAddress: req.ip,
        },
        tx
      );

      return { asset: updatedAsset, ticket: updatedTicket };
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

      const updated = await tx.asset.update({
        where: { id: asset.id },
        data: {
          status: nextStatus,
          assignedToId: null,
          disposalMethod: data.method,
          salvageValue: data.salvageValue,
          disposalNotes: data.notes,
          disposedAt: new Date(),
        },
      });

      await tx.custodyEvent.create({
        data: {
          organizationId: orgId,
          assetId: asset.id,
          userId: asset.assignedToId,
          performedById: req.user.id,
          eventType: 'DISPOSED',
          condition: asset.condition,
          receiptNumber: `DSP-${asset.assetCode}-${Date.now().toString().slice(-6)}`,
          notes: `${data.method}: ${data.notes} (Salvage: ${data.salvageValue})`,
        },
      });

      await recordAudit(
        {
          organizationId: orgId,
          actorId: req.user.id,
          action: 'ASSET_DISPOSED',
          entityType: 'ASSET',
          entityId: asset.id,
          summary: `Marked ${asset.assetCode} as ${nextStatus} (${data.method})`,
          changes: { method: data.method, salvageValue: data.salvageValue },
          ipAddress: req.ip,
        },
        tx
      );

      return { asset: updated };
    });

    res.json(result);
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
