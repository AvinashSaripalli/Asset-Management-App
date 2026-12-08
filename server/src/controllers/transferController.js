import prisma from '../config/db.js';
import { logActivity } from '../utils/auditLogger.js';
import { createNotification, notifyRole } from '../services/notificationService.js';
import { generateAssetCode, generateAssetTag } from '../utils/assetIdGenerator.js';

const generateTransferNumber = async () => {
  const year = new Date().getFullYear();
  const count = await prisma.companyTransfer.count();
  return `TRF-${year}-${String(count + 1).padStart(3, '0')}`;
};

// ------------------------------------------------------------------
// Inter-Company Transfer
// ------------------------------------------------------------------
export const getCompanyTransfers = async (req, res, next) => {
  try {
    const { status, sourceCompany, destinationCompany } = req.query;
    const AND = [];

    if (status) AND.push({ status });
    if (sourceCompany) AND.push({ sourceCompany });
    if (destinationCompany) AND.push({ destinationCompany });

    const where = AND.length ? { AND } : {};
    const transfers = await prisma.companyTransfer.findMany({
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
            company: true,
            status: true,
          },
        },
        requestedBy: { select: { id: true, name: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.status(200).json({ success: true, data: transfers });
  } catch (error) {
    next(error);
  }
};

export const createCompanyTransfer = async (req, res, next) => {
  try {
    const { assetId, destinationCompany, reason } = req.body;

    if (!assetId || !destinationCompany || !reason) {
      return res.status(400).json({ message: 'Asset, destination company, and reason are required' });
    }

    const asset = await prisma.asset.findUnique({
      where: { id: assetId },
      include: { category: true },
    });

    if (!asset) return res.status(404).json({ message: 'Asset not found' });
    if (asset.company === destinationCompany) {
      return res.status(400).json({ message: 'Destination company must be different from source company' });
    }

    const transferNumber = await generateTransferNumber();

    const transfer = await prisma.companyTransfer.create({
      data: {
        transferNumber,
        assetId,
        sourceCompany: asset.company || 'KNPL',
        destinationCompany,
        reason,
        status: 'pending_manager',
        requestedById: req.user.id,
      },
      include: { asset: true, requestedBy: true },
    });

    await logActivity({
      userId: req.user.id,
      action: 'COMPANY_TRANSFER_CREATED',
      entityType: 'TRANSFER',
      entityId: transfer.id,
      details: { transferNumber, assetId, from: asset.company, to: destinationCompany },
    });

    await notifyRole('MANAGER', {
      type: 'APPROVAL_REQUIRED',
      title: 'Inter-company transfer to approve',
      message: `Transfer ${transferNumber} of ${asset.name} from ${asset.company} to ${destinationCompany} requires manager approval.`,
      entityType: 'CompanyTransfer',
      entityId: transfer.id,
    });

    res.status(201).json({ success: true, data: transfer, message: `Inter-company transfer ${transferNumber} raised` });
  } catch (error) {
    next(error);
  }
};

export const approveManagerTransfer = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { action, comment } = req.body; // 'approve' | 'reject'

    const transfer = await prisma.companyTransfer.findUnique({ where: { id } });
    if (!transfer) return res.status(404).json({ message: 'Transfer request not found' });
    if (transfer.status !== 'pending_manager') {
      return res.status(400).json({ message: `Cannot act on transfer in status ${transfer.status}` });
    }

    const nextStatus = action === 'approve' ? 'pending_hr' : 'manager_rejected';

    const updated = await prisma.companyTransfer.update({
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
      action: action === 'approve' ? 'COMPANY_TRANSFER_MANAGER_APPROVED' : 'COMPANY_TRANSFER_MANAGER_REJECTED',
      entityType: 'TRANSFER',
      entityId: transfer.id,
      details: { action, comment },
    });

    if (nextStatus === 'pending_hr') {
      await notifyRole('HR', {
        type: 'APPROVAL_REQUIRED',
        title: 'Transfer needs HR re-tagging',
        message: `Transfer ${transfer.transferNumber} has been manager-approved and needs HR to re-key the asset under the destination company.`,
        entityType: 'CompanyTransfer',
        entityId: transfer.id,
      });
    } else if (nextStatus === 'manager_rejected') {
      await createNotification({
        userId: transfer.requestedById,
        type: 'TRANSFER_REJECTED',
        title: 'Transfer request rejected',
        message: `Inter-company transfer ${transfer.transferNumber} was rejected by the Manager${comment ? `: ${comment}` : ''}.`,
        entityType: 'CompanyTransfer',
        entityId: transfer.id,
      });
    }

    res.status(200).json({ success: true, data: updated, message: `Transfer ${action}d by Manager` });
  } catch (error) {
    next(error);
  }
};

