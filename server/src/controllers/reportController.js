import prisma from '../config/db.js';

export const getAssetRegisterReport = async (req, res, next) => {
  try {
    const { company, categoryId, status } = req.query;
    const AND = [];

    if (company) AND.push({ company });
    if (categoryId) AND.push({ categoryId });
    if (status) AND.push({ status });

    const where = AND.length ? { AND } : {};

    const [assets, categoriesCount] = await Promise.all([
      prisma.asset.findMany({
        where,
        include: {
          category: { select: { name: true } },
          location: { select: { name: true, building: true } },
        },
        orderBy: { assetCode: 'asc' },
      }),
      prisma.category.count(),
    ]);

    let totalCost = 0;
    let availableCount = 0;
    let issuedCount = 0;

    const formatted = assets.map((a) => {
      const price = Number(a.purchasePrice || 0);
      totalCost += price;
      if (a.status === 'AVAILABLE') availableCount += 1;
      if (a.status === 'ASSIGNED') issuedCount += 1;

      return {
        id: a.id,
        assetCode: a.assetCode,
        tagNumber: a.tagNumber,
        name: a.name,
        company: a.company,
        category: a.category?.name || 'Uncategorized',
        brand: a.brand || '—',
        model: a.model || '—',
        serialNumber: a.serialNumber || '—',
        status: a.status,
        condition: a.condition,
        department: a.department || '—',
        assignedTo: a.assignedTo || 'Unassigned',
        purchaseDate: a.purchaseDate,
        cost: price,
        currency: a.currency || 'INR',
      };
    });

    res.status(200).json({
      success: true,
      summary: {
        totalAssets: assets.length,
        categoriesCount,
        totalCost,
        availableCount,
        issuedCount,
      },
      data: formatted,
    });
  } catch (error) {
    next(error);
  }
};

export const getAssignmentHistoryReport = async (req, res, next) => {
  try {
    const { search } = req.query;

    const assignments = await prisma.assetAssignment.findMany({
      include: {
        asset: {
          include: { category: true },
        },
        assignee: { select: { name: true, email: true, department: true } },
        assignedBy: { select: { name: true } },
      },
      orderBy: { assignedDate: 'desc' },
    });

    let activeCount = 0;
    let returnedCount = 0;

    const formatted = assignments.map((asgn) => {
      if (asgn.isCurrent) activeCount += 1;
      else returnedCount += 1;

      return {
        id: asgn.id,
        assetName: asgn.asset.name,
        assetCode: asgn.asset.assetCode,
        category: asgn.asset.category?.name || '—',
        assignedTo: asgn.assigneeName || asgn.assignee?.name || '—',
        department: asgn.department || asgn.assignee?.department || '—',
        assignedDate: asgn.assignedDate,
        expectedReturnDate: asgn.expectedReturnDate,
        returnedDate: asgn.returnedDate,
        assignedBy: asgn.assignedBy?.name || 'IT Admin',
        status: asgn.isCurrent ? 'Active' : 'Returned',
        returnRemark: asgn.returnRemark || '—',
      };
    });

    res.status(200).json({
      success: true,
      summary: {
        totalRecords: assignments.length,
        activeCount,
        returnedCount,
      },
      data: formatted,
    });
  } catch (error) {
    next(error);
  }
};

export const getWarrantyReport = async (req, res, next) => {
  try {
    const now = new Date();
    const in90Days = new Date(now.getTime() + 90 * 24 * 3600 * 1000);

    const assets = await prisma.asset.findMany({
      where: {
        OR: [{ warrantyEnd: { not: null } }, { amcEnd: { not: null } }],
      },
      include: { category: true },
      orderBy: { warrantyEnd: 'asc' },
    });

    let inWarrantyCount = 0;
    let expiringSoonCount = 0;
    let expiredCount = 0;

    const formatted = assets.map((a) => {
      const wEnd = a.warrantyEnd ? new Date(a.warrantyEnd) : null;
      let daysLeft = null;
      let warrantyStatus = 'No Warranty';

      if (wEnd) {
        const diff = Math.ceil((wEnd.getTime() - now.getTime()) / (1000 * 3600 * 24));
        daysLeft = diff;

        if (diff < 0) {
          warrantyStatus = 'Expired';
          expiredCount += 1;
        } else if (diff <= 60) {
          warrantyStatus = 'Expiring Soon';
          expiringSoonCount += 1;
        } else {
          warrantyStatus = 'Active';
          inWarrantyCount += 1;
        }
      }

      return {
        id: a.id,
        assetCode: a.assetCode,
        name: a.name,
        category: a.category?.name || '—',
        vendor: a.vendor || '—',
        purchaseDate: a.purchaseDate,
        warrantyStart: a.warrantyStart,
        warrantyEnd: a.warrantyEnd,
        amcStart: a.amcStart,
        amcEnd: a.amcEnd,
        daysLeft,
        status: warrantyStatus,
      };
    });

    res.status(200).json({
      success: true,
      summary: {
        totalAssets: assets.length,
        inWarrantyCount,
        expiringSoonCount,
        expiredCount,
      },
      data: formatted,
    });
  } catch (error) {
    next(error);
  }
};

