import prisma from '../config/db.js';
import { logActivity } from '../utils/auditLogger.js';

export const getExits = async (req, res, next) => {
  try {
    const { status, view } = req.query; // view: 'hr' | 'it'
    const AND = [];

    if (status) AND.push({ status });

    const where = AND.length ? { AND } : {};
    const exits = await prisma.exitRequest.findMany({
      where,
      include: {
        employee: { select: { id: true, name: true, email: true, department: true } },
        initiatedBy: { select: { id: true, name: true, role: true } },
        assetCollections: {
          include: {
            asset: {
              select: { id: true, name: true, assetCode: true, tagNumber: true, brand: true, model: true, status: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.status(200).json({ success: true, data: exits, view: view || 'hr' });
  } catch (error) {
    next(error);
  }
};

export const getExitById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const exit = await prisma.exitRequest.findUnique({
      where: { id },
      include: {
        employee: true,
        initiatedBy: true,
        assetCollections: {
          include: {
            asset: {
              include: { category: true, location: true },
            },
          },
        },
      },
    });

    if (!exit) return res.status(404).json({ message: 'Exit record not found' });
    res.status(200).json({ success: true, data: exit });
  } catch (error) {
    next(error);
  }
};

export const createExit = async (req, res, next) => {
  try {
    const { employeeId, employeeName, email, department, designation, company, lastWorkingDay, reason, hrNotes } = req.body;

    let targetEmpId = employeeId;
    let targetName = employeeName;
    let targetEmail = email;
    let targetDept = department;
    let targetDesig = designation;
    let targetComp = company;

    if (employeeId) {
      const user = await prisma.user.findUnique({ where: { id: employeeId } });
      if (user) {
        targetName = user.name;
        targetEmail = user.email;
        targetDept = user.department || targetDept;
        targetDesig = user.designation || targetDesig;
        targetComp = user.company || targetComp;
      }
    }

    if (!targetName || !lastWorkingDay) {
      return res.status(400).json({ message: 'Employee name and last working day are required' });
    }

    // Find all assets currently assigned to this employee
    const assignedAssets = targetEmpId
      ? await prisma.assetAssignment.findMany({
          where: { assigneeId: targetEmpId, isCurrent: true },
          select: { assetId: true },
        })
      : [];

    const exit = await prisma.exitRequest.create({
      data: {
        employeeId: targetEmpId || null,
        employeeName: targetName,
        email: targetEmail || '',
        department: targetDept || 'General',
        designation: targetDesig || 'Staff',
        company: targetComp || 'KNPL',
        lastWorkingDay: new Date(lastWorkingDay),
        reason: reason || null,
        hrNotes: hrNotes || null,
        status: 'pending',
        initiatedById: req.user.id,
        assetCollections: {
          create: assignedAssets.map((a) => ({
            assetId: a.assetId,
            isCollected: false,
            condition: 'GOOD',
          })),
        },
      },
      include: {
        assetCollections: { include: { asset: true } },
        initiatedBy: true,
      },
    });

    await logActivity({
      userId: req.user.id,
      action: 'EXIT_INITIATED',
      entityType: 'EXIT',
      entityId: exit.id,
      details: { employeeName: targetName, assetCount: assignedAssets.length },
    });

    res.status(201).json({ success: true, data: exit, message: `Exit process for ${targetName} initiated` });
  } catch (error) {
    next(error);
  }
};

export const updateExitChecklist = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      deactivateSystem,
      deactivateEmail,
      collectAssets,
      deactivateSynology,
      deactivatePassworks,
      status,
      hrNotes,
    } = req.body;

    const existing = await prisma.exitRequest.findUnique({
      where: { id },
      include: { assetCollections: true },
    });
    if (!existing) return res.status(404).json({ message: 'Exit record not found' });

    // Enforce business rule: cannot complete if any assigned assets are uncollected!
    if (status === 'completed') {
      const uncollected = existing.assetCollections.filter((a) => !a.isCollected);
      if (uncollected.length > 0) {
        return res.status(400).json({
          message: `Cannot complete exit: ${uncollected.length} asset(s) are still marked uncollected. All company property must be recovered before final sign-off.`,
        });
      }
    }

    const data = {};
    if (deactivateSystem !== undefined) data.deactivateSystem = Boolean(deactivateSystem);
    if (deactivateEmail !== undefined) data.deactivateEmail = Boolean(deactivateEmail);
    if (collectAssets !== undefined) data.collectAssets = Boolean(collectAssets);
    if (deactivateSynology !== undefined) data.deactivateSynology = Boolean(deactivateSynology);
    if (deactivatePassworks !== undefined) data.deactivatePassworks = Boolean(deactivatePassworks);
    if (hrNotes !== undefined) data.hrNotes = hrNotes;

    if (status) {
      data.status = status;
      if (status === 'completed') data.completedAt = new Date();
    } else if (existing.status === 'pending') {
      data.status = 'in_progress';
    }

    const updated = await prisma.exitRequest.update({
      where: { id },
      data,
      include: { assetCollections: { include: { asset: true } } },
    });

    await logActivity({
      userId: req.user.id,
      action: 'EXIT_CHECKLIST_UPDATED',
      entityType: 'EXIT',
      entityId: updated.id,
      details: data,
    });

    res.status(200).json({ success: true, data: updated, message: 'Exit checklist updated' });
  } catch (error) {
    next(error);
  }
};

export const updateAssetCollectionItem = async (req, res, next) => {
  try {
    const { id, collectionId } = req.params;
    const { isCollected, condition, remarks } = req.body;

    const item = await prisma.exitAssetCollection.findUnique({
      where: { id: collectionId },
      include: { exitRequest: true },
    });

    if (!item || item.exitRequestId !== id) {
      return res.status(404).json({ message: 'Asset collection item not found' });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const col = await tx.exitAssetCollection.update({
        where: { id: collectionId },
        data: {
          isCollected: Boolean(isCollected),
          condition: condition || item.condition,
          remarks: remarks !== undefined ? remarks : item.remarks,
          collectedAt: isCollected ? new Date() : null,
        },
        include: { asset: true },
      });

      if (isCollected) {
        // Return asset to pool and close assignment
        await tx.assetAssignment.updateMany({
          where: { assetId: item.assetId, isCurrent: true },
          data: { isCurrent: false, returnedDate: new Date(), returnRemark: 'Recovered upon employee offboarding' },
        });

        await tx.asset.update({
          where: { id: item.assetId },
          data: {
            status: 'AVAILABLE',
            condition: condition || 'GOOD',
            assignedTo: null,
          },
        });
      }

      // Check if all collections are now complete
      const allCollections = await tx.exitAssetCollection.findMany({
        where: { exitRequestId: id },
      });
      const allDone = allCollections.every((c) => c.isCollected);
      if (allDone) {
        await tx.exitRequest.update({
          where: { id },
          data: { collectAssets: true },
        });
      }

      return col;
    });

    res.status(200).json({ success: true, data: updated, message: 'Asset recovery status updated' });
  } catch (error) {
    next(error);
  }
};
