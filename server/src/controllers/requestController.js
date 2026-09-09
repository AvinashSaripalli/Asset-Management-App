import prisma from '../config/db.js';
import { logActivity } from '../utils/auditLogger.js';
import { createNotification, notifyRole } from '../services/notificationService.js';
import { normalizeCategory } from '../utils/assetMeta.js';
import { generateAssetCode, generateAssetTag } from '../utils/assetIdGenerator.js';

const STATUS_LABELS = {
  pending_hr: 'Pending HR Verification',
  hr_verified: 'HR Verified',
  hr_rejected: 'Rejected by HR',
  it_checking: 'IT Inventory Check',
  reserve_manager_pending: 'Pending Manager Approval (Reservation)',
  procurement_manager_pending: 'Pending Manager Approval',
  manager_rejected: 'Rejected by Manager',
  accounts_pending: 'Accounts — PO & Procurement Checklist',
  payment_approval_pending: 'Pending Payment Approval',
  payment_approved: 'Payment Approved',
  procurement_delivered: 'Asset Received from Vendor',
  it_delivery_check: 'IT — Delivery Verification & Asset Registration',
  asset_registration: 'Asset Registration',
  pending_assignment: 'Pending IT Assignment',
  final_manager_pending: 'Pending Final Manager Approval',
  return_to_it: 'Returned to IT for Reassignment',
  employee_pending: 'Awaiting Employee Acceptance',
  accepted: 'Completed — Accepted',
  rejected: 'Completed — Rejected',
  converted_to_procurement: 'Converted to Procurement Request',
  closed: 'Completed — Closed',
};

const TRANSITIONS = {
  pending_hr: ['it_checking', 'hr_rejected'],
  it_checking: ['reserve_manager_pending', 'converted_to_procurement'],
  reserve_manager_pending: ['pending_assignment', 'manager_rejected', 'final_manager_pending'],
  pending_assignment: ['final_manager_pending', 'employee_pending', 'accepted'],
  final_manager_pending: ['employee_pending', 'return_to_it', 'manager_rejected'],
  return_to_it: ['pending_assignment'],
  employee_pending: ['accepted', 'rejected'],
  converted_to_procurement: [],
  procurement_manager_pending: ['accounts_pending', 'manager_rejected'],
  accounts_pending: ['payment_approval_pending', 'it_delivery_check'],
  payment_approval_pending: ['payment_approved', 'manager_rejected'],
  payment_approved: ['procurement_delivered'],
  procurement_delivered: ['it_delivery_check'],
  it_delivery_check: ['asset_registration', 'closed'],
  asset_registration: ['pending_assignment', 'accepted', 'closed'],
  accepted: [],
  rejected: [],
  closed: [],
  manager_rejected: [],
  hr_rejected: [],
};

// Statuses each role can act on (matters for the approvals queue)
const ROLE_STATUSES = {
  HR: ['pending_hr'],
  IT: ['it_checking', 'pending_assignment', 'return_to_it', 'it_delivery_check', 'asset_registration', 'procurement_delivered'],
  MANAGER: ['reserve_manager_pending', 'procurement_manager_pending', 'final_manager_pending', 'payment_approval_pending'],
  ACCOUNTS: ['accounts_pending', 'payment_approved'],
};

const isRole = (user, role) => {
  if (!user) return false;
  if (user.role === 'ADMIN') return true;
  return user.role === role;
};

const isHr = (u) => isRole(u, 'HR');
const isIt = (u) => isRole(u, 'IT');
const isManager = (u) => isRole(u, 'MANAGER');
const isAccounts = (u) => isRole(u, 'ACCOUNTS');

const getStatusLabel = (s) => STATUS_LABELS[s] || s;

async function addHistory(tx, requestId, userId, eventType, description, fromStatus = null, toStatus = null) {
  return tx.requestHistory.create({
    data: { requestId, userId, eventType, description, fromStatus, toStatus },
  });
}

