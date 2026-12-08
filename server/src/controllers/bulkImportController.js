import prisma from '../config/db.js';
import { logActivity } from '../utils/auditLogger.js';
import { generateAssetCode, generateAssetTag } from '../utils/assetIdGenerator.js';
import { normalizeCategory, getCategoryFields } from '../utils/assetMeta.js';

const VALID_STATUSES = ['AVAILABLE', 'RESERVED', 'ASSIGNED', 'UNDER_REPAIR', 'RETURNED', 'LOST', 'DISPOSED', 'TRANSFERRED_OUT'];
const VALID_CONDITIONS = ['NEW', 'EXCELLENT', 'GOOD', 'FAIR', 'DAMAGED', 'LOST'];

const optDate = (v) => {
  if (v === '' || v === null || v === undefined) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};
const optNum = (v) => (v === '' || v === null || v === undefined ? undefined : Number(v));
const optStr = (v) => (v === '' || v === null || v === undefined ? undefined : String(v).trim());

function parseList(v) {
  if (Array.isArray(v)) return v.filter((x) => x && String(x).trim()).map((x) => String(x).trim());
  if (typeof v === 'string' && v) {
    return v
      .split(/[,;\n]/)
      .map((x) => x.trim())
      .filter(Boolean);
  }
  return [];
}

