import prisma from '../config/db.js';
import { logActivity } from '../utils/auditLogger.js';
import { createNotification } from '../services/notificationService.js';
import { assetMeta, normalizeCategory } from '../utils/assetMeta.js';
import {
  generateAssetCode,
  generateAssetTag,
  previewAssetCode,
  previewAssetTag,
} from '../utils/assetIdGenerator.js';

const optDate = (v) => (v ? new Date(v) : null);
const optNum = (v) => (v === '' || v === null || v === undefined ? undefined : Number(v));
const optStr = (v) => (v === '' || v === null || v === undefined ? undefined : String(v).trim());

function parseList(v) {
  if (Array.isArray(v)) return v.filter((x) => x && String(x).trim()).map((x) => String(x).trim());
  if (typeof v === 'string' && v) {
    try {
      const parsed = JSON.parse(v);
      return Array.isArray(parsed)
        ? parsed.filter((x) => x && String(x).trim()).map((x) => String(x).trim())
        : [];
    } catch {
      return v
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
    }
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

export const getAssets = async (req, res, next) => {
  try {
    const {
      search = '',
      categoryId,
      locationId,
      status,
      condition,
      company,
      brand,
      view,
      page = 1,
      limit = 10,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = req.query;

    const AND = [];

    if (search) {
      AND.push({
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { assetCode: { contains: search, mode: 'insensitive' } },
          { tagNumber: { contains: search, mode: 'insensitive' } },
          { serialNumber: { contains: search, mode: 'insensitive' } },
          { brand: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ],
      });
    }
    if (categoryId) AND.push({ categoryId });
    if (locationId) AND.push({ locationId });
    if (status) AND.push({ status });
    if (condition) AND.push({ condition });
    if (company) AND.push({ company });
    if (brand) AND.push({ brand: { contains: brand, mode: 'insensitive' } });

    if (view) {
      switch (view) {
        case 'available':
          AND.push({ status: 'AVAILABLE' });
          break;
        case 'reserved':
          AND.push({ status: 'RESERVED' });
          break;
        case 'assigned':
          AND.push({ status: 'ASSIGNED' });
          break;
        case 'under_repair':
          AND.push({ status: 'UNDER_REPAIR' });
          break;
        case 'lost':
          AND.push({ status: 'LOST' });
          break;
        case 'disposed':
          AND.push({ status: 'DISPOSED' });
          break;
        case 'recently_purchased':
          AND.push({ purchaseDate: { gte: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000) } });
          break;
        case 'expiring_warranty':
          AND.push({ warrantyEnd: { gte: new Date(), lte: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000) } });
          break;
        case 'my_assets':
          AND.push({ assignments: { some: { assigneeId: req.user.id, isCurrent: true } } });
          break;
        default:
          break;
      }
    }

    const where = { AND };
    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

    const [assets, total] = await Promise.all([
      prisma.asset.findMany({
        where,
        include: {
          category: { select: { id: true, name: true } },
          location: { select: { id: true, name: true, building: true, floor: true, room: true } },
          assignments: {
            where: { isCurrent: true },
            select: { assigneeId: true, assigneeName: true, department: true },
          },
        },
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: parseInt(limit, 10),
      }),
      prisma.asset.count({ where }),
    ]);

    res.status(200).json({
      data: assets,
      pagination: {
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        total,
        totalPages: Math.ceil(total / parseInt(limit, 10)),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getAssetMeta = async (req, res, next) => {
  try {
    res.status(200).json({ data: assetMeta() });
  } catch (error) {
    next(error);
  }
};

export const getAssetPreview = async (req, res, next) => {
  try {
    const { company = '', category = '' } = req.query;
    const [assetCode, tagNumber] = await Promise.all([
      previewAssetCode(company),
      previewAssetTag(category, company),
    ]);
    res.status(200).json({ data: { assetCode, tagNumber } });
  } catch (error) {
    next(error);
  }
};

export const getAssetById = async (req, res, next) => {
  try {
    const asset = await prisma.asset.findUnique({
      where: { id: req.params.id },
      include: {
        category: true,
        location: true,
        creator: { select: { id: true, name: true, email: true } },
        assignments: {
          orderBy: { assignedDate: 'desc' },
          include: {
            assignee: { select: { id: true, name: true, email: true } },
            assignedBy: { select: { id: true, name: true } },
          },
        },
        maintenance: {
          orderBy: { performedAt: 'desc' },
          include: { user: { select: { id: true, name: true } } },
        },
      },
    });

    if (!asset) {
      return res.status(404).json({ message: 'Asset not found' });
    }

    res.status(200).json({ data: asset });
  } catch (error) {
    next(error);
  }
};

async function resolveCategoryName(categoryId, categoryName) {
  if (categoryName) return normalizeCategory(categoryName);
  if (!categoryId) return null;
  const cat = await prisma.category.findUnique({ where: { id: categoryId }, select: { name: true } });
  return cat ? normalizeCategory(cat.name) : null;
}

export const createAsset = async (req, res, next) => {
  try {
    const b = req.body;

    if (!b.name) {
      return res.status(400).json({ message: 'Asset name is required' });
    }

    const categoryName = await resolveCategoryName(b.categoryId, b.categoryName);
    const hasAssignment = Boolean(b.assignedTo || b.assigneeId);

    const [assetCode, tagNumber] = await Promise.all([
      b.assetCode || generateAssetCode(b.company),
      b.tagNumber || generateAssetTag(categoryName || 'Other', b.company),
    ]);

    const data = {
      assetCode,
      tagNumber,
      name: b.name,
      description: optStr(b.description),
      company: optStr(b.company),
      categoryId: b.categoryId || null,
      subcategory: optStr(b.subcategory),
      brand: optStr(b.brand),
      model: optStr(b.model),
      serialNumber: optStr(b.serialNumber),
      status: hasAssignment && !b.status ? 'ASSIGNED' : b.status || 'AVAILABLE',
      condition: b.condition || 'NEW',
      specs: parseSpecs(b.specs),
      poNumber: optStr(b.poNumber),
      invoiceNumber: optStr(b.invoiceNumber),
      vendor: optStr(b.vendor),
      purchaseDate: optDate(b.purchaseDate),
      purchasePrice: optNum(b.purchasePrice) ?? 0,
      currentValue: optNum(b.currentValue) ?? optNum(b.purchasePrice) ?? 0,
      currency: optStr(b.currency) || 'INR',
      deliveryDate: optDate(b.deliveryDate),
      warrantyStart: optDate(b.warrantyStart),
      warrantyEnd: optDate(b.warrantyEnd),
      amcStart: optDate(b.amcStart),
      amcEnd: optDate(b.amcEnd),
      processor: optStr(b.processor),
      ram: optStr(b.ram),
      storage: optStr(b.storage),
      os: optStr(b.os),
      macAddress: optStr(b.macAddress),
      ipAddress: optStr(b.ipAddress),
      hostname: optStr(b.hostname),
      branch: optStr(b.branch),
      department: optStr(b.department),
      storageLocation: optStr(b.storageLocation),
      accessories: parseList(b.accessories),
      remarks: optStr(b.remarks),
    };

    if (b.locationId) data.locationId = b.locationId;
    if (req.file) data.imageUrl = `/uploads/${req.file.filename}`;
    if (hasAssignment) {
      const assigneeName = b.assignedTo || b.assigneeName || null;
      data.assignedTo = assigneeName;
      data.assignments = {
        create: {
          assigneeId: b.assigneeId || null,
          assigneeName,
          department: optStr(b.department),
          designation: optStr(b.designation),
          assignedDate: optDate(b.assignedDate) || new Date(),
          expectedReturnDate: optDate(b.expectedReturnDate),
          assignedById: req.user.id,
          isCurrent: true,
        },
      };
    } else if (b.assignedTo === null || b.assignedTo === '') {
      data.assignedTo = null;
    } else {
      data.assignedTo = optStr(b.assignedTo) || null;
    }

    const asset = await prisma.asset.create({ data });

    await logActivity({
      userId: req.user.id,
      action: 'CREATE',
      entityType: 'ASSET',
      entityId: asset.id,
      details: { name: asset.name, assetCode: asset.assetCode, tagNumber: asset.tagNumber },
    });

    res.status(201).json({ data: asset, message: 'Asset created successfully' });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(400).json({ message: 'Asset code or tag number already exists' });
    }
    next(error);
  }
};

export const updateAsset = async (req, res, next) => {
  try {
    const existing = await prisma.asset.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ message: 'Asset not found' });
    }

    const b = req.body;
    const updates = {};
    const restricted = {};

    const mirror = [
      ['description', 'description'],
      ['company', 'company'],
      ['subcategory', 'subcategory'],
      ['brand', 'brand'],
      ['model', 'model'],
      ['serialNumber', 'serialNumber'],
      ['condition', 'condition'],
      ['poNumber', 'poNumber'],
      ['invoiceNumber', 'invoiceNumber'],
      ['vendor', 'vendor'],
      ['currency', 'currency'],
      ['processor', 'processor'],
      ['ram', 'ram'],
      ['storage', 'storage'],
      ['os', 'os'],
      ['macAddress', 'macAddress'],
      ['ipAddress', 'ipAddress'],
      ['hostname', 'hostname'],
      ['branch', 'branch'],
      ['department', 'department'],
      ['storageLocation', 'storageLocation'],
      ['remarks', 'remarks'],
    ];
    for (const [key] of mirror) {
      if (b[key] !== undefined) updates[key] = optStr(b[key]) || null;
    }

    const dateFields = [
      'purchaseDate',
      'deliveryDate',
      'warrantyStart',
      'warrantyEnd',
      'amcStart',
      'amcEnd',
    ];
    for (const key of dateFields) {
      if (b[key] !== undefined) updates[key] = optDate(b[key]);
    }

    if (b.name !== undefined) updates.name = String(b.name).trim();
    if (b.purchasePrice !== undefined) updates.purchasePrice = optNum(b.purchasePrice) ?? 0;
    if (b.currentValue !== undefined) updates.currentValue = optNum(b.currentValue);
    if (b.locationId !== undefined) updates.locationId = b.locationId || null;
    if (b.accessories !== undefined) updates.accessories = parseList(b.accessories);
    if (b.specs !== undefined) updates.specs = parseSpecs(b.specs) ?? null;
    if (req.file) restricted.imageUrl = `/uploads/${req.file.filename}`;

    if (b.status !== undefined) {
      if (b.status === 'ASSIGNED' && !existing.assignedTo && !b.assignedTo) {
        updates.status = existing.status;
      } else {
        updates.status = b.status;
      }
    }

    const companyChanged = b.company && b.company !== existing.company;
    if (companyChanged || (!updates.assetCode && b.assetCode)) {
      if (b.assetCode) {
        updates.assetCode = b.assetCode;
      } else {
        updates.assetCode = await generateAssetCode(b.company);
      }
    }

    if (b.categoryName !== undefined || b.categoryId !== undefined) {
      const categoryName = await resolveCategoryName(b.categoryId || existing.categoryId, b.categoryName);
      if (categoryName) {
        if (b.tagNumber && b.tagNumber !== existing.tagNumber) {
          updates.tagNumber = b.tagNumber;
        } else if (updates.assetCode && tagChangedDueCompany(existing, updates)) {
          updates.tagNumber = await generateAssetTag(categoryName, b.company || existing.company);
        } else if (b.regenerateTag) {
          updates.tagNumber = await generateAssetTag(categoryName, b.company || existing.company);
        }
      }
    } else if (b.tagNumber !== undefined) {
      updates.tagNumber = b.tagNumber || null;
    }

    // Assignment handling
    if (b.assignedTo || b.assigneeId) {
      const current = await prisma.assetAssignment.findFirst({
        where: { assetId: existing.id, isCurrent: true },
      });
      const newName = b.assignedTo || b.assigneeName;
      if (current && current.assigneeName === newName) {
        await prisma.assetAssignment.update({
          where: { id: current.id },
          data: {
            department: optStr(b.department),
            designation: optStr(b.designation),
            expectedReturnDate: optDate(b.expectedReturnDate),
          },
        });
      } else {
        if (current) {
          await prisma.assetAssignment.update({
            where: { id: current.id },
            data: { isCurrent: false, returnedDate: optDate(b.assignedDate) || new Date() },
          });
        }
        updates.assignments = {
          create: {
            assigneeId: b.assigneeId || null,
            assigneeName: newName,
            department: optStr(b.department),
            designation: optStr(b.designation),
            assignedDate: optDate(b.assignedDate) || new Date(),
            expectedReturnDate: optDate(b.expectedReturnDate),
            assignedById: req.user.id,
            isCurrent: true,
          },
        };
        updates.assignedTo = newName;
        if (!b.status) updates.status = 'ASSIGNED';
      }
    } else if (b.assignedTo !== undefined && !b.assignedTo) {
      updates.assignedTo = null;
    }

    const asset = await prisma.asset.update({
      where: { id: req.params.id },
      data: { ...updates, ...restricted },
    });
    if (restricted.imageUrl) asset.imageUrl = restricted.imageUrl;

    await logActivity({
      userId: req.user.id,
      action: 'UPDATE',
      entityType: 'ASSET',
      entityId: asset.id,
      details: { updatedFields: Object.keys(updates) },
    });

    res.status(200).json({ data: asset, message: 'Asset updated successfully' });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(400).json({ message: 'Asset code or tag number already exists' });
    }
    next(error);
  }
};

function tagChangedDueCompany(existing, updates) {
  return updates.assetCode && existing.tagNumber && !existing.tagNumber.startsWith(`${updates.assetCode.split('-')[0]}-`);
}

export const deleteAsset = async (req, res, next) => {
  try {
    const existing = await prisma.asset.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ message: 'Asset not found' });
    }

    await prisma.asset.delete({ where: { id: req.params.id } });

    await logActivity({
      userId: req.user.id,
      action: 'DELETE',
      entityType: 'ASSET',
      entityId: req.params.id,
      details: { name: existing.name, assetCode: existing.assetCode },
    });

    res.status(200).json({ message: 'Asset deleted successfully' });
  } catch (error) {
    next(error);
  }
};

