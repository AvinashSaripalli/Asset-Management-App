import prisma from '../config/db.js';
import { logActivity } from '../utils/auditLogger.js';
import { createNotification, notifyRole } from '../services/notificationService.js';

const generateTicketNumber = async () => {
  const year = new Date().getFullYear();
  const count = await prisma.repairRequest.count();
  return `REP-${year}-${String(count + 1).padStart(3, '0')}`;
};

export const getRepairs = async (req, res, next) => {
  try {
    const { status, company, priority, search } = req.query;
    const AND = [];

    if (status) AND.push({ status });
    if (company) AND.push({ company });
    if (priority) AND.push({ priority });
    if (search) {
      AND.push({
        OR: [
          { ticketNumber: { contains: search, mode: 'insensitive' } },
          { issueDescription: { contains: search, mode: 'insensitive' } },
          { vendor: { contains: search, mode: 'insensitive' } },
          { asset: { name: { contains: search, mode: 'insensitive' } } },
          { asset: { assetCode: { contains: search, mode: 'insensitive' } } },
        ],
      });
    }

    const where = AND.length ? { AND } : {};
    const repairs = await prisma.repairRequest.findMany({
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
            company: true,
          },
        },
        requestedBy: {
          select: { id: true, name: true, email: true, role: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.status(200).json({ success: true, data: repairs });
  } catch (error) {
    next(error);
  }
};

export const getRepairById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const repair = await prisma.repairRequest.findUnique({
      where: { id },
      include: {
        asset: {
          include: {
            category: true,
            location: true,
          },
        },
        requestedBy: {
          select: { id: true, name: true, email: true, role: true, department: true },
        },
      },
    });

    if (!repair) {
      return res.status(404).json({ message: 'Repair ticket not found' });
    }

    res.status(200).json({ success: true, data: repair });
  } catch (error) {
    next(error);
  }
};

export const createRepair = async (req, res, next) => {
  try {
    const { assetId, company, issueDescription, estimatedCost, priority, vendor, photos } = req.body;

    if (!assetId || !issueDescription) {
      return res.status(400).json({ message: 'Asset and issue description are required' });
    }

    const asset = await prisma.asset.findUnique({ where: { id: assetId } });
    if (!asset) {
      return res.status(404).json({ message: 'Asset not found' });
    }

    const ticketNumber = await generateTicketNumber();

    const repair = await prisma.$transaction(async (tx) => {
      // Create repair ticket
      const rep = await tx.repairRequest.create({
        data: {
          ticketNumber,
          assetId,
          company: company || asset.company || 'KNPL',
          issueDescription,
          estimatedCost: estimatedCost ? parseFloat(estimatedCost) : 0,
          priority: priority || 'MEDIUM',
          vendor: vendor || null,
          photos: Array.isArray(photos) ? photos : [],
          status: 'pending_manager',
          requestedById: req.user.id,
        },
        include: {
          asset: true,
          requestedBy: true,
        },
      });

      // Update asset status to UNDER_REPAIR
      await tx.asset.update({
        where: { id: assetId },
        data: { status: 'UNDER_REPAIR' },
      });

      return rep;
    });

    await logActivity({
      userId: req.user.id,
      action: 'REPAIR_CREATED',
      entityType: 'REPAIR',
      entityId: repair.id,
      details: { ticketNumber, assetId, assetName: asset.name },
    });

    await notifyRole('MANAGER', {
      type: 'APPROVAL_REQUIRED',
      title: 'New repair ticket to approve',
      message: `Repair ticket ${ticketNumber} for ${asset.name} requires manager approval.`,
      entityType: 'RepairRequest',
      entityId: repair.id,
    });

    res.status(201).json({ success: true, data: repair, message: `Repair ticket ${ticketNumber} created` });
  } catch (error) {
    next(error);
  }
};

