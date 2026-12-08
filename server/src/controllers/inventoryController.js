import { z } from 'zod';
import prisma from '../config/db.js';
import { withTransaction } from '../config/tenant.js';
import { recordAudit } from '../utils/auditLogger.js';

const err = (statusCode, message) => Object.assign(new Error(message), { statusCode });

const stockroomSchema = z.object({
  name: z.string().trim().min(2),
  code: z.string().trim().min(2).max(20),
  locationId: z.string().uuid().optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

const stockItemSchema = z.object({
  stockroomId: z.string().uuid(),
  name: z.string().trim().min(2),
  sku: z.string().trim().optional().nullable(),
  categoryId: z.string().uuid().optional().nullable(),
  modelId: z.string().uuid().optional().nullable(),
  quantityOnHand: z.coerce.number().int().min(0).optional().default(0),
  reorderPoint: z.coerce.number().int().min(0).optional().default(0),
});

const movementSchema = z.object({
  stockItemId: z.string().uuid(),
  movementType: z.enum(['IN', 'OUT', 'ADJUST']),
  quantity: z.coerce.number().int().min(1),
  notes: z.string().trim().optional().nullable(),
});

const transferSchema = z.object({
  assetId: z.string().uuid(),
  toLocationId: z.string().uuid(),
  fromStockroomId: z.string().uuid().optional().nullable(),
  toStockroomId: z.string().uuid().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
});

const loanSchema = z.object({
  assetId: z.string().uuid(),
  borrowerId: z.string().uuid(),
  dueDate: z.string().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
});

export const listStockrooms = async (req, res, next) => {
  try {
    const stockrooms = await prisma.stockroom.findMany({
      where: { organizationId: req.organizationId },
      orderBy: { name: 'asc' },
      include: {
        location: { select: { id: true, name: true } },
        _count: { select: { stockItems: true } },
      },
    });
    res.json({ stockrooms });
  } catch (e) { next(e); }
};

export const createStockroom = async (req, res, next) => {
  try {
    const data = stockroomSchema.parse(req.body);
    const stockroom = await prisma.stockroom.create({
      data: { ...data, code: data.code.toUpperCase(), organizationId: req.organizationId, locationId: data.locationId || null },
      include: { location: { select: { id: true, name: true } } },
    });
    await recordAudit({ organizationId: req.organizationId, actorId: req.user.id, action: 'STOCKROOM_CREATED', entityType: 'STOCKROOM', entityId: stockroom.id, summary: `Created stockroom ${stockroom.name} (${stockroom.code})`, ipAddress: req.ip });
    res.status(201).json({ stockroom });
  } catch (e) { next(e); }
};

export const listStockItems = async (req, res, next) => {
  try {
    const { stockroomId = '' } = req.query;
    const items = await prisma.stockItem.findMany({
      where: { organizationId: req.organizationId, ...(stockroomId ? { stockroomId } : {}) },
      orderBy: [{ stockroom: { name: 'asc' } }, { name: 'asc' }],
      include: {
        stockroom: { select: { id: true, name: true, code: true } },
        category: { select: { id: true, name: true } },
        enterpriseModel: { select: { id: true, name: true, modelNumber: true, manufacturer: true } },
      },
    });
    res.json({ items });
  } catch (e) { next(e); }
};

export const createStockItem = async (req, res, next) => {
  try {
    const data = stockItemSchema.parse(req.body);
    const orgId = req.organizationId;
    const item = await withTransaction(orgId, async (tx) => {
      const room = await tx.stockroom.findFirst({ where: { id: data.stockroomId, organizationId: orgId } });
      if (!room) throw err(404, 'Stockroom not found');
      const created = await tx.stockItem.create({
        data: {
          organizationId: orgId,
          stockroomId: data.stockroomId,
          name: data.name,
          sku: data.sku || null,
          categoryId: data.categoryId || null,
          modelId: data.modelId || null,
          quantityOnHand: data.quantityOnHand ?? 0,
          reorderPoint: data.reorderPoint ?? 0,
        },
        include: { stockroom: { select: { id: true, name: true } } },
      });
      if ((data.quantityOnHand ?? 0) > 0) {
        await tx.stockMovement.create({
          data: { organizationId: orgId, stockItemId: created.id, movementType: 'IN', quantity: data.quantityOnHand, notes: 'Initial stock', createdById: req.user.id },
        });
      }
      await recordAudit({ organizationId: orgId, actorId: req.user.id, action: 'STOCK_ITEM_CREATED', entityType: 'STOCK_ITEM', entityId: created.id, summary: `Created stock item ${created.name} in ${room.name}`, changes: { quantityOnHand: created.quantityOnHand }, ipAddress: req.ip }, tx);
      return created;
    });
    res.status(201).json({ item });
  } catch (e) { next(e); }
};

export const createStockMovement = async (req, res, next) => {
  try {
    const data = movementSchema.parse(req.body);
    const orgId = req.organizationId;
    const result = await withTransaction(orgId, async (tx) => {
      const item = await tx.stockItem.findFirst({ where: { id: data.stockItemId, organizationId: orgId } });
      if (!item) throw err(404, 'Stock item not found');
      let nextQty = item.quantityOnHand;
      if (data.movementType === 'IN') nextQty += data.quantity;
      if (data.movementType === 'OUT') nextQty -= data.quantity;
      if (data.movementType === 'ADJUST') nextQty = data.quantity;
      if (nextQty < 0) throw err(400, 'Stock movement would result in negative quantity');

      const updated = await tx.stockItem.update({ where: { id: item.id }, data: { quantityOnHand: nextQty } });
      const movement = await tx.stockMovement.create({
        data: { organizationId: orgId, stockItemId: item.id, movementType: data.movementType, quantity: data.quantity, notes: data.notes || null, createdById: req.user.id },
      });
      await recordAudit({ organizationId: orgId, actorId: req.user.id, action: 'STOCK_MOVEMENT_RECORDED', entityType: 'STOCK_ITEM', entityId: item.id, summary: `Stock ${data.movementType} ${data.quantity} for ${item.name} (qty ${nextQty})`, changes: { movementType: data.movementType, quantity: data.quantity, quantityOnHand: nextQty }, ipAddress: req.ip }, tx);
      return { item: updated, movement };
    });
    res.status(201).json(result);
  } catch (e) { next(e); }
};

export const listTransferOrders = async (req, res, next) => {
  try {
    const transfers = await prisma.transferOrder.findMany({
      where: { organizationId: req.organizationId },
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        asset: { select: { id: true, assetCode: true, name: true } },
        fromLocation: { select: { id: true, name: true } },
        toLocation: { select: { id: true, name: true } },
        requestedBy: { select: { id: true, name: true } },
        receivedBy: { select: { id: true, name: true } },
      },
    });
    res.json({ transfers });
  } catch (e) { next(e); }
};

export const createTransferOrder = async (req, res, next) => {
  try {
    const data = transferSchema.parse(req.body);
    const orgId = req.organizationId;
    const transfer = await withTransaction(orgId, async (tx) => {
      const asset = await tx.asset.findFirst({ where: { id: data.assetId, organizationId: orgId, archivedAt: null } });
      if (!asset) throw err(404, 'Asset not found');
      const toLocation = await tx.location.findFirst({ where: { id: data.toLocationId, organizationId: orgId } });
      if (!toLocation) throw err(404, 'Destination location not found');
      const created = await tx.transferOrder.create({
        data: {
          organizationId: orgId,
          assetId: asset.id,
          fromLocationId: asset.locationId || null,
          toLocationId: data.toLocationId,
          fromStockroomId: data.fromStockroomId || null,
          toStockroomId: data.toStockroomId || null,
          status: 'IN_TRANSIT',
          requestedById: req.user.id,
          notes: data.notes || null,
          shippedAt: new Date(),
        },
        include: { asset: { select: { id: true, assetCode: true, name: true } }, toLocation: { select: { id: true, name: true } } },
      });
      await recordAudit({ organizationId: orgId, actorId: req.user.id, action: 'TRANSFER_ORDER_CREATED', entityType: 'TRANSFER_ORDER', entityId: created.id, summary: `Transfer initiated for ${asset.assetCode} to ${toLocation.name}`, changes: { fromLocationId: created.fromLocationId, toLocationId: created.toLocationId }, ipAddress: req.ip }, tx);
      return created;
    });
    res.status(201).json({ transfer });
  } catch (e) { next(e); }
};

export const receiveTransferOrder = async (req, res, next) => {
  try {
    const orgId = req.organizationId;
    const transfer = await withTransaction(orgId, async (tx) => {
      const existing = await tx.transferOrder.findFirst({ where: { id: req.params.id, organizationId: orgId }, include: { asset: true, toLocation: true } });
      if (!existing) throw err(404, 'Transfer order not found');
      if (existing.status !== 'IN_TRANSIT' && existing.status !== 'DRAFT') throw err(400, 'Transfer is not receivable');
      const updated = await tx.transferOrder.update({ where: { id: existing.id }, data: { status: 'RECEIVED', receivedById: req.user.id, receivedAt: new Date() }, include: { asset: { select: { id: true, assetCode: true, name: true } }, toLocation: { select: { id: true, name: true } } } });
      await tx.asset.update({ where: { id: existing.assetId }, data: { locationId: existing.toLocationId } });
      await tx.custodyEvent.create({ data: { organizationId: orgId, assetId: existing.assetId, userId: existing.asset.assignedToId, performedById: req.user.id, eventType: 'TRANSFERRED', condition: existing.asset.condition, notes: `Transferred to ${existing.toLocation.name}` } });
      await recordAudit({ organizationId: orgId, actorId: req.user.id, action: 'TRANSFER_ORDER_RECEIVED', entityType: 'TRANSFER_ORDER', entityId: existing.id, summary: `Received transfer for ${existing.asset.assetCode} at ${existing.toLocation.name}`, ipAddress: req.ip }, tx);
      return updated;
    });
    res.json({ transfer });
  } catch (e) { next(e); }
};

export const listLoans = async (req, res, next) => {
  try {
    const loans = await prisma.assetLoan.findMany({
      where: { organizationId: req.organizationId },
      orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
      take: 200,
      include: {
        asset: { select: { id: true, assetCode: true, name: true } },
        borrower: { select: { id: true, name: true, email: true } },
        issuedBy: { select: { id: true, name: true } },
      },
    });
    res.json({ loans });
  } catch (e) { next(e); }
};

export const createLoan = async (req, res, next) => {
  try {
    const data = loanSchema.parse(req.body);
    const orgId = req.organizationId;
    const loan = await withTransaction(orgId, async (tx) => {
      const asset = await tx.asset.findFirst({ where: { id: data.assetId, organizationId: orgId, archivedAt: null } });
      if (!asset) throw err(404, 'Asset not found');
      if (!['AVAILABLE', 'RESERVED'].includes(asset.status)) throw err(400, `Cannot loan an asset with status ${asset.status}`);
      const borrower = await tx.user.findFirst({ where: { id: data.borrowerId, organizationId: orgId, status: 'ACTIVE' } });
      if (!borrower) throw err(404, 'Borrower not found');
      const created = await tx.assetLoan.create({
        data: { organizationId: orgId, assetId: asset.id, borrowerId: borrower.id, issuedById: req.user.id, dueDate: data.dueDate ? new Date(data.dueDate) : null, notes: data.notes || null },
        include: { asset: { select: { id: true, assetCode: true, name: true } }, borrower: { select: { id: true, name: true } } },
      });
      await tx.asset.update({ where: { id: asset.id }, data: { status: 'ASSIGNED', assignedToId: borrower.id } });
      await tx.custodyEvent.create({ data: { organizationId: orgId, assetId: asset.id, userId: borrower.id, performedById: req.user.id, eventType: 'ISSUED', condition: asset.condition, notes: data.notes || `Loaned to ${borrower.name}` } });
      await recordAudit({ organizationId: orgId, actorId: req.user.id, action: 'ASSET_LOAN_CREATED', entityType: 'ASSET_LOAN', entityId: created.id, summary: `Loaned ${asset.assetCode} to ${borrower.name}`, ipAddress: req.ip }, tx);
      return created;
    });
    res.status(201).json({ loan });
  } catch (e) { next(e); }
};

export const returnLoan = async (req, res, next) => {
  try {
    const orgId = req.organizationId;
    const loan = await withTransaction(orgId, async (tx) => {
      const existing = await tx.assetLoan.findFirst({ where: { id: req.params.id, organizationId: orgId }, include: { asset: true, borrower: true } });
      if (!existing) throw err(404, 'Loan not found');
      if (existing.status === 'RETURNED') throw err(400, 'Loan already returned');
      const updated = await tx.assetLoan.update({ where: { id: existing.id }, data: { status: 'RETURNED', returnedAt: new Date(), returnedById: req.user.id }, include: { asset: { select: { id: true, assetCode: true, name: true } }, borrower: { select: { id: true, name: true } } } });
      await tx.asset.update({ where: { id: existing.assetId }, data: { status: 'AVAILABLE', assignedToId: null } });
      await tx.custodyEvent.create({ data: { organizationId: orgId, assetId: existing.assetId, userId: existing.borrowerId, performedById: req.user.id, eventType: 'RETURNED', condition: existing.asset.condition, notes: `Loan returned by ${existing.borrower.name}` } });
      await recordAudit({ organizationId: orgId, actorId: req.user.id, action: 'ASSET_LOAN_RETURNED', entityType: 'ASSET_LOAN', entityId: existing.id, summary: `Loan returned for ${existing.asset.assetCode}`, ipAddress: req.ip }, tx);
      return updated;
    });
    res.json({ loan });
  } catch (e) { next(e); }
};
