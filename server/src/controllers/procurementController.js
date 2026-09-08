import prisma from '../config/db.js';
import { logActivity } from '../utils/auditLogger.js';

export const getProcurements = async (req, res, next) => {
  try {
    const { status } = req.query;

    const procurementStatuses = [
      'procurement_manager_pending',
      'it_procurement_pending',
      'accounts_pending',
      'payment_approval_pending',
      'payment_approved',
      'procurement_delivered',
      'it_delivery_check',
      'asset_registration',
      'closed',
    ];

    const where = {
      requestType: 'new_asset_procurement',
      ...(status ? { status } : { status: { in: procurementStatuses } }),
    };

    const orders = await prisma.assetRequest.findMany({
      where,
      include: {
        requester: { select: { id: true, name: true, email: true, role: true } },
        assignedEmployee: { select: { id: true, name: true, email: true, department: true } },
        reservedAsset: true,
        history: { orderBy: { createdAt: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.status(200).json({ success: true, data: orders });
  } catch (error) {
    next(error);
  }
};

export const updateProcurementOrder = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      poNumber,
      vendor,
      purchaseCost,
      currency,
      procurementComment,
      specs,
      checklistPassed,
      advancePaid,
      deliveryDate,
      action, // 'save' | 'submit_to_accounts' | 'approve_payment' | 'mark_delivered' | 'verify_delivery'
    } = req.body;

    const reqRecord = await prisma.assetRequest.findUnique({ where: { id } });
    if (!reqRecord) return res.status(404).json({ message: 'Procurement order not found' });

    const data = {};
    if (poNumber !== undefined) data.poNumber = poNumber;
    if (vendor !== undefined) data.vendor = vendor;
    if (purchaseCost !== undefined) data.purchaseCost = parseFloat(purchaseCost);
    if (currency !== undefined) data.currency = currency;
    if (procurementComment !== undefined) data.procurementComment = procurementComment;
    if (specs !== undefined) data.procurementSpecs = specs;

    let fromStatus = reqRecord.status;
    let toStatus = reqRecord.status;

    if (action === 'submit_to_accounts' && reqRecord.status === 'it_procurement_pending') {
      toStatus = 'accounts_pending';
      data.status = toStatus;
    } else if (action === 'request_payment_approval' && reqRecord.status === 'accounts_pending') {
      toStatus = 'payment_approval_pending';
      data.status = toStatus;
    } else if (action === 'approve_payment' && reqRecord.status === 'payment_approval_pending') {
      toStatus = 'payment_approved';
      data.status = toStatus;
    } else if (action === 'mark_delivered' && ['payment_approved', 'accounts_pending'].includes(reqRecord.status)) {
      toStatus = 'procurement_delivered';
      data.status = toStatus;
    } else if (action === 'verify_delivery' && reqRecord.status === 'procurement_delivered') {
      toStatus = 'asset_registration';
      data.status = toStatus;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const order = await tx.assetRequest.update({
        where: { id },
        data,
        include: { requester: true, assignedEmployee: true },
      });

      if (toStatus !== fromStatus) {
        await tx.requestHistory.create({
          data: {
            requestId: id,
            userId: req.user.id,
            eventType: `PROCUREMENT_${action ? action.toUpperCase() : 'UPDATE'}`,
            description: `Procurement updated by ${req.user.name}: ${procurementComment || action}`,
            fromStatus,
            toStatus,
          },
        });
      }

      return order;
    });

    await logActivity({
      userId: req.user.id,
      action: 'PROCUREMENT_UPDATED',
      entityType: 'PROCUREMENT',
      entityId: id,
      details: { action, fromStatus, toStatus, poNumber, vendor, purchaseCost },
    });

    res.status(200).json({ success: true, data: updated, message: 'Procurement record updated' });
  } catch (error) {
    next(error);
  }
};
