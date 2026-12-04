import prisma from '../config/db.js';
import { computeBookValue } from '../utils/valuation.js';

export const getReport = async (req, res, next) => {
  try {
    const orgId = req.organizationId;
    const { type } = req.params;

    const assets = await prisma.asset.findMany({
      where: { organizationId: orgId, archivedAt: null },
      orderBy: { assetCode: 'asc' },
      include: {
        category: true,
        location: true,
        assignedTo: { select: { id: true, name: true, department: true, employeeId: true } },
        repairs: true,
      },
    });

    const now = new Date();

    if (type === 'register') {
      const rows = assets.map((a) => ({
        id: a.id,
        assetCode: a.assetCode,
        name: a.name,
        category: a.category?.name || '—',
        location: a.location?.name || '—',
        holder: a.assignedTo?.name || 'In Stock',
        status: a.status,
        condition: a.condition,
        purchasePrice: Number(a.purchasePrice || 0),
      }));
      const totalCost = rows.reduce((s, r) => s + r.purchasePrice, 0);
      return res.json({
        title: 'Master Asset Register',
        summary: [
          { label: 'Total Assets', value: rows.length },
          { label: 'Active Assigned', value: rows.filter((r) => r.status === 'ASSIGNED').length },
          { label: 'Available Stock', value: rows.filter((r) => r.status === 'AVAILABLE').length },
          { label: 'Total Capital Cost', value: totalCost, isCurrency: true },
        ],
        rows,
      });
    }

    if (type === 'valuation') {
      const rows = assets
        .filter((a) => a.status !== 'DISPOSED')
        .map((a) => {
          const cost = Number(a.purchasePrice || 0);
          const bookValue = computeBookValue(a);
          const depreciation = Math.max(0, cost - bookValue);
          return {
            id: a.id,
            assetCode: a.assetCode,
            name: a.name,
            category: a.category?.name || '—',
            method: a.category?.depreciationMethod || 'SLM',
            purchaseDate: a.purchaseDate ? new Date(a.purchaseDate).toLocaleDateString('en-IN') : '—',
            purchasePrice: cost,
            depreciation,
            bookValue,
          };
        });
      const totalPurchase = rows.reduce((s, r) => s + r.purchasePrice, 0);
      const totalBook = rows.reduce((s, r) => s + r.bookValue, 0);
      return res.json({
        title: 'Valuation & Depreciation Schedule',
        summary: [
          { label: 'Active Assets Valued', value: rows.length },
          { label: 'Gross Purchase Cost', value: totalPurchase, isCurrency: true },
          { label: 'Accumulated Depreciation', value: Math.max(0, totalPurchase - totalBook), isCurrency: true },
          { label: 'Net Book Value', value: totalBook, isCurrency: true },
        ],
        rows,
      });
    }

    if (type === 'repairs') {
      const rows = assets
        .filter((a) => a.repairs.length > 0 || a.status === 'UNDER_REPAIR')
        .map((a) => {
          const totalSpend = a.repairs.reduce((s, r) => s + Number(r.actualCost || r.estimatedCost || 0), 0);
          const cost = Number(a.purchasePrice || 0);
          const ratioPct = cost > 0 ? Math.round((totalSpend / cost) * 100) : 0;
          return {
            id: a.id,
            assetCode: a.assetCode,
            name: a.name,
            ticketCount: a.repairs.length,
            openTickets: a.repairs.filter((r) => r.status === 'OPEN' || r.status === 'IN_PROGRESS').length,
            purchasePrice: cost,
            repairSpend: totalSpend,
            tco: cost + totalSpend,
            flag: ratioPct >= 50 ? 'Replace Recommended' : 'Healthy',
          };
        });
      const totalSpend = rows.reduce((s, r) => s + r.repairSpend, 0);
      return res.json({
        title: 'Maintenance & Repair Spend (TCO)',
        summary: [
          { label: 'Assets Serviced', value: rows.length },
          { label: 'Open Repair Tickets', value: rows.reduce((s, r) => s + r.openTickets, 0) },
          { label: 'Total Repair Spend', value: totalSpend, isCurrency: true },
          { label: 'Replace Flagged (>=50%)', value: rows.filter((r) => r.flag === 'Replace Recommended').length },
        ],
        rows,
      });
    }

    if (type === 'warranty') {
      const rows = assets
        .filter((a) => a.warrantyEnd && a.status !== 'DISPOSED')
        .map((a) => {
          const daysLeft = Math.ceil((new Date(a.warrantyEnd).getTime() - now.getTime()) / 86400000);
          return {
            id: a.id,
            assetCode: a.assetCode,
            name: a.name,
            vendor: a.vendor || '—',
            warrantyEnd: new Date(a.warrantyEnd).toLocaleDateString('en-IN'),
            daysLeft,
            coverageStatus: daysLeft < 0 ? 'Expired' : daysLeft <= 30 ? 'Expiring Soon' : 'Covered',
          };
        })
        .sort((a, b) => a.daysLeft - b.daysLeft);

      return res.json({
        title: 'Warranty & Vendor Coverage',
        summary: [
          { label: 'Tracked Warranties', value: rows.length },
          { label: 'Expired', value: rows.filter((r) => r.daysLeft < 0).length },
          { label: 'Expiring <= 30 Days', value: rows.filter((r) => r.daysLeft >= 0 && r.daysLeft <= 30).length },
          { label: 'Active Coverage', value: rows.filter((r) => r.daysLeft > 30).length },
        ],
        rows,
      });
    }

    if (type === 'disposal') {
      const rows = assets
        .filter((a) => a.status === 'DISPOSED' || a.status === 'LOST')
        .map((a) => ({
          id: a.id,
          assetCode: a.assetCode,
          name: a.name,
          status: a.status,
          method: a.disposalMethod || a.status,
          purchasePrice: Number(a.purchasePrice || 0),
          salvageValue: Number(a.salvageValue || 0),
          disposedAt: a.disposedAt ? new Date(a.disposedAt).toLocaleDateString('en-IN') : '—',
          notes: a.disposalNotes || '—',
        }));

      const totalSalvage = rows.reduce((s, r) => s + r.salvageValue, 0);
      return res.json({
        title: 'Disposal & Write-Off Register',
        summary: [
          { label: 'Retired / Lost Assets', value: rows.length },
          { label: 'Original Asset Cost', value: rows.reduce((s, r) => s + r.purchasePrice, 0), isCurrency: true },
          { label: 'Salvage Recovered', value: totalSalvage, isCurrency: true },
          { label: 'Lost Items', value: rows.filter((r) => r.status === 'LOST').length },
        ],
        rows,
      });
    }

    return res.status(400).json({ message: 'Unknown report type' });
  } catch (err) {
    next(err);
  }
};