export const processHRTransfer = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { action, comment } = req.body; // 'complete' | 'reject'

    const transfer = await prisma.companyTransfer.findUnique({
      where: { id },
      include: { asset: { include: { category: true } } },
    });

    if (!transfer) return res.status(404).json({ message: 'Transfer request not found' });
    if (transfer.status !== 'pending_hr') {
      return res.status(400).json({ message: `Cannot process transfer in status ${transfer.status}` });
    }

    const nextStatus = action === 'complete' ? 'completed' : 'hr_rejected';

    const updated = await prisma.$transaction(async (tx) => {
      let newAssetCode = transfer.newAssetCode;
      let newTagNumber = transfer.newTagNumber;

      if (nextStatus === 'completed') {
        // Auto generate new Asset ID & Tag under destination company!
        newAssetCode = await generateAssetCode(transfer.destinationCompany);
        newTagNumber = generateAssetTag(
          transfer.destinationCompany,
          transfer.asset.category?.name || 'GENERIC',
          newAssetCode
        );

        // Update asset master record
        await tx.asset.update({
          where: { id: transfer.assetId },
          data: {
            company: transfer.destinationCompany,
            assetCode: newAssetCode,
            tagNumber: newTagNumber,
            assignedTo: null, // cleared for destination allocation
            status: 'AVAILABLE',
          },
        });

        // Close any current assignment
        await tx.assetAssignment.updateMany({
          where: { assetId: transfer.assetId, isCurrent: true },
          data: { isCurrent: false, returnedDate: new Date(), returnRemark: `Transferred to ${transfer.destinationCompany}` },
        });
      }

      const trf = await tx.companyTransfer.update({
        where: { id },
        data: {
          status: nextStatus,
          hrApproverId: req.user.id,
          hrComment: comment || null,
          hrDate: new Date(),
          newAssetCode,
          newTagNumber,
          processedAt: nextStatus === 'completed' ? new Date() : null,
        },
        include: { asset: true, requestedBy: true },
      });

      return trf;
    });

    await logActivity({
      userId: req.user.id,
      action: action === 'complete' ? 'COMPANY_TRANSFER_HR_COMPLETED' : 'COMPANY_TRANSFER_HR_REJECTED',
      entityType: 'TRANSFER',
      entityId: transfer.id,
      details: { action, comment, nextStatus },
    });

    await createNotification({
      userId: transfer.requestedById,
      type: nextStatus === 'completed' ? 'TRANSFER_COMPLETED' : 'TRANSFER_REJECTED',
      title: nextStatus === 'completed' ? 'Transfer completed' : 'Transfer rejected',
      message:
        nextStatus === 'completed'
          ? `Transfer ${transfer.transferNumber} of ${transfer.asset?.name || 'the asset'} was completed. New code: ${updated.newAssetCode}.`
          : `Transfer ${transfer.transferNumber} was rejected by HR${comment ? `: ${comment}` : ''}.`,
      entityType: 'CompanyTransfer',
      entityId: transfer.id,
    });

    res.status(200).json({
      success: true,
      data: updated,
      message: nextStatus === 'completed' ? 'Transfer completed! New company tag assigned.' : 'Transfer rejected by HR',
    });
  } catch (error) {
    next(error);
  }
};

// ------------------------------------------------------------------
// Direct User-to-User Transfer (IT direct reassignment)
// ------------------------------------------------------------------
export const directUserTransfer = async (req, res, next) => {
  try {
    const { assetId, targetEmployeeId, remarks } = req.body;

    if (!assetId || !targetEmployeeId) {
      return res.status(400).json({ message: 'Asset and target employee are required' });
    }

    const [asset, targetUser] = await Promise.all([
      prisma.asset.findUnique({ where: { id: assetId } }),
      prisma.user.findUnique({ where: { id: targetEmployeeId } }),
    ]);

    if (!asset) return res.status(404).json({ message: 'Asset not found' });
    if (!targetUser) return res.status(404).json({ message: 'Target employee not found' });

    await prisma.$transaction(async (tx) => {
      // 1. Close current assignment if any
      await tx.assetAssignment.updateMany({
        where: { assetId, isCurrent: true },
        data: {
          isCurrent: false,
          returnedDate: new Date(),
          returnRemark: `Transferred directly to ${targetUser.name} (${remarks || 'Reassignment'})`,
        },
      });

      // 2. Create new active assignment
      await tx.assetAssignment.create({
        data: {
          assetId,
          assigneeId: targetUser.id,
          assigneeName: targetUser.name,
          department: targetUser.department,
          designation: targetUser.designation,
          assignedById: req.user.id,
          assignedDate: new Date(),
          isCurrent: true,
        },
      });

      // 3. Update asset master record
      await tx.asset.update({
        where: { id: assetId },
        data: {
          assignedTo: targetUser.name,
          status: 'ASSIGNED',
        },
      });
    });

    await logActivity({
      userId: req.user.id,
      action: 'USER_TRANSFER_EXECUTED',
      entityType: 'ASSET',
      entityId: asset.id,
      details: { assetId, targetEmployeeId, targetName: targetUser.name, remarks },
    });

    await createNotification({
      userId: targetUser.id,
      type: 'ASSET_ASSIGNED',
      title: 'Asset handed over to you',
      message: `${asset.name} (${asset.assetCode || ''}) has been assigned to you by ${req.user.name}${remarks ? `: ${remarks}` : ''}.`,
      entityType: 'Asset',
      entityId: asset.id,
    });

    res.status(200).json({
      success: true,
      message: `Asset ${asset.name} (${asset.assetCode}) successfully assigned to ${targetUser.name}`,
    });
  } catch (error) {
    next(error);
  }
};