export const assignAsset = async (req, res, next) => {
  try {
    const existing = await prisma.asset.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ message: 'Asset not found' });
    }

    const b = req.body;
    let assigneeName = b.assigneeName;
    if (b.assigneeId && !assigneeName) {
      const u = await prisma.user.findUnique({ where: { id: b.assigneeId }, select: { name: true } });
      assigneeName = u?.name || null;
    }
    if (!assigneeName) {
      return res.status(400).json({ message: 'Assignee is required' });
    }

    const current = await prisma.assetAssignment.findFirst({
      where: { assetId: existing.id, isCurrent: true },
    });
    if (current) {
      await prisma.assetAssignment.update({
        where: { id: current.id },
        data: { isCurrent: false, returnedDate: optDate(b.assignedDate) || new Date() },
      });
    }

    await prisma.assetAssignment.create({
      data: {
        assetId: existing.id,
        assigneeId: b.assigneeId || null,
        assigneeName,
        department: optStr(b.department),
        designation: optStr(b.designation),
        assignedDate: optDate(b.assignedDate) || new Date(),
        expectedReturnDate: optDate(b.expectedReturnDate),
        assignedById: req.user.id,
        isCurrent: true,
      },
    });

    const asset = await prisma.asset.update({
      where: { id: existing.id },
      data: { assignedTo: assigneeName, status: 'ASSIGNED' },
    });

    await logActivity({
      userId: req.user.id,
      action: 'UPDATE',
      entityType: 'ASSET',
      entityId: asset.id,
      details: { event: 'ASSIGN', assignedTo: assigneeName },
    });

    if (b.assigneeId) {
      await createNotification({
        userId: b.assigneeId,
        type: 'ASSET_ASSIGNED',
        title: 'Asset assigned to you',
        message: `${existing.name} (${existing.assetCode || ''}) has been assigned to you.`,
        entityType: 'Asset',
        entityId: asset.id,
      });
    }

    res.status(200).json({ data: asset, message: 'Asset assigned successfully' });
  } catch (error) {
    next(error);
  }
};

