import prisma from '../config/db.js';
import { logActivity } from '../utils/auditLogger.js';
import { createNotification, notifyRole } from '../services/notificationService.js';

const generateReturnNumber = async () => {
  const year = new Date().getFullYear();
  const count = await prisma.returnRequest.count();
  return `RET-${year}-${String(count + 1).padStart(3, '0')}`;
};

export const getReturns = async (req, res, next) => {
  try {
    const { status, company, employeeId } = req.query;
    const AND = [];

    if (status) AND.push({ status });
    if (company) AND.push({ company });
    if (employeeId) AND.push({ employeeId });

    const where = AND.length ? { AND } : {};
    const returns = await prisma.returnRequest.findMany({
      where,
      include: {
        employee: { select: { id: true, name: true, email: true, department: true } },
        requestedBy: { select: { id: true, name: true, role: true } },
        items: {
          include: {
            asset: {
              select: { id: true, name: true, assetCode: true, tagNumber: true, brand: true, model: true, status: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.status(200).json({ success: true, data: returns });
  } catch (error) {
    next(error);
  }
};

export const getReturnById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const returnReq = await prisma.returnRequest.findUnique({
      where: { id },
      include: {
        employee: true,
        requestedBy: true,
        items: {
          include: {
            asset: {
              include: { category: true, location: true },
            },
          },
        },
      },
    });

    if (!returnReq) return res.status(404).json({ message: 'Return request not found' });
    res.status(200).json({ success: true, data: returnReq });
  } catch (error) {
    next(error);
  }
};

export const createReturn = async (req, res, next) => {
  try {
    const { employeeId, company, reason, assetIds } = req.body;

    if (!employeeId || !reason) {
      return res.status(400).json({ message: 'Employee and reason are required' });
    }

    const employee = await prisma.user.findUnique({ where: { id: employeeId } });
    if (!employee) return res.status(404).json({ message: 'Employee not found' });

    // Determine assets to return (either explicit list or all currently assigned to employee)
    let selectedAssetIds = Array.isArray(assetIds) && assetIds.length > 0 ? assetIds : [];
    if (selectedAssetIds.length === 0) {
      const currentAssignments = await prisma.assetAssignment.findMany({
        where: { assigneeId: employeeId, isCurrent: true },
        select: { assetId: true },
      });
      selectedAssetIds = currentAssignments.map((a) => a.assetId);
    }

    if (selectedAssetIds.length === 0) {
      return res.status(400).json({ message: 'No assets found assigned to this employee to return' });
    }

    const returnNumber = await generateReturnNumber();

    const returnReq = await prisma.$transaction(async (tx) => {
      const created = await tx.returnRequest.create({
        data: {
          returnNumber,
          employeeId,
          company: company || employee.company || 'KNPL',
          reason,
          status: 'pending_it',
          requestedById: req.user.id,
          items: {
            create: selectedAssetIds.map((aId) => ({
              assetId: aId,
              isReturned: false,
              condition: 'GOOD',
            })),
          },
        },
        include: {
          items: { include: { asset: true } },
          employee: true,
        },
      });

      return created;
    });

    await logActivity({
      userId: req.user.id,
      action: 'RETURN_REQUEST_CREATED',
      entityType: 'RETURN',
      entityId: returnReq.id,
      details: { returnNumber, employeeId, assetCount: selectedAssetIds.length },
    });

    await notifyRole('IT', {
      type: 'RETURN_PENDING',
      title: 'Asset return needs IT inspection',
      message: `Return ${returnNumber} for ${employee.name} requires IT physical inspection of ${selectedAssetIds.length} item(s).`,
      entityType: 'ReturnRequest',
      entityId: returnReq.id,
    });

    res.status(201).json({ success: true, data: returnReq, message: `Return request ${returnNumber} raised` });
  } catch (error) {
    next(error);
  }
};

export const inspectIT = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { comment, items } = req.body; // items: array of { id, isReturned, condition, isDamaged, isLost, remarks, photos }

    const returnReq = await prisma.returnRequest.findUnique({
      where: { id },
      include: { items: true },
    });

    if (!returnReq) return res.status(404).json({ message: 'Return request not found' });
    if (returnReq.status !== 'pending_it') {
      return res.status(400).json({ message: `Cannot inspect return in status ${returnReq.status}` });
    }

    await prisma.$transaction(async (tx) => {
      if (Array.isArray(items)) {
        for (const item of items) {
          await tx.returnItem.update({
            where: { id: item.id },
            data: {
              isReturned: Boolean(item.isReturned),
              condition: item.condition || 'GOOD',
              isDamaged: Boolean(item.isDamaged),
              isLost: Boolean(item.isLost),
              remarks: item.remarks || null,
              photos: Array.isArray(item.photos) ? item.photos : [],
            },
          });
        }
      }

      await tx.returnRequest.update({
        where: { id },
        data: {
          status: 'pending_hr',
          itApproverId: req.user.id,
          itComment: comment || null,
          itDate: new Date(),
        },
      });
    });

    await logActivity({
      userId: req.user.id,
      action: 'RETURN_IT_INSPECTED',
      entityType: 'RETURN',
      entityId: returnReq.id,
      details: { comment },
    });

    await notifyRole('HR', {
      type: 'RETURN_READY',
      title: 'IT inspection complete — finalize return',
      message: `IT has completed the physical inspection for return ${returnReq.returnNumber}. HR finalization is required.`,
      entityType: 'ReturnRequest',
      entityId: returnReq.id,
    });

    res.status(200).json({ success: true, message: 'IT inspection recorded; sent to HR for finalization' });
  } catch (error) {
    next(error);
  }
};

export const finalizeHR = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { action, comment } = req.body; // action: 'complete' | 'reject'

    const returnReq = await prisma.returnRequest.findUnique({
      where: { id },
      include: { items: { include: { asset: true } }, employee: true },
    });

    if (!returnReq) return res.status(404).json({ message: 'Return request not found' });
    if (returnReq.status !== 'pending_hr') {
      return res.status(400).json({ message: `Cannot finalize return in status ${returnReq.status}` });
    }

    const nextStatus = action === 'complete' ? 'completed' : 'rejected';

    await prisma.$transaction(async (tx) => {
      await tx.returnRequest.update({
        where: { id },
        data: {
          status: nextStatus,
          hrApproverId: req.user.id,
          hrComment: comment || null,
          hrDate: new Date(),
        },
      });

      if (nextStatus === 'completed') {
        const year = new Date().getFullYear();
        let autoRepairCount = await tx.repairRequest.count();

        for (const item of returnReq.items) {
          if (item.isLost) {
            // Mark asset as LOST
            await tx.asset.update({
              where: { id: item.assetId },
              data: { status: 'LOST', condition: 'LOST', remarks: `Reported lost during return ${returnReq.returnNumber}` },
            });
          } else if (item.isReturned) {
            // Close active assignment
            await tx.assetAssignment.updateMany({
              where: { assetId: item.assetId, isCurrent: true },
              data: { isCurrent: false, returnedDate: new Date(), returnRemark: item.remarks || 'Returned' },
            });

            if (item.isDamaged || item.condition === 'DAMAGED') {
              // Asset damaged: set under repair & auto-create Repair ticket
              autoRepairCount += 1;
              const repNumber = `REP-${year}-${String(autoRepairCount).padStart(3, '0')}`;

              await tx.asset.update({
                where: { id: item.assetId },
                data: { status: 'UNDER_REPAIR', condition: 'DAMAGED', assignedTo: null },
              });

              await tx.repairRequest.create({
                data: {
                  ticketNumber: repNumber,
                  assetId: item.assetId,
                  company: returnReq.company,
                  issueDescription: `Auto-generated from return ${returnReq.returnNumber}: ${item.remarks || 'Returned with damage'}`,
                  priority: 'HIGH',
                  status: 'pending_manager',
                  requestedById: req.user.id,
                },
              });
            } else {
              // Good return: set Available
              await tx.asset.update({
                where: { id: item.assetId },
                data: { status: 'AVAILABLE', condition: item.condition, assignedTo: null },
              });
            }
          }
          // If not returned, item stays with employee record!
        }
      }
    });

    await logActivity({
      userId: req.user.id,
      action: action === 'complete' ? 'RETURN_HR_COMPLETED' : 'RETURN_HR_REJECTED',
      entityType: 'RETURN',
      entityId: returnReq.id,
      details: { action, comment },
    });

    await createNotification({
      userId: returnReq.requestedById,
      type: nextStatus === 'completed' ? 'RETURN_COMPLETED' : 'RETURN_REJECTED',
      title: nextStatus === 'completed' ? 'Asset return completed' : 'Asset return rejected',
      message:
        nextStatus === 'completed'
          ? `Return ${returnReq.returnNumber} for ${returnReq.employee?.name || 'the employee'} has been finalized by HR.`
          : `Return ${returnReq.returnNumber} was rejected by HR${comment ? `: ${comment}` : ''}.`,
      entityType: 'ReturnRequest',
      entityId: returnReq.id,
    });

    res.status(200).json({ success: true, message: `Return request ${nextStatus}` });
  } catch (error) {
    next(error);
  }
};
