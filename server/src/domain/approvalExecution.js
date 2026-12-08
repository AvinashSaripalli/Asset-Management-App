import { recordAudit } from '../utils/auditLogger.js';
import { assertStatus } from './assetLifecycle.js';
import { allocateNextAssetCode } from './assetCode.js';

function notFound(message) {
  const error = new Error(message);
  error.statusCode = 404;
  return error;
}

function badRequest(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

async function executeReturn(tx, request, actorId, inspection = {}) {
  const payload = request.payload || {};
  const asset = await tx.asset.findFirst({
    where: { id: payload.assetId || request.assetId, organizationId: request.organizationId, archivedAt: null },
    include: { assignedTo: { select: { id: true, name: true } } },
  });
  if (!asset) throw notFound('Asset not found');
  assertStatus(asset.status, 'ASSIGNED', 'return');

  const previousHolder = asset.assignedTo;
  const coreAssetPresent = inspection.coreAssetPresent !== false;
  const condition = inspection.condition || payload.condition || 'GOOD';
  const locationId = inspection.locationId || payload.locationId || null;
  const missingAccessories = Array.isArray(inspection.missingAccessories)
    ? inspection.missingAccessories.map((x) => String(x || '').trim()).filter(Boolean)
    : [];
  const shortageAmount = Number(inspection.damageOrShortageAmount || 0);
  const notes = inspection.notes || payload.notes || '';

  if (!coreAssetPresent) {
    const recoveryAmount = shortageAmount > 0 ? shortageAmount : Number(asset.currentValue || asset.purchasePrice || 0);
    const updatedAsset = await tx.asset.update({
      where: { id: asset.id },
      data: {
        status: 'LOST',
        assignedToId: null,
        disposalMethod: 'LOST',
        disposalNotes: notes || 'Reported missing during IT return inspection',
        disposedAt: new Date(),
      },
    });

    const claim = await tx.recoveryClaim.create({
      data: {
        organizationId: request.organizationId,
        assetId: asset.id,
        userId: previousHolder?.id || null,
        approvalRequestId: request.id,
        createdById: actorId,
        claimType: 'MISSING_CORE_ASSET',
        missingItems: ['Core Asset'],
        description: notes || `${asset.assetCode} (${asset.name}) not returned by ${previousHolder?.name || 'custodian'}`,
        estimatedAmount: recoveryAmount,
      },
    });

    const custodyEvent = await tx.custodyEvent.create({
      data: {
        organizationId: request.organizationId,
        assetId: asset.id,
        userId: previousHolder?.id || null,
        performedById: actorId,
        eventType: 'DISPOSED',
        condition: asset.condition,
        receiptNumber: `MISS-${asset.assetCode}-${Date.now().toString().slice(-6)}`,
        notes: `Reported missing during return check: ${notes || 'Core hardware not returned'}`,
      },
    });

    await recordAudit(
      {
        organizationId: request.organizationId,
        actorId,
        action: 'ASSET_REPORTED_MISSING',
        entityType: 'ASSET',
        entityId: asset.id,
        summary: `Reported ${asset.assetCode} MISSING during return from ${previousHolder?.name || 'employee'} (Claim: ${recoveryAmount})`,
        changes: { claimId: claim.id, estimatedAmount: recoveryAmount, approvalRequestId: request.id },
      },
      tx
    );

    return { asset: updatedAsset, custodyEvent, recoveryClaim: claim };
  }

  const hasClaim = missingAccessories.length > 0 || condition === 'DAMAGED' || shortageAmount > 0;
  const nextStatus = condition === 'DAMAGED' ? 'UNDER_REPAIR' : 'AVAILABLE';
  const receiptNumber = `RET-${asset.assetCode}-${Date.now().toString().slice(-6)}`;

  const updatedAsset = await tx.asset.update({
    where: { id: asset.id },
    data: {
      status: nextStatus,
      assignedToId: null,
      condition,
      ...(locationId ? { locationId } : {}),
    },
  });

  const custodyEvent = await tx.custodyEvent.create({
    data: {
      organizationId: request.organizationId,
      assetId: asset.id,
      userId: previousHolder?.id || null,
      performedById: actorId,
      eventType: 'RETURNED',
      condition,
      receiptNumber,
      notes:
        notes ||
        (hasClaim
          ? `Returned with exceptions (${missingAccessories.join(', ') || condition})`
          : `Clean return to IT pool by ${previousHolder?.name || 'custodian'}`),
    },
  });

  let claim = null;
  if (hasClaim) {
    const claimType = condition === 'DAMAGED' && missingAccessories.length === 0 ? 'DAMAGED_HARDWARE' : 'MISSING_ACCESSORY';
    const descParts = [];
    if (missingAccessories.length > 0) descParts.push(`Missing: ${missingAccessories.join(', ')}`);
    if (condition === 'DAMAGED') descParts.push('Physical damage found on check-in');
    if (notes) descParts.push(notes);

    claim = await tx.recoveryClaim.create({
      data: {
        organizationId: request.organizationId,
        assetId: asset.id,
        userId: previousHolder?.id || null,
        approvalRequestId: request.id,
        createdById: actorId,
        claimType,
        missingItems: missingAccessories,
        description: descParts.join(' · ') || 'Return inspection exception',
        estimatedAmount: shortageAmount,
      },
    });
  }

  await recordAudit(
    {
      organizationId: request.organizationId,
      actorId,
      action: hasClaim ? 'RETURN_INSPECTED_WITH_CLAIM' : 'ASSET_RETURNED',
      entityType: 'ASSET',
      entityId: asset.id,
      summary: hasClaim
        ? `IT checked in ${asset.assetCode} with recovery claim (${missingAccessories.join(', ') || condition})`
        : `Returned ${asset.assetCode} from ${previousHolder?.name || 'employee'} to stock`,
      changes: {
        fromStatus: 'ASSIGNED',
        toStatus: nextStatus,
        condition,
        claimId: claim?.id || null,
        approvalRequestId: request.id,
      },
    },
    tx
  );

  return { asset: updatedAsset, custodyEvent, recoveryClaim: claim };
}

async function executeRepair(tx, request, actorId) {
  const payload = request.payload || {};
  const ticket = await tx.repairTicket.findFirst({
    where: {
      id: payload.ticketId || request.subjectId,
      organizationId: request.organizationId,
      assetId: payload.assetId || request.assetId,
    },
    include: { asset: true },
  });
  if (!ticket) throw notFound('Repair ticket not found');
  if (ticket.status !== 'PENDING_APPROVAL') {
    throw badRequest('Repair ticket is not awaiting approval');
  }

  const updatedTicket = await tx.repairTicket.update({
    where: { id: ticket.id },
    data: { status: 'OPEN' },
  });

  await tx.custodyEvent.create({
    data: {
      organizationId: request.organizationId,
      assetId: ticket.assetId,
      userId: ticket.asset.assignedToId,
      performedById: actorId,
      eventType: 'REPAIR_OUT',
      condition: 'FAIR',
      receiptNumber: `REP-${ticket.asset.assetCode}-${Date.now().toString().slice(-6)}`,
      notes: `Sent for repair (${ticket.priority}): ${ticket.issueDescription}`,
    },
  });

  await recordAudit(
    {
      organizationId: request.organizationId,
      actorId,
      action: 'REPAIR_OPENED',
      entityType: 'ASSET',
      entityId: ticket.assetId,
      summary: `Approved ${ticket.priority} repair for ${ticket.asset.assetCode}: ${ticket.issueDescription}`,
      changes: { ticketId: ticket.id, estimatedCost: Number(ticket.estimatedCost), approvalRequestId: request.id },
    },
    tx
  );

  return { asset: ticket.asset, ticket: updatedTicket };
}

async function executeProcurement(tx, request, actorId, fulfillment = {}) {
  const payload = request.payload || {};
  const details = payload.details || payload;
  const org = await tx.organization.findUnique({ where: { id: request.organizationId } });
  if (!org) throw notFound('Organization not found');

  let categoryId = details.categoryId || payload.categoryId || null;
  if (!categoryId) {
    const firstCat = await tx.category.findFirst({
      where: { organizationId: request.organizationId },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
    if (!firstCat) throw badRequest('Create at least one asset category before receiving assets');
    categoryId = firstCat.id;
  }

  const serialNumbers = Array.isArray(fulfillment.serialNumbers)
    ? fulfillment.serialNumbers.map((s) => String(s || '').trim()).filter(Boolean)
    : [];
  const quantity = Math.max(1, Number(fulfillment.quantity || details.quantity || serialNumbers.length || 1));
  const unitCost = Number(
    fulfillment.actualUnitCost ?? details.estimatedUnitCost ?? (Number(request.amount || 0) / quantity || 0)
  );
  const itemName = details.itemName || details.assetLabel || request.summary;
  const purchaseDate = fulfillment.purchaseDate ? new Date(fulfillment.purchaseDate) : new Date();
  const warrantyEnd = fulfillment.warrantyEnd ? new Date(fulfillment.warrantyEnd) : null;
  const locationId = fulfillment.locationId || details.locationId || null;
  const vendor = fulfillment.vendor || details.vendor || null;
  const invoiceNumber = fulfillment.invoiceNumber || null;

  const createdAssets = [];
  for (let i = 0; i < quantity; i++) {
    const assetCode = await allocateNextAssetCode(tx, org);
    const serialNumber = serialNumbers[i] || null;

    if (serialNumber) {
      const dup = await tx.asset.findFirst({
        where: { organizationId: request.organizationId, serialNumber: { equals: serialNumber, mode: 'insensitive' } },
        select: { assetCode: true },
      });
      if (dup) throw badRequest(`Serial number "${serialNumber}" is already registered to ${dup.assetCode}`);
    }

    const asset = await tx.asset.create({
      data: {
        organizationId: request.organizationId,
        assetCode,
        tagNumber: assetCode,
        serialNumber,
        name: itemName,
        brand: details.brand || null,
        model: details.model || null,
        categoryId,
        locationId,
        condition: 'NEW',
        status: 'AVAILABLE',
        purchaseDate,
        purchasePrice: unitCost,
        currentValue: unitCost,
        currency: org.currency || 'INR',
        warrantyEnd,
        vendor,
        invoiceNumber,
        notes: fulfillment.notes || details.justification || null,
      },
    });
    createdAssets.push(asset);
  }

  await recordAudit(
    {
      organizationId: request.organizationId,
      actorId,
      action: 'PROCUREMENT_RECEIVED',
      entityType: 'APPROVAL_REQUEST',
      entityId: request.id,
      summary: `Finance received ${createdAssets.length} × ${itemName} (${createdAssets.map((a) => a.assetCode).join(', ')})`,
      changes: {
        approvalRequestId: request.id,
        poNumber: fulfillment.poNumber || null,
        invoiceNumber,
        assetCodes: createdAssets.map((a) => a.assetCode),
      },
    },
    tx
  );

  return { assets: createdAssets };
}

async function executeDisposal(tx, request, actorId, fulfillment = {}) {
  const payload = request.payload || {};
  const asset = await tx.asset.findFirst({
    where: { id: payload.assetId || request.assetId, organizationId: request.organizationId, archivedAt: null },
  });
  if (!asset) throw notFound('Asset not found');

  const method = fulfillment.method || payload.method || 'SCRAP';
  const nextStatus = method === 'LOST' ? 'LOST' : 'DISPOSED';
  assertStatus(asset.status, ['AVAILABLE', 'ASSIGNED', 'RETURNED', 'UNDER_REPAIR', 'DISPOSED', 'LOST'], 'dispose of');

  const salvageValue = fulfillment.salvageValue ?? payload.salvageValue ?? 0;
  const notes = [fulfillment.notes || payload.notes, fulfillment.vendor ? `Vendor: ${fulfillment.vendor}` : null, fulfillment.certificateRef ? `Cert: ${fulfillment.certificateRef}` : null]
    .filter(Boolean)
    .join(' · ');

  const updated = await tx.asset.update({
    where: { id: asset.id },
    data: {
      status: nextStatus,
      assignedToId: null,
      disposalMethod: method,
      salvageValue,
      disposalNotes: notes || null,
      disposedAt: new Date(),
    },
  });

  await tx.custodyEvent.create({
    data: {
      organizationId: request.organizationId,
      assetId: asset.id,
      userId: asset.assignedToId,
      performedById: actorId,
      eventType: 'DISPOSED',
      condition: asset.condition,
      receiptNumber: `DSP-${asset.assetCode}-${Date.now().toString().slice(-6)}`,
      notes: `${method}: ${notes || 'Disposed via approved request'}`,
    },
  });

  await recordAudit(
    {
      organizationId: request.organizationId,
      actorId,
      action: 'ASSET_DISPOSED',
      entityType: 'ASSET',
      entityId: asset.id,
      summary: `IT processed ${nextStatus} for ${asset.assetCode} (${method})`,
      changes: { method, salvageValue, certificateRef: fulfillment.certificateRef || null, approvalRequestId: request.id },
    },
    tx
  );

  return { asset: updated };
}

export async function executeApprovedSubject(tx, request, actorId, fulfillment = {}) {
  switch (request.subjectType) {
    case 'RETURN':
      return executeReturn(tx, request, actorId, fulfillment);
    case 'REPAIR':
      return executeRepair(tx, request, actorId);
    case 'PROCUREMENT':
      return executeProcurement(tx, request, actorId, fulfillment);
    case 'DISPOSAL':
      return executeDisposal(tx, request, actorId, fulfillment);
    default:
      throw badRequest(`Execution for ${request.subjectType} approvals is not enabled yet`);
  }
}

async function revertReturn() {
  // A pending return never mutated the asset, so rejection needs no compensation.
  return null;
}

async function revertRepair(tx, request, actorId) {
  const payload = request.payload || {};
  const ticket = await tx.repairTicket.findFirst({
    where: {
      id: payload.ticketId || request.subjectId,
      organizationId: request.organizationId,
      assetId: payload.assetId || request.assetId,
    },
    include: { asset: true },
  });
  if (!ticket) return null;

  await tx.repairTicket.update({
    where: { id: ticket.id },
    data: { status: 'REJECTED', resolutionNotes: 'Repair request rejected during approval' },
  });

  const revertedStatus = ticket.asset.assignedToId ? 'ASSIGNED' : 'AVAILABLE';
  await tx.asset.update({
    where: { id: ticket.assetId },
    data: { status: revertedStatus },
  });

  await recordAudit(
    {
      organizationId: request.organizationId,
      actorId,
      action: 'REPAIR_REJECTED',
      entityType: 'ASSET',
      entityId: ticket.assetId,
      summary: `Repair request for ${ticket.asset.assetCode} was rejected`,
      changes: { ticketId: ticket.id, fromStatus: 'UNDER_REPAIR', toStatus: revertedStatus },
    },
    tx
  );

  return ticket;
}

export async function revertRejectedSubject(tx, request, actorId) {
  switch (request.subjectType) {
    case 'RETURN':
      return revertReturn(tx, request, actorId);
    case 'REPAIR':
      return revertRepair(tx, request, actorId);
    default:
      return null;
  }
}