export const returnAsset = async (req, res, next) => {
  try {
    const existing = await prisma.asset.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ message: 'Asset not found' });
    }

    const b = req.body;
    const condition = b.condition || 'GOOD';
    const status =
      condition === 'DAMAGED' ? 'UNDER_REPAIR' : condition === 'LOST' ? 'LOST' : 'AVAILABLE';

    const current = await prisma.assetAssignment.findFirst({
      where: { assetId: existing.id, isCurrent: true },
    });
    if (current) {
      await prisma.assetAssignment.update({
        where: { id: current.id },
        data: {
          isCurrent: false,
          returnedDate: optDate(b.returnDate) || new Date(),
          returnRemark: optStr(b.remark),
        },
      });
    }

    const asset = await prisma.asset.update({
      where: { id: existing.id },
      data: { assignedTo: null, status, condition },
    });

    await logActivity({
      userId: req.user.id,
      action: 'UPDATE',
      entityType: 'ASSET',
      entityId: asset.id,
      details: { event: 'RETURN', condition },
    });

    res.status(200).json({ data: asset, message: 'Asset returned successfully' });
  } catch (error) {
    next(error);
  }
};

export const exportAssets = async (req, res, next) => {
  try {
    const assets = await prisma.asset.findMany({
      include: {
        category: true,
        location: true,
        assignments: {
          where: { isCurrent: true },
          select: { assigneeName: true, department: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.status(200).json({ data: assets });
  } catch (error) {
    next(error);
  }
};