export const getAgeingDepreciationReport = async (req, res, next) => {
  try {
    const assets = await prisma.asset.findMany({
      include: { category: true },
      orderBy: { purchaseDate: 'asc' },
    });

    const now = new Date();
    let totalCost = 0;
    let totalCurrentValue = 0;
    let totalDepreciation = 0;

    const formatted = assets.map((a) => {
      const cost = Number(a.purchasePrice || 0);
      const pDate = a.purchaseDate ? new Date(a.purchaseDate) : now;
      const ageInMonths = Math.max(
        0,
        (now.getFullYear() - pDate.getFullYear()) * 12 + (now.getMonth() - pDate.getMonth())
      );
      const ageInYears = (ageInMonths / 12).toFixed(1);

      // Standard Straight-line Depreciation: Useful life 36 months (IT) or 60 months (Other)
      const usefulLifeMonths = a.category?.name === 'Furniture' ? 60 : 36;
      const salvageRate = 0.05; // 5% salvage value
      const depreciableAmount = cost * (1 - salvageRate);
      const monthlyDepreciation = depreciableAmount / usefulLifeMonths;
      const calculatedDepreciation = Math.min(depreciableAmount, monthlyDepreciation * ageInMonths);
      const estimatedValue = Math.max(cost * salvageRate, cost - calculatedDepreciation);

      totalCost += cost;
      totalCurrentValue += estimatedValue;
      totalDepreciation += calculatedDepreciation;

      return {
        id: a.id,
        assetCode: a.assetCode,
        name: a.name,
        category: a.category?.name || 'General',
        purchaseDate: a.purchaseDate,
        ageInYears: `${ageInYears} yrs (${ageInMonths} mos)`,
        cost,
        estimatedValue: Math.round(estimatedValue),
        depreciation: Math.round(calculatedDepreciation),
        depreciationPercent: cost > 0 ? Math.round((calculatedDepreciation / cost) * 100) : 0,
        currency: a.currency || 'INR',
      };
    });

    res.status(200).json({
      success: true,
      summary: {
        totalCost,
        estimatedCurrentValue: Math.round(totalCurrentValue),
        totalDepreciation: Math.round(totalDepreciation),
      },
      data: formatted,
    });
  } catch (error) {
    next(error);
  }
};

export const getDisposalRegisterReport = async (req, res, next) => {
  try {
    const disposals = await prisma.disposalRequest.findMany({
      include: {
        asset: { include: { category: true } },
        requestedBy: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    let approvedCount = 0;
    let pendingCount = 0;

    const formatted = disposals.map((d) => {
      if (d.status === 'completed') approvedCount += 1;
      else if (d.status === 'pending_manager' || d.status === 'it_processing') pendingCount += 1;

      return {
        id: d.id,
        disposalNumber: d.disposalNumber,
        assetName: d.asset.name,
        assetCode: d.asset.assetCode,
        category: d.asset.category?.name || '—',
        method: d.method,
        status: d.status,
        requestedBy: d.requestedBy?.name || 'Staff',
        approvedBy: d.managerApproverId ? 'Manager Approved' : 'Pending',
        reason: d.reason,
        salvageValue: Number(d.actualSalvageValue || d.estimatedSalvageValue || 0),
        disposedAt: d.disposedAt || d.createdAt,
      };
    });

    res.status(200).json({
      success: true,
      summary: {
        totalDisposals: disposals.length,
        approvedCount,
        pendingCount,
      },
      data: formatted,
    });
  } catch (error) {
    next(error);
  }
};