// ----- Create request -----
export const createRequest = async (req, res, next) => {
  try {
    const b = req.body;
    if (!b.company) return res.status(400).json({ message: 'Company is required' });
    if (!b.categoryId && !b.categoryName) {
      return res.status(400).json({ message: 'Asset category is required' });
    }

    let categoryId = b.categoryId || null;
    let categoryName = b.categoryName || null;
    if (categoryId) {
      const cat = await prisma.category.findUnique({ where: { id: categoryId } });
      if (cat) categoryName = normalizeCategory(cat.name);
    }

    const requesterId = req.user.id;
    const assignedEmployeeId = b.assignedEmployeeId || null;
    const requestType = b.requestType === 'new_asset_procurement' ? 'new_asset_procurement' : 'new_asset_assignment';

    const data = {
      requestType,
      status: requestType === 'new_asset_procurement' ? 'procurement_manager_pending' : 'pending_hr',
      stockAction: requestType === 'new_asset_procurement' ? 'procurement' : null,
      company: b.company,
      categoryId,
      categoryName,
      quantity: b.quantity || 1,
      estimatedCost: b.estimatedCost !== '' && b.estimatedCost != null ? Number(b.estimatedCost) : null,
      requesterId,
      requesterComment: b.requesterComment || null,
      assignedEmployeeId,
      procurementSpecs: b.procurementSpecs || undefined,
      requestTypeLabel: requestType === 'new_asset_procurement' ? 'New Asset Procurement' : 'New Asset Assignment',
    };

    const request = await prisma.$transaction(async (tx) => {
      const created = await tx.assetRequest.create({ data });
      const desc =
        requestType === 'new_asset_procurement'
          ? 'Procurement request submitted — sent for manager approval'
          : assignedEmployeeId
          ? 'Asset request submitted — assigned to employee, pending HR verification'
          : 'Asset request submitted — pending HR verification';
      await addHistory(tx, created.id, requesterId, 'request_created', desc, null, created.status);
      return created;
    });

    await logActivity({
      userId: requesterId,
      action: 'CREATE',
      entityType: 'ASSET_REQUEST',
      entityId: request.id,
      details: { requestType, company: b.company, categoryName },
    });

    if (requestType === 'new_asset_assignment') {
      await notifyRole('HR', {
        type: 'APPROVAL_REQUIRED',
        title: 'New asset request to verify',
        message: `${b.company} request for ${categoryName || 'an asset'} needs HR verification.`,
        entityType: 'AssetRequest',
        entityId: request.id,
      });
    } else {
      await notifyRole('MANAGER', {
        type: 'APPROVAL_REQUIRED',
        title: 'New procurement request to approve',
        message: `A procurement request for ${categoryName || 'an asset'} requires manager approval.`,
        entityType: 'AssetRequest',
        entityId: request.id,
      });
    }

    res.status(201).json({ data: request, message: 'Request submitted successfully' });
  } catch (error) {
    next(error);
  }
};

// ----- List my requests (requester or assigned employee) -----
export const getMyRequests = async (req, res, next) => {
  try {
    const where = {
      OR: [{ requesterId: req.user.id }, { assignedEmployeeId: req.user.id }],
    };
    if (req.query.status) where.status = req.query.status;

    const requests = await prisma.assetRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        requester: { select: { id: true, name: true, email: true } },
        assignedEmployee: { select: { id: true, name: true, email: true } },
        reservedAsset: { select: { id: true, name: true, assetCode: true, tagNumber: true } },
        itApprover: { select: { id: true, name: true } },
        manager: { select: { id: true, name: true } },
        hrApprover: { select: { id: true, name: true } },
        history: { orderBy: { createdAt: 'desc' }, include: { user: { select: { id: true, name: true } } } },
      },
    });

    res.status(200).json({ data: requests });
  } catch (error) {
    next(error);
  }
};

