import crypto from 'node:crypto';
import { withTransaction } from '../config/tenant.js';
import { createApprovalRequest } from './approvalService.js';
import { assertNotAssignedToActor } from '../domain/segregation.js';
import { assertStatus, assertTransition } from '../domain/assetLifecycle.js';
import { recordAudit } from '../utils/auditLogger.js';

function badRequest(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

function notFound(message) {
  const err = new Error(message);
  err.statusCode = 404;
  return err;
}

export async function submitRequest({ organizationId, user, assetId, action, amount, details = {}, ipAddress = null }) {
  return withTransaction(organizationId, async (tx) => {
    if (action === 'procure') {
      const itemName = String(details.itemName || details.assetLabel || '').trim();
      if (!itemName) {
        throw badRequest('Item name is required for a procurement request');
      }
      const quantity = Math.max(1, Number(details.quantity) || 1);
      const estimatedTotal = Number(amount) || Number(details.estimatedUnitCost || 0) * quantity;

      const request = await createApprovalRequest(tx, {
        organizationId,
        subjectType: 'PROCUREMENT',
        subjectId: crypto.randomUUID(),
        assetId: null,
        requestedById: user.id,
        amount: estimatedTotal,
        currency: 'INR',
        summary: `Procure ${quantity} × ${itemName}`,
        payload: {
          itemName,
          categoryId: details.categoryId || null,
          category: details.category || null,
          locationId: details.locationId || null,
          quantity,
          estimatedUnitCost: quantity > 0 ? Math.round(estimatedTotal / quantity) : estimatedTotal,
          vendor: details.vendor || null,
          justification: details.justification || null,
          notes: details.notes || null,
          details,
        },
        context: {
          categoryId: details.categoryId || undefined,
          department: user.department || undefined,
        },
      });

      return { request };
    }

    if (!assetId) {
      throw badRequest('Select an asset for this request');
    }

    const asset = await tx.asset.findFirst({
      where: { id: assetId, organizationId, archivedAt: null },
      include: { assignedTo: { select: { id: true, name: true } } },
    });
    if (!asset) throw notFound('Asset not found');

    if (action === 'return') {
      assertStatus(asset.status, 'ASSIGNED', 'return');
      const request = await createApprovalRequest(tx, {
        organizationId,
        subjectType: 'RETURN',
        subjectId: asset.id,
        assetId: asset.id,
        requestedById: user.id,
        requestedForId: asset.assignedToId,
        amount: 0,
        currency: asset.currency,
        summary: `Return ${asset.assetCode} from ${asset.assignedTo?.name || 'custodian'}`,
        payload: {
          assetId: asset.id,
          assetCode: asset.assetCode,
          condition: details.condition || 'GOOD',
          returnReason: details.returnReason || null,
          notes: details.notes || null,
        },
        context: { categoryId: asset.categoryId },
      });
      return { request };
    }

    if (action === 'repair') {
      const fault = String(details.faultDescription || '').trim();
      if (fault.length < 3) throw badRequest('Describe the fault or repair needed');
      assertTransition(asset.status, 'UNDER_REPAIR', 'open a repair for');

      const priority = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(details.severity)
        ? details.severity
        : 'MEDIUM';
      const estimatedCost = Number(amount) || 0;

      const ticket = await tx.repairTicket.create({
        data: {
          organizationId,
          assetId: asset.id,
          reportedById: user.id,
          vendor: details.vendor || null,
          issueDescription: fault,
          priority,
          estimatedCost,
          status: 'PENDING_APPROVAL',
        },
      });

      await tx.asset.update({
        where: { id: asset.id },
        data: { status: 'UNDER_REPAIR' },
      });

      const request = await createApprovalRequest(tx, {
        organizationId,
        subjectType: 'REPAIR',
        subjectId: ticket.id,
        assetId: asset.id,
        requestedById: user.id,
        requestedForId: asset.assignedToId,
        amount: estimatedCost,
        currency: asset.currency,
        summary: `Repair ${asset.assetCode}: ${fault}`,
        payload: {
          assetId: asset.id,
          ticketId: ticket.id,
          vendor: details.vendor || null,
          issueDescription: fault,
          priority,
          estimatedCost,
        },
        context: { priority, categoryId: asset.categoryId, department: user.department },
      });

      await recordAudit(
        {
          organizationId,
          actorId: user.id,
          action: 'REPAIR_REQUESTED',
          entityType: 'ASSET',
          entityId: asset.id,
          summary: `Requested ${priority} repair approval for ${asset.assetCode}`,
          changes: { ticketId: ticket.id, estimatedCost, approvalRequestId: request.id },
          ipAddress,
        },
        tx
      );

      return { request };
    }

    if (action === 'dispose') {
      assertNotAssignedToActor(asset, user.id, 'dispose of');
      const reason = String(details.disposalReason || details.notes || '').trim();
      if (!reason) throw badRequest('Disposal reason is required');

      const methodMap = { RECYCLE: 'E_WASTE', SCRAP: 'SCRAP', RESALE: 'SOLD', DONATE: 'DONATED' };
      const method = methodMap[details.disposalMethod] || details.disposalMethod || 'E_WASTE';
      const nextStatus = method === 'LOST' ? 'LOST' : 'DISPOSED';
      assertTransition(asset.status, nextStatus, 'dispose of');

      const request = await createApprovalRequest(tx, {
        organizationId,
        subjectType: 'DISPOSAL',
        subjectId: asset.id,
        assetId: asset.id,
        requestedById: user.id,
        amount: Number(amount) || 0,
        currency: asset.currency,
        summary: `Dispose ${asset.assetCode} (${method}): ${reason}`,
        payload: {
          assetId: asset.id,
          assetCode: asset.assetCode,
          method,
          salvageValue: Number(amount) || 0,
          notes: reason,
          dataSanitised: Boolean(details.dataSanitised),
        },
        context: { categoryId: asset.categoryId, department: user.department },
      });

      return { request };
    }

    throw badRequest(`Unsupported action: ${action}`);
  });
}
