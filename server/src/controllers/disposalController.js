import prisma from '../config/db.js';
import { logActivity } from '../utils/auditLogger.js';
import { createNotification, notifyRole } from '../services/notificationService.js';

const generateDisposalNumber = async () => {
  const year = new Date().getFullYear();
  const count = await prisma.disposalRequest.count();
  return `DSP-${year}-${String(count + 1).padStart(3, '0')}`;
};

export const getDisposals = async (req, res, next) => {
  try {
    const { status, method } = req.query;
    const AND = [];

    if (status) AND.push({ status });
    if (method) AND.push({ method });

    const where = AND.length ? { AND } : {};
    const disposals = await prisma.disposalRequest.findMany({
      where,
      include: {
        asset: {
          select: {
            id: true,
            name: true,
            assetCode: true,
            tagNumber: true,
            brand: true,
            model: true,
            status: true,
            condition: true,
            purchasePrice: true,
          },
        },
        requestedBy: { select: { id: true, name: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.status(200).json({ success: true, data: disposals });
  } catch (error) {
    next(error);
  }
};

export const getDisposalById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const disposal = await prisma.disposalRequest.findUnique({
      where: { id },
      include: {
        asset: { include: { category: true, location: true } },
        requestedBy: true,
      },
    });

    if (!disposal) return res.status(404).json({ message: 'Disposal ticket not found' });
    res.status(200).json({ success: true, data: disposal });
  } catch (error) {
    next(error);
  }
};

export const createDisposal = async (req, res, next) => {
  try {
    const { assetId, method, reason, remarks, estimatedSalvageValue } = req.body;

    if (!assetId || !reason) {
      return res.status(400).json({ message: 'Asset and reason are required' });
    }

    const asset = await prisma.asset.findUnique({ where: { id: assetId } });
    if (!asset) return res.status(404).json({ message: 'Asset not found' });

    const disposalNumber = await generateDisposalNumber();

    const disposal = await prisma.disposalRequest.create({
      data: {
        disposalNumber,
        assetId,
        method: method || 'SCRAP',
        reason,
        remarks: remarks || null,
        estimatedSalvageValue: estimatedSalvageValue ? parseFloat(estimatedSalvageValue) : 0,
        status: 'pending_manager',
        requestedById: req.user.id,
      },
      include: { asset: true, requestedBy: true },
    });

    await logActivity({
      userId: req.user.id,
      action: 'DISPOSAL_REQUEST_CREATED',
      entityType: 'DISPOSAL',
      entityId: disposal.id,
      details: { disposalNumber, assetId, method, reason },
    });

    await notifyRole('MANAGER', {
      type: 'APPROVAL_REQUIRED',
      title: 'Disposal request to approve',
      message: `Disposal of ${asset.name} (${asset.assetCode || ''}) via ${method} requires manager approval.`,
      entityType: 'DisposalRequest',
      entityId: disposal.id,
    });

    res.status(201).json({ success: true, data: disposal, message: `Disposal ticket ${disposalNumber} raised` });
  } catch (error) {
    next(error);
  }
};

export const approveManagerDisposal = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { action, comment } = req.body; // 'approve' | 'reject'

    const disposal = await prisma.disposalRequest.findUnique({ where: { id } });
    if (!disposal) return res.status(404).json({ message: 'Disposal not found' });
    if (disposal.status !== 'pending_manager') {
      return res.status(400).json({ message: `Cannot act on disposal in status ${disposal.status}` });
    }

    const nextStatus = action === 'approve' ? 'it_processing' : 'manager_rejected';

    const updated = await prisma.disposalRequest.update({
      where: { id },
      data: {
        status: nextStatus,
        managerApproverId: req.user.id,
        managerComment: comment || null,
        managerDate: new Date(),
      },
      include: { asset: true, requestedBy: true },
    });

    await logActivity({
      userId: req.user.id,
      action: action === 'approve' ? 'DISPOSAL_MANAGER_APPROVED' : 'DISPOSAL_MANAGER_REJECTED',
      entityType: 'DISPOSAL',
      entityId: disposal.id,
      details: { action, comment },
    });

    if (nextStatus === 'it_processing') {
      await notifyRole('IT', {
        type: 'APPROVAL_REQUIRED',
        title: 'Disposal approved — process retirement',
        message: `Disposal ${disposal.disposalNumber} of ${disposal.asset?.name || 'an asset'} has been manager-approved. IT can now retire the asset.`,
        entityType: 'DisposalRequest',
        entityId: disposal.id,
      });
    } else if (nextStatus === 'manager_rejected') {
      await createNotification({
        userId: disposal.requestedById,
        type: 'DISPOSAL_REJECTED',
        title: 'Disposal request rejected',
        message: `Disposal ${disposal.disposalNumber} was rejected by the Manager${comment ? `: ${comment}` : ''}.`,
        entityType: 'DisposalRequest',
        entityId: disposal.id,
      });
    }

    res.status(200).json({ success: true, data: updated, message: `Disposal ${action}d by Manager` });
  } catch (error) {
    next(error);
  }
};

export const processITDisposal = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { action, comment, actualSalvageValue } = req.body; // 'complete' | 'reject'

    const disposal = await prisma.disposalRequest.findUnique({ where: { id } });
    if (!disposal) return res.status(404).json({ message: 'Disposal not found' });
    if (disposal.status !== 'it_processing') {
      return res.status(400).json({ message: `Cannot process disposal in status ${disposal.status}` });
    }

    const nextStatus = action === 'complete' ? 'completed' : 'it_rejected';

    const updated = await prisma.$transaction(async (tx) => {
      if (nextStatus === 'completed') {
        // Close assignments
        await tx.assetAssignment.updateMany({
          where: { assetId: disposal.assetId, isCurrent: true },
          data: { isCurrent: false, returnedDate: new Date(), returnRemark: 'Asset Disposed' },
        });

        // Mark asset permanently as DISPOSED
        await tx.asset.update({
          where: { id: disposal.assetId },
          data: {
            status: 'DISPOSED',
            assignedTo: null,
            remarks: `Disposed via ${disposal.method} on ${new Date().toLocaleDateString()}: ${comment || disposal.reason}`,
          },
        });
      }

      const dsp = await tx.disposalRequest.update({
        where: { id },
        data: {
          status: nextStatus,
          itApproverId: req.user.id,
          itComment: comment || null,
          itDate: new Date(),
          actualSalvageValue: actualSalvageValue ? parseFloat(actualSalvageValue) : disposal.estimatedSalvageValue,
          disposedAt: nextStatus === 'completed' ? new Date() : null,
        },
        include: { asset: true, requestedBy: true },
      });

      return dsp;
    });

    await logActivity({
      userId: req.user.id,
      action: action === 'complete' ? 'DISPOSAL_IT_COMPLETED' : 'DISPOSAL_IT_REJECTED',
      entityType: 'DISPOSAL',
      entityId: disposal.id,
      details: { action, comment, actualSalvageValue },
    });

    await createNotification({
      userId: disposal.requestedById,
      type: nextStatus === 'completed' ? 'DISPOSAL_COMPLETED' : 'DISPOSAL_REJECTED',
      title: nextStatus === 'completed' ? 'Disposal completed' : 'Disposal rejected',
      message:
        nextStatus === 'completed'
          ? `Disposal ${disposal.disposalNumber} of ${disposal.asset?.name || 'the asset'} has been completed (${disposal.method}).`
          : `Disposal ${disposal.disposalNumber} was rejected by IT${comment ? `: ${comment}` : ''}.`,
      entityType: 'DisposalRequest',
      entityId: disposal.id,
    });

    res.status(200).json({
      success: true,
      data: updated,
      message: nextStatus === 'completed' ? 'Asset retired and marked as Disposed' : 'Disposal rejected by IT',
    });
  } catch (error) {
    next(error);
  }
};