// ----- Approvals queue (role-aware) -----
export const getApprovalQueue = async (req, res, next) => {
  try {
    const statuses = ROLE_STATUSES[req.user.role];
    if (!statuses) {
      return res.status(200).json({ data: [] });
    }

    const requests = await prisma.assetRequest.findMany({
      where: { status: { in: statuses } },
      orderBy: { createdAt: 'asc' },
      include: {
        requester: { select: { id: true, name: true } },
        assignedEmployee: { select: { id: true, name: true, email: true } },
        reservedAsset: { select: { id: true, name: true, assetCode: true, tagNumber: true, status: true } },
        itApprover: { select: { id: true, name: true } },
        manager: { select: { id: true, name: true } },
        hrApprover: { select: { id: true, name: true } },
        history: { orderBy: { createdAt: 'desc' }, include: { user: { select: { id: true, name: true } } } },
      },
    });

    res.status(200).json({ data: requests });
  } catch (error) {
    next(error);
  }
};

// ----- Single request detail -----
export const getRequestById = async (req, res, next) => {
  try {
    const request = await prisma.assetRequest.findUnique({
      where: { id: req.params.id },
      include: {
        requester: { select: { id: true, name: true, email: true } },
        assignedEmployee: { select: { id: true, name: true, email: true } },
        reservedAsset: { select: { id: true, name: true, assetCode: true, tagNumber: true, status: true } },
        hrApprover: { select: { id: true, name: true } },
        itApprover: { select: { id: true, name: true } },
        manager: { select: { id: true, name: true } },
        history: { orderBy: { createdAt: 'desc' }, include: { user: { select: { id: true, name: true } } } },
      },
    });
    if (!request) return res.status(404).json({ message: 'Request not found' });
    res.status(200).json({ data: request });
  } catch (error) {
    next(error);
  }
};

// ----- Process an action -----
export const processAction = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { action, comment } = req.body;
    const actor = req.user;

    const request = await prisma.assetRequest.findUnique({ where: { id } });
    if (!request) return res.status(404).json({ message: 'Request not found' });

    const result = await executeAction(request, action, actor, comment, req.body);
    if (!result.success) {
      return res.status(400).json({ message: result.error });
    }

    const updated = await prisma.assetRequest.findUnique({
      where: { id },
      include: {
        requester: { select: { id: true, name: true, email: true } },
        assignedEmployee: { select: { id: true, name: true, email: true } },
        reservedAsset: { select: { id: true, name: true, assetCode: true, tagNumber: true, status: true } },
        hrApprover: { select: { id: true, name: true } },
        itApprover: { select: { id: true, name: true } },
        manager: { select: { id: true, name: true } },
        history: { orderBy: { createdAt: 'desc' }, include: { user: { select: { id: true, name: true } } } },
      },
    });

    await logActivity({
      userId: actor.id,
      action: 'UPDATE',
      entityType: 'ASSET_REQUEST',
      entityId: id,
      details: { action, toStatus: updated.status, comment },
    });

    res.status(200).json({ data: updated, message: result.message || 'Action processed', new_request_id: result.new_request_id });
  } catch (error) {
    next(error);
  }
};

