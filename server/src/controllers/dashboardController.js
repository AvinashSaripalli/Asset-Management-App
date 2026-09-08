import prisma from '../config/db.js';

export const getStats = async (req, res, next) => {
  try {
    const [
      totalAssets,
      totalAssetsValue,
      availableAssets,
      assignedAssets,
      underRepair,
      lostAssets,
      disposedAssets,
      totalCategories,
      totalLocations,
      totalUsers,
      recentAssets,
      recentActivity,
    ] = await Promise.all([
      prisma.asset.count(),
      prisma.asset.aggregate({ _sum: { currentValue: true } }),
      prisma.asset.count({ where: { status: 'AVAILABLE' } }),
      prisma.asset.count({ where: { status: 'ASSIGNED' } }),
      prisma.asset.count({ where: { status: 'UNDER_REPAIR' } }),
      prisma.asset.count({ where: { status: 'LOST' } }),
      prisma.asset.count({ where: { status: 'DISPOSED' } }),
      prisma.category.count(),
      prisma.location.count(),
      prisma.user.count(),
      prisma.asset.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: { category: true },
      }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: { user: { select: { id: true, name: true } } },
      }),
    ]);

    const assetsByStatus = {
      AVAILABLE: availableAssets,
      RESERVED: 0,
      ASSIGNED: assignedAssets,
      UNDER_REPAIR: underRepair,
      RETURNED: 0,
      LOST: lostAssets,
      DISPOSED: disposedAssets,
    };

    const assetsByCategory = await prisma.asset.groupBy({
      by: ['categoryId'],
      _count: { _all: true },
    });

    const categories = await prisma.category.findMany({
      select: { id: true, name: true },
    });

    const categoryBreakdown = assetsByCategory.map((cat) => {
      const catName = categories.find((c) => c.id === cat.categoryId)?.name || 'Uncategorized';
      return { name: catName, count: cat._count._all };
    });

    const monthlyCounts = await prisma.$queryRaw`
      SELECT TO_CHAR("createdAt", 'Month') as month, COUNT(*)::int as count
      FROM "Asset"
      WHERE "createdAt" >= NOW() - INTERVAL '12 months'
      GROUP BY TO_CHAR("createdAt", 'Month'), EXTRACT(MONTH FROM "createdAt")
      ORDER BY EXTRACT(MONTH FROM "createdAt")
    `;

    res.status(200).json({
      data: {
        stats: {
          totalAssets,
          totalValue: totalAssetsValue._sum.currentValue || 0,
          totalCategories,
          totalLocations,
          totalUsers,
        },
        assetsByStatus,
        categoryBreakdown,
        monthlyCounts,
        recentAssets,
        recentActivity,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getDepreciationReport = async (req, res, next) => {
  try {
    const assets = await prisma.asset.findMany({
      where: {
        status: { in: ['ASSIGNED', 'AVAILABLE', 'RESERVED', 'UNDER_REPAIR'] },
        purchasePrice: { gt: 0 },
      },
      select: {
        id: true,
        name: true,
        tagNumber: true,
        purchasePrice: true,
        currentValue: true,
        purchaseDate: true,
        category: { select: { name: true } },
      },
      orderBy: { currentValue: 'desc' },
    });

    const report = assets.map((asset) => {
      const ageInYears = asset.purchaseDate
        ? Math.max(
            0,
            (Date.now() - new Date(asset.purchaseDate).getTime()) / (365.25 * 24 * 60 * 60 * 1000)
          )
        : 0;
      const depreciation = Math.max(0, asset.purchasePrice.toNumber() - asset.currentValue.toNumber());
      const annualRate = ageInYears > 0 ? (depreciation / asset.purchasePrice.toNumber() / ageInYears) * 100 : 0;

      return {
        ...asset,
        ageInYears: parseFloat(ageInYears.toFixed(2)),
        depreciationValue: parseFloat(depreciation.toFixed(2)),
        annualDepreciationRate: parseFloat(annualRate.toFixed(2)),
        depreciationPercent: asset.purchasePrice.toNumber() > 0
          ? parseFloat(((depreciation / asset.purchasePrice.toNumber()) * 100).toFixed(2))
          : 0,
      };
    });

    res.status(200).json({ data: report });
  } catch (error) {
    next(error);
  }
};