function parseSpecs(v) {
  if (!v) return undefined;
  if (typeof v === 'object') return v;
  if (typeof v === 'string' && v) {
    try {
      const parsed = JSON.parse(v);
      return Object.keys(parsed).length ? parsed : undefined;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export const bulkImportAssets = async (req, res, next) => {
  try {
    const rows = Array.isArray(req.body) ? req.body : req.body?.assets;
    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ message: 'No asset rows provided' });
    }
    if (rows.length > 5000) {
      return res.status(400).json({ message: 'Maximum 5000 assets per bulk import' });
    }

    const errors = [];
    const created = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const lineno = i + 2; // 1-based with header row
      const normalized = {};

      try {
        // Basic required field
        if (!row.name || !String(row.name).trim()) {
          throw new Error('Missing required field: name');
        }

        // Validate status & condition early
        if (row.status) {
          const up = String(row.status).toUpperCase();
          if (!VALID_STATUSES.includes(up)) {
            throw new Error(`Invalid status "${row.status}". Allowed: ${VALID_STATUSES.join(', ')}`);
          }
          normalized.status = up;
        }
        if (row.condition) {
          const up = String(row.condition).toUpperCase();
          if (!VALID_CONDITIONS.includes(up)) {
            throw new Error(`Invalid condition "${row.condition}". Allowed: ${VALID_CONDITIONS.join(', ')}`);
          }
          normalized.condition = up;
        }

        // Company code resolution (accept either company code or full name)
        if (row.company) {
          normalized.company = String(row.company).trim();
        }

        // Category resolution
        let categoryName = null;
        let categoryId = null;
        if (row.category || row.categoryName || row.categoryId) {
          categoryName = normalizeCategory(row.category || row.categoryName);
          if (row.categoryId) {
            const cat = await prisma.category.findUnique({ where: { id: String(row.categoryId) } });
            if (cat) {
              categoryName = normalizeCategory(cat.name);
              categoryId = cat.id;
            }
          } else {
            const cat = await prisma.category.findFirst({
              where: { name: { equals: categoryName, mode: 'insensitive' } },
              select: { id: true },
            });
            if (cat) categoryId = cat.id;
          }
        }

        // Location resolution by name
        let locationId = null;
        if (row.location || row.locationName) {
          const locName = String(row.location || row.locationName).trim();
          const loc = await prisma.location.findFirst({
            where: { name: { equals: locName, mode: 'insensitive' } },
            select: { id: true },
          });
          if (loc) locationId = loc.id;
          else normalized.storageLocation = locName;
        }

        // Assignee resolution
        const hasAssignment = Boolean(row.assignedTo || row.assigneeName || row.assigneeEmail);
        let assigneeId = null;
        if (row.assigneeEmail) {
          const u = await prisma.user.findUnique({
            where: { email: String(row.assigneeEmail).trim() },
            select: { id: true, name: true },
          });
          if (u) {
            assigneeId = u.id;
            normalized.assignedTo = u.name;
          }
        }

        // Build asset code & tag. Allow explicit values, else auto-generate
        const assetCode = row.assetCode ? String(row.assetCode).trim() : await generateAssetCode(normalized.company);
        const tagNumber = row.tagNumber
          ? String(row.tagNumber).trim()
          : await generateAssetTag(categoryName || 'Other', normalized.company);

        // Assemble data for Prisma create
        const data = {
          assetCode,
          tagNumber,
          name: String(row.name).trim(),
          description: optStr(row.description),
          company: normalized.company,
          categoryId,
          subcategory: optStr(row.subcategory),
          brand: optStr(row.brand),
          model: optStr(row.model),
          serialNumber: optStr(row.serialNumber),
          status: normalized.status || (hasAssignment ? 'ASSIGNED' : 'AVAILABLE'),
          condition: normalized.condition || 'NEW',
          specs: parseSpecs(row.specs),
          poNumber: optStr(row.poNumber),
          invoiceNumber: optStr(row.invoiceNumber),
          vendor: optStr(row.vendor),
          purchaseDate: optDate(row.purchaseDate),
          purchasePrice: optNum(row.purchasePrice) ?? 0,
          currentValue: optNum(row.currentValue) ?? optNum(row.purchasePrice) ?? 0,
          currency: optStr(row.currency) || 'INR',
          deliveryDate: optDate(row.deliveryDate),
          warrantyStart: optDate(row.warrantyStart),
          warrantyEnd: optDate(row.warrantyEnd),
          amcStart: optDate(row.amcStart),
          amcEnd: optDate(row.amcEnd),
          processor: optStr(row.processor),
          ram: optStr(row.ram),
          storage: optStr(row.storage),
          os: optStr(row.os),
          macAddress: optStr(row.macAddress),
          ipAddress: optStr(row.ipAddress),
          hostname: optStr(row.hostname),
          branch: optStr(row.branch),
          department: optStr(row.department),
          storageLocation: normalized.storageLocation || optStr(row.storageLocation),
          accessories: parseList(row.accessories),
          remarks: optStr(row.remarks),
          assignedTo: normalized.assignedTo || (hasAssignment ? optStr(row.assignedTo || row.assigneeName) : null),
          createdBy: req.user.id,
        };

        if (locationId) data.locationId = locationId;
        if (hasAssignment) {
          data.assignments = {
            create: {
              assigneeId,
              assigneeName: normalized.assignedTo || optStr(row.assignedTo || row.assigneeName) || null,
              department: optStr(row.department),
              designation: optStr(row.designation),
              assignedDate: optDate(row.assignedDate) || new Date(),
              expectedReturnDate: optDate(row.expectedReturnDate),
              assignedById: req.user.id,
              isCurrent: true,
            },
          };
        }

        const asset = await prisma.asset.create({ data });
        created.push({ row: lineno, id: asset.id, name: asset.name, assetCode: asset.assetCode });
      } catch (error) {
        errors.push({
          row: lineno,
          name: row?.name || '',
          message: error.message,
          status: error.code,
        });
      }
    }

    if (created.length > 0) {
      await logActivity({
        userId: req.user.id,
        action: 'BULK_IMPORT',
        entityType: 'ASSET',
        entityId: null,
        details: { imported: created.length, failed: errors.length, total: rows.length },
      });
    }

    return res.status(200).json({
      success: true,
      summary: {
        total: rows.length,
        imported: created.length,
        failed: errors.length,
      },
      created,
      errors,
    });
  } catch (error) {
    next(error);
  }
};