async function executeAction(request, action, actor, comment, body) {
  const status = request.status;
  const valid = (next) => (TRANSITIONS[status] || []).includes(next);

  // Guard access: check role for the action
  if (action.startsWith('hr_')) {
    if (!isHr(actor)) return { success: false, error: 'Only HR can perform this action' };
  }
  if (action.startsWith('it_')) {
    if (!isIt(actor)) return { success: false, error: 'Only IT can perform this action' };
  }
  if (action.startsWith('manager_')) {
    if (!isManager(actor)) return { success: false, error: 'Only a Manager can perform this action' };
  }
  if (action.startsWith('accounts_')) {
    if (!isAccounts(actor)) return { success: false, error: 'Only Accounts can perform this action' };
  }
  if (['employee_accept', 'employee_decline'].includes(action)) {
    if (request.assignedEmployeeId && request.assignedEmployeeId !== actor.id) {
      return { success: false, error: 'Only the assigned employee can accept or decline this asset' };
    }
  }

  const transition = async (to, extra = {}) => {
    return prisma.$transaction(async (tx) => {
      const update = { status: to, ...extra };
      const updated = await tx.assetRequest.update({ where: { id: request.id }, data: update });
      const descMap = {
        hr_verified: 'Request verified by HR — forwarded to IT',
        hr_rejected: 'Request rejected by HR',
        it_checking: 'Request forwarded to IT for inventory check',
        reserve_manager_pending: 'Asset reserved — sent to manager for approval',
        procurement_manager_pending: 'Request sent to manager for approval',
        accounts_pending: 'Request sent to accounts for processing',
        it_delivery_check: 'Request sent to IT for delivery verification',
        asset_registration: 'Asset registration pending',
        pending_assignment: 'Asset ready for assignment',
        final_manager_pending: 'Pending final manager approval before employee acceptance',
        employee_pending: 'Awaiting employee acceptance',
        return_to_it: 'Sent back to IT for reassignment',
        accepted: 'Request completed — accepted',
        rejected: 'Request completed — rejected by employee',
        closed: 'Request closed',
        manager_rejected: 'Request rejected by manager',
      };
      const desc = `${descMap[to] || getStatusLabel(to)}${comment && to !== 'accepted' ? ` — ${comment}` : ''}`;
      await addHistory(tx, request.id, actor.id, `request_${to}`, desc, status, to);
      return updated;
    });
  };

  switch (action) {
    // ---- HR verification ----
    case 'hr_verify': {
      if (status !== 'pending_hr') return { success: false, error: 'Cannot verify at current status' };
      const updated = await transition('it_checking', {
        hrApproverId: actor.id,
        hrStatus: 'approved',
        hrComment: comment || null,
        hrDate: new Date(),
      });
      await notifyRole('IT', {
        type: 'APPROVAL_REQUIRED',
        title: 'New asset request needs IT check',
        message: `${request.company} request for ${request.categoryName} is awaiting IT inventory check.`,
        entityType: 'AssetRequest',
        entityId: request.id,
      });
      return { success: true, result: updated, message: 'Request verified — forwarded to IT' };
    }
    case 'hr_reject': {
      if (status !== 'pending_hr') return { success: false, error: 'Cannot reject at current status' };
      await createNotification({
        userId: request.requesterId,
        type: 'REQUEST_REJECTED',
        title: 'Your asset request was rejected',
        message: `Your request for ${request.categoryName || 'an asset'} was rejected by HR${comment ? `: ${comment}` : ''}.`,
        entityType: 'AssetRequest',
        entityId: request.id,
      });
      return {
        success: true,
        result: await transition('hr_rejected', {
          hrApproverId: actor.id,
          hrStatus: 'rejected',
          hrComment: comment || null,
          hrDate: new Date(),
        }),
        message: 'Request rejected by HR',
      };
    }

    // ---- IT inventory check ----
    case 'it_available': {
      if (status !== 'it_checking') return { success: false, error: 'Cannot reserve at current status' };
      const assetId = body.assetId;
      if (!assetId) return { success: false, error: 'Please select an asset to reserve' };
      const asset = await prisma.asset.findUnique({ where: { id: assetId } });
      if (!asset) return { success: false, error: 'Asset not found' };
      if (asset.status !== 'AVAILABLE') return { success: false, error: 'Selected asset is not available' };

      await prisma.$transaction(async (tx) => {
        await tx.asset.update({ where: { id: assetId }, data: { status: 'RESERVED' } });
        await tx.assetRequest.update({ where: { id: request.id }, data: { assetId } });
        await addHistory(tx, request.id, actor.id, 'asset_reserved', `Asset ${asset.name} reserved for request`, status, 'reserve_manager_pending');
      });

      const updated = await transition('reserve_manager_pending', {
        assetId,
        itApproverId: actor.id,
        itStatus: 'approved',
        itComment: comment || null,
        itDate: new Date(),
        stockAction: 'reservation',
      });
      await notifyRole('MANAGER', {
        type: 'APPROVAL_REQUIRED',
        title: 'Asset reserved — manager approval needed',
        message: `Asset ${asset.name} reserved for ${request.categoryName || 'a request'} and is awaiting your approval.`,
        entityType: 'AssetRequest',
        entityId: request.id,
      });
      return { success: true, result: updated, message: 'Asset reserved and sent to manager' };
    }

    case 'it_not_available': {
      if (status !== 'it_checking') return { success: false, error: 'Cannot convert at current status' };
      // Create procurement specs from body, link source request id
      const specs = { ...(body.procurementSpecs || {}), source_request_id: request.id, company: request.company, category: request.categoryName };

      const newRequest = await prisma.$transaction(async (tx) => {
        await tx.assetRequest.update({
          where: { id: request.id },
          data: { status: 'converted_to_procurement', procurementSpecs: specs },
        });
        await addHistory(tx, request.id, actor.id, 'request_converted_to_procurement', 'Assignment request closed — no stock available. Converted to procurement request.', status, 'converted_to_procurement');

        const created = await tx.assetRequest.create({
          data: {
            requestType: 'new_asset_procurement',
            status: 'procurement_manager_pending',
            stockAction: 'procurement',
            company: request.company,
            categoryId: request.categoryId,
            categoryName: request.categoryName,
            quantity: request.quantity || 1,
            estimatedCost: body.estimatedCost != null && body.estimatedCost !== '' ? Number(body.estimatedCost) : request.estimatedCost,
            requesterId: request.requesterId,
            requesterComment: request.requesterComment || `Converted from assignment request ${request.id}`,
            assignedEmployeeId: request.assignedEmployeeId,
            procurementSpecs: specs,
            sourceRequestId: request.id,
            requestTypeLabel: 'New Asset Procurement',
            itApproverId: actor.id,
            itStatus: 'approved',
            itComment: comment || null,
            itDate: new Date(),
          },
        });
        await addHistory(tx, created.id, actor.id, 'request_created_from_conversion', `Procurement request auto-created from assignment request ${request.id}`, null, 'procurement_manager_pending');
        return created;
      });

      await notifyRole('MANAGER', {
        type: 'APPROVAL_REQUIRED',
        title: 'Procurement request needs manager approval',
        message: `No stock available — a new procurement request for ${request.categoryName || 'an asset'} requires your approval.`,
        entityType: 'AssetRequest',
        entityId: newRequest.id,
      });
      await createNotification({
        userId: request.requesterId,
        type: 'PROCUREMENT_CONVERTED',
        title: 'Request converted to procurement',
        message: `No stock was available for your ${request.categoryName || ''} request — it has been converted to a procurement request.`,
        entityType: 'AssetRequest',
        entityId: newRequest.id,
      });

      return { success: true, new_request_id: newRequest.id, message: 'Assignment closed. New procurement request created for manager approval.' };
    }

    // ---- Manager ----
    case 'manager_approve': {
      if (!['reserve_manager_pending', 'procurement_manager_pending'].includes(status)) {
        return { success: false, error: 'Cannot approve at current status' };
      }
      let nextStatus;
      if (status === 'reserve_manager_pending') {
        nextStatus = request.assignedEmployeeId ? 'final_manager_pending' : 'accepted';
      } else {
        nextStatus = 'accounts_pending';
      }
      const updated = await transition(nextStatus, {
        managerId: actor.id,
        managerStatus: 'approved',
        managerComment: comment || null,
        managerDate: new Date(),
      });
      if (nextStatus === 'final_manager_pending') {
        await notifyRole('MANAGER', {
          type: 'APPROVAL_REQUIRED',
          title: 'Final manager approval required',
          message: `An asset for ${request.assignedEmployee?.name || request.categoryName} needs final manager sign-off.`,
          entityType: 'AssetRequest',
          entityId: request.id,
        });
      } else if (nextStatus === 'accounts_pending') {
        await notifyRole('ACCOUNTS', {
          type: 'APPROVAL_REQUIRED',
          title: 'Procurement PO checklist required',
          message: `Procurement for ${request.categoryName || 'an asset'} is ready for the Accounts checklist.`,
          entityType: 'AssetRequest',
          entityId: request.id,
        });
      }
      return { success: true, result: updated, message: 'Approved' };
    }

    case 'manager_final_approve': {
      if (status !== 'final_manager_pending') return { success: false, error: 'Cannot final approve at current status' };
      const updated = await transition('employee_pending', {
        finalManagerId: actor.id,
        finalManagerStatus: 'approved',
        finalManagerComment: comment || null,
        finalManagerDate: new Date(),
      });
      if (request.assignedEmployeeId) {
        await createNotification({
          userId: request.assignedEmployeeId,
          type: 'ASSIGNMENT_READY',
          title: 'An asset has been assigned to you',
          message: `A ${request.categoryName || 'device'} has been approved for you — please accept or decline it.`,
          entityType: 'AssetRequest',
          entityId: request.id,
        });
      } else {
        await createNotification({
          userId: request.requesterId,
          type: 'ASSIGNMENT_READY',
          title: 'Your asset request was approved',
          message: `Your request for ${request.categoryName || 'a device'} has been approved and is ready.`,
          entityType: 'AssetRequest',
          entityId: request.id,
        });
      }
      return { success: true, result: updated, message: 'Approved — awaiting employee acceptance' };
    }

    case 'manager_reject': {
      if (!['reserve_manager_pending', 'procurement_manager_pending', 'final_manager_pending', 'payment_approval_pending'].includes(status)) {
        return { success: false, error: 'Cannot reject at current status' };
      }
      const updated = await transition('manager_rejected', {
        managerId: actor.id,
        managerStatus: 'rejected',
        managerComment: comment || null,
        managerDate: new Date(),
      });
      await createNotification({
        userId: request.requesterId,
        type: 'REQUEST_REJECTED',
        title: 'Your asset request was rejected',
        message: `Your request for ${request.categoryName || 'a device'} was rejected by the manager${comment ? `: ${comment}` : ''}.`,
        entityType: 'AssetRequest',
        entityId: request.id,
      });
      return { success: true, result: updated, message: 'Request rejected by manager' };
    }

    case 'manager_return_to_it': {
      if (status !== 'final_manager_pending') return { success: false, error: 'Cannot send back at current status' };
      const updated = await transition('return_to_it', {
        finalManagerId: actor.id,
        finalManagerStatus: 'rejected',
        finalManagerComment: comment || null,
        finalManagerDate: new Date(),
      });
      return { success: true, result: updated, message: 'Sent back to IT for reassignment' };
    }

    // ---- IT assignment ----
    case 'it_assign': {
      if (!['pending_assignment', 'return_to_it'].includes(status)) return { success: false, error: 'Cannot assign at current status' };
      const assetId = body.assetId || request.assetId;
      if (!assetId) return { success: false, error: 'Please select an asset to assign' };
      const asset = await prisma.asset.findUnique({ where: { id: assetId } });
      if (!asset) return { success: false, error: 'Asset not found' };

      const targetEmployeeId = request.assignedEmployeeId || request.requesterId;
      const targetEmployee = await prisma.user.findUnique({ where: { id: targetEmployeeId }, select: { name: true } });

      await prisma.$transaction(async (tx) => {
        const existingCurrent = await tx.assetAssignment.findFirst({
          where: { assetId, isCurrent: true },
        });
        if (existingCurrent) {
          await tx.assetAssignment.update({
            where: { id: existingCurrent.id },
            data: { isCurrent: false, returnedDate: new Date() },
          });
        }
        await tx.assetAssignment.create({
          data: {
            assetId,
            assigneeId: targetEmployeeId,
            assigneeName: targetEmployee?.name || null,
            assignedById: actor.id,
            assignedDate: new Date(),
            isCurrent: true,
          },
        });
        await tx.asset.update({ where: { id: assetId }, data: { assignedTo: targetEmployee?.name || null, status: 'ASSIGNED' } });
        await tx.assetRequest.update({ where: { id: request.id }, data: { assetId } });
        await addHistory(tx, request.id, actor.id, 'asset_assigned', `Asset ${asset.name} assigned to employee`, status, 'employee_pending');
      });

      const nextStatus = request.assignedEmployeeId ? 'employee_pending' : 'accepted';
      const updated = await transition(nextStatus, { itDate: new Date() });
      await createNotification({
        userId: targetEmployeeId,
        type: 'ASSET_ASSIGNED',
        title: 'Asset assigned to you',
        message: `${asset.name} (${asset.assetCode || ''}) has been assigned to you by ${actor.name}.`,
        entityType: 'AssetRequest',
        entityId: request.id,
      });
      return { success: true, result: updated, message: 'Asset assigned' };
    }

    // ---- Employee accept / decline ----
    case 'employee_accept': {
      if (status !== 'employee_pending') return { success: false, error: 'Cannot accept at current status' };
      const updated = await transition('accepted', {
        acceptedByEmployee: true,
        acceptedDate: new Date(),
      });
      await notifyRole('IT', {
        type: 'REQUEST_ACCEPTED',
        title: 'Asset request accepted',
        message: `The employee accepted their assigned ${request.categoryName || 'asset'}. Request is now complete.`,
        entityType: 'AssetRequest',
        entityId: request.id,
      });
      return { success: true, result: updated, message: 'Asset accepted' };
    }

    case 'employee_decline': {
      if (status !== 'employee_pending') return { success: false, error: 'Cannot decline at current status' };
      const updated = await transition('rejected', {
        acceptedByEmployee: false,
      });
      return { success: true, result: updated, message: 'Asset declined' };
    }

    // ---- Accounts (procurement) ----
    case 'accounts_complete_checklist': {
      if (status !== 'accounts_pending') return { success: false, error: 'Cannot complete checklist at current status' };
      const updated = await transition('it_delivery_check', {
        poNumber: body.poNumber || null,
        vendor: body.vendor || null,
        purchaseCost: body.purchaseCost != null && body.purchaseCost !== '' ? Number(body.purchaseCost) : null,
        currency: body.currency || 'INR',
        procurementComment: comment || null,
      });
      return { success: true, result: updated, message: 'Checklist completed — forwarded to IT for delivery verification' };
    }

    // ---- IT delivery verification ----
    case 'it_complete_delivery': {
      if (status !== 'it_delivery_check') return { success: false, error: 'Cannot complete delivery at current status' };
      // If converted from assignment (sourceRequestId), short-flow straight to closed
      const isConverted = Boolean(request.sourceRequestId || (request.procurementSpecs && request.procurementSpecs.source_request_id));
      const nextStatus = isConverted ? 'closed' : 'asset_registration';
      const updated = await transition(nextStatus, {
        itComment: comment ? `Delivery verified — ${comment}` : 'Delivery verified',
        itDate: new Date(),
      });
      return { success: true, result: updated, message: 'Delivery verified' };
    }

    // ---- IT registers asset ----
    case 'mark_registered': {
      if (status !== 'asset_registration') return { success: false, error: 'Cannot register at current status' };
      let nextStatus = request.assignedEmployeeId ? 'pending_assignment' : 'accepted';
      const updated = await transition(nextStatus, { itDate: new Date() });
      return { success: true, result: updated, message: 'Asset registered' };
    }

    default:
      return { success: false, error: `Unknown action: ${action}` };
  }
}

export const getRequestStatuses = (req, res) => {
  res.status(200).json({
    data: {
      labels: STATUS_LABELS,
      transitions: TRANSITIONS,
      roleStatuses: ROLE_STATUSES,
    },
  });
};