export const approveManager = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { action, comment } = req.body; // action: 'approve' | 'reject'

    const repair = await prisma.repairRequest.findUnique({ where: { id } });
    if (!repair) return res.status(404).json({ message: 'Repair not found' });

    if (repair.status !== 'pending_manager') {
      return res.status(400).json({ message: `Cannot act on repair in status ${repair.status}` });
    }

    const nextStatus = action === 'approve' ? 'pending_accounts' : 'manager_rejected';

    const updated = await prisma.repairRequest.update({
      where: { id },
      data: {
        status: nextStatus,
        managerApproverId: req.user.id,
        managerComment: comment || null,
        managerDate: new Date(),
      },
      include: { asset: true, requestedBy: true },
    });

    // If manager rejected, return asset to AVAILABLE
    if (nextStatus === 'manager_rejected') {
      await prisma.asset.update({
        where: { id: repair.assetId },
        data: { status: 'AVAILABLE' },
      });
    }

    await logActivity({
      userId: req.user.id,
      action: action === 'approve' ? 'REPAIR_MANAGER_APPROVED' : 'REPAIR_MANAGER_REJECTED',
      entityType: 'REPAIR',
      entityId: repair.id,
      details: { action, comment },
    });

    if (nextStatus === 'pending_accounts') {
      await notifyRole('ACCOUNTS', {
        type: 'APPROVAL_REQUIRED',
        title: 'Repair cost needs accounts sign-off',
        message: `Repair ${repair.ticketNumber} for ${repair.asset?.name || 'an asset'} has been approved by Manager and needs Accounts cost approval.`,
        entityType: 'RepairRequest',
        entityId: repair.id,
      });
    } else if (nextStatus === 'manager_rejected') {
      await createNotification({
        userId: repair.requestedById,
        type: 'REPAIR_REJECTED',
        title: 'Repair request was rejected',
        message: `Your repair ticket ${repair.ticketNumber} was rejected by the Manager${comment ? `: ${comment}` : ''}.`,
        entityType: 'RepairRequest',
        entityId: repair.id,
      });
    }

    res.status(200).json({ success: true, data: updated, message: `Repair ${action}d by Manager` });
  } catch (error) {
    next(error);
  }
};

export const approveAccounts = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { action, comment, approvedCost } = req.body; // action: 'approve' | 'reject'

    const repair = await prisma.repairRequest.findUnique({ where: { id } });
    if (!repair) return res.status(404).json({ message: 'Repair not found' });

    if (repair.status !== 'pending_accounts') {
      return res.status(400).json({ message: `Cannot act on repair in status ${repair.status}` });
    }

    const nextStatus = action === 'approve' ? 'pending_it' : 'accounts_rejected';

    const updated = await prisma.repairRequest.update({
      where: { id },
      data: {
        status: nextStatus,
        accountsApproverId: req.user.id,
        accountsComment: comment || null,
        accountsDate: new Date(),
        actualCost: approvedCost ? parseFloat(approvedCost) : repair.estimatedCost,
      },
      include: { asset: true, requestedBy: true },
    });

    if (nextStatus === 'accounts_rejected') {
      await prisma.asset.update({
        where: { id: repair.assetId },
        data: { status: 'AVAILABLE' },
      });
    }

    await logActivity({
      userId: req.user.id,
      action: action === 'approve' ? 'REPAIR_ACCOUNTS_APPROVED' : 'REPAIR_ACCOUNTS_REJECTED',
      entityType: 'REPAIR',
      entityId: repair.id,
      details: { action, comment, approvedCost },
    });

    if (nextStatus === 'pending_it') {
      await notifyRole('IT', {
        type: 'APPROVAL_REQUIRED',
        title: 'Repair approved — begin work',
        message: `Repair ${repair.ticketNumber} cost approved. IT can now start the repair work.`,
        entityType: 'RepairRequest',
        entityId: repair.id,
      });
    } else if (nextStatus === 'accounts_rejected') {
      await createNotification({
        userId: repair.requestedById,
        type: 'REPAIR_REJECTED',
        title: 'Repair cost rejected',
        message: `The repair cost for ticket ${repair.ticketNumber} was rejected by Accounts${comment ? `: ${comment}` : ''}.`,
        entityType: 'RepairRequest',
        entityId: repair.id,
      });
    }

    res.status(200).json({ success: true, data: updated, message: `Cost ${action}d by Accounts` });
  } catch (error) {
    next(error);
  }
};

export const processIT = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { action, comment, notes, finalCost } = req.body;
    // action: 'start' | 'complete' | 'unrepairable' | 'reject'

    const repair = await prisma.repairRequest.findUnique({ where: { id } });
    if (!repair) return res.status(404).json({ message: 'Repair not found' });

    let nextStatus;
    if (action === 'start') nextStatus = 'in_progress';
    else if (action === 'complete') nextStatus = 'completed';
    else if (action === 'unrepairable') nextStatus = 'unrepairable';
    else if (action === 'reject') nextStatus = 'it_rejected';
    else return res.status(400).json({ message: 'Invalid IT action' });

    const updated = await prisma.$transaction(async (tx) => {
      const rep = await tx.repairRequest.update({
        where: { id },
        data: {
          status: nextStatus,
          itTechnicianId: req.user.id,
          itComment: comment || null,
          itDate: new Date(),
          completionNotes: notes || null,
          completedAt: ['completed', 'unrepairable'].includes(nextStatus) ? new Date() : null,
          actualCost: finalCost ? parseFloat(finalCost) : rep?.actualCost,
        },
        include: { asset: true, requestedBy: true },
      });

      if (nextStatus === 'completed') {
        // Asset back in service!
        await tx.asset.update({
          where: { id: repair.assetId },
          data: { status: 'AVAILABLE', condition: 'GOOD' },
        });

        // Record maintenance log
        await tx.maintenance.create({
          data: {
            assetId: repair.assetId,
            description: `Repair: ${repair.issueDescription} (${notes || 'Completed'})`,
            cost: finalCost ? parseFloat(finalCost) : repair.estimatedCost,
            performedById: req.user.id,
            performedBy: req.user.name,
          },
        });
      } else if (nextStatus === 'unrepairable') {
        // Unrepairable: auto-marks asset as DISPOSED and condition as DAMAGED
        await tx.asset.update({
          where: { id: repair.assetId },
          data: {
            status: 'DISPOSED',
            condition: 'DAMAGED',
            remarks: `Declared unrepairable on ${new Date().toLocaleDateString()}: ${notes || repair.issueDescription}`,
          },
        });
      } else if (nextStatus === 'it_rejected') {
        await tx.asset.update({
          where: { id: repair.assetId },
          data: { status: 'AVAILABLE' },
        });
      }

      return rep;
    });

    await logActivity({
      userId: req.user.id,
      action: `REPAIR_IT_${action.toUpperCase()}`,
      entityType: 'REPAIR',
      entityId: repair.id,
      details: { action, comment, notes, nextStatus },
    });

    await createNotification({
      userId: repair.requestedById,
      type: 'REPAIR_STATUS',
      title:
        nextStatus === 'completed'
          ? 'Your repair was completed'
          : nextStatus === 'unrepairable'
          ? 'Device declared unrepairable'
          : nextStatus === 'in_progress'
          ? 'Repair work has started'
          : 'Repair was rejected',
      message:
        nextStatus === 'completed'
          ? `Repair ${repair.ticketNumber} for ${repair.asset?.name || 'your device'} has been completed and the device is back in service.`
          : nextStatus === 'unrepairable'
          ? `Repair ${repair.ticketNumber} for ${repair.asset?.name || 'your device'} was declared unrepairable and the asset has been disposed.`
          : nextStatus === 'in_progress'
          ? `Repair work on ${repair.asset?.name || 'your device'} has begun (ticket ${repair.ticketNumber}).`
          : `Repair ${repair.ticketNumber} was rejected${comment ? `: ${comment}` : ''}.`,
      entityType: 'RepairRequest',
      entityId: repair.id,
    });

    res.status(200).json({ success: true, data: updated, message: `Repair transitioned to ${nextStatus}` });
  } catch (error) {
    next(error);
  }
};
