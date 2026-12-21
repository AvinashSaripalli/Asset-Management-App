import { z } from 'zod';
import prisma from '../config/db.js';
import { withTransaction } from '../config/tenant.js';
import { recordAudit } from '../utils/auditLogger.js';
import { notifyUsers } from '../utils/notify.js';

const vendorSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().max(30).optional().nullable(),
  contactName: z.string().trim().max(100).optional().nullable(),
  contactEmail: z.string().trim().email().optional().or(z.literal('')).nullable(),
  contactPhone: z.string().trim().max(30).optional().nullable(),
  website: z.string().trim().max(200).optional().nullable(),
  slaTier: z.enum(['GOLD', 'SILVER', 'STANDARD']).default('STANDARD'),
  notes: z.string().trim().max(500).optional().nullable(),
});

const contractSchema = z.object({
  vendorId: z.string().uuid(),
  contractNumber: z.string().trim().min(2).max(60),
  title: z.string().trim().min(2).max(140),
  contractType: z.enum(['AMC', 'WARRANTY', 'LEASE', 'SAAS_AGREEMENT', 'SUPPORT']).default('AMC'),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  annualCost: z.coerce.number().min(0).default(0),
  autoRenew: z.boolean().default(false),
  noticeDays: z.coerce.number().int().min(1).max(180).default(30),
  notes: z.string().trim().max(500).optional().nullable(),
});

const licenseSchema = z.object({
  name: z.string().trim().min(2).max(140),
  publisher: z.string().trim().max(100).optional().nullable(),
  vendorId: z.string().uuid().optional().nullable(),
  contractId: z.string().uuid().optional().nullable(),
  licenseType: z.enum(['PER_USER', 'PER_DEVICE', 'SITE', 'SUBSCRIPTION']).default('PER_USER'),
  totalSeats: z.coerce.number().int().min(1).default(1),
  costPerSeat: z.coerce.number().min(0).default(0),
  renewalDate: z.string().optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

const assignSeatSchema = z.object({
  userId: z.string().uuid().optional().nullable(),
  assetId: z.string().uuid().optional().nullable(),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const listVendors = async (req, res, next) => {
  try {
    const vendors = await prisma.vendor.findMany({
      where: { organizationId: req.organizationId },
      include: {
        _count: { select: { contracts: true, licenses: true } },
      },
      orderBy: { name: 'asc' },
    });
    res.json({ vendors });
  } catch (err) {
    next(err);
  }
};

export const createVendor = async (req, res, next) => {
  try {
    const data = vendorSchema.parse(req.body);
    const vendor = await prisma.vendor.create({
      data: {
        organizationId: req.organizationId,
        name: data.name,
        code: data.code || null,
        contactName: data.contactName || null,
        contactEmail: data.contactEmail || null,
        contactPhone: data.contactPhone || null,
        website: data.website || null,
        slaTier: data.slaTier,
        notes: data.notes || null,
      },
    });

    await recordAudit({
      organizationId: req.organizationId,
      actorId: req.user.id,
      action: 'VENDOR_CREATED',
      entityType: 'VENDOR',
      entityId: vendor.id,
      summary: `Registered vendor ${vendor.name} (${vendor.slaTier} SLA)`,
      ipAddress: req.ip,
    });

    res.status(201).json({ vendor });
  } catch (err) {
    next(err);
  }
};

export const listContracts = async (req, res, next) => {
  try {
    const contracts = await prisma.vendorContract.findMany({
      where: { organizationId: req.organizationId },
      include: { vendor: { select: { id: true, name: true, slaTier: true } } },
      orderBy: { endDate: 'asc' },
    });

    const now = Date.now();
    const enriched = contracts.map((c) => {
      const daysRemaining = Math.ceil((new Date(c.endDate).getTime() - now) / 86400000);
      let computedStatus = c.status;
      if (c.status !== 'CANCELLED') {
        if (daysRemaining < 0) computedStatus = 'EXPIRED';
        else if (daysRemaining <= c.noticeDays) computedStatus = 'EXPIRING';
        else computedStatus = 'ACTIVE';
      }
      return { ...c, daysRemaining, computedStatus };
    });

    res.json({ contracts: enriched });
  } catch (err) {
    next(err);
  }
};

export const createContract = async (req, res, next) => {
  try {
    const data = contractSchema.parse(req.body);
    const vendor = await prisma.vendor.findFirst({
      where: { id: data.vendorId, organizationId: req.organizationId },
    });
    if (!vendor) {
      return res.status(404).json({ message: 'Vendor not found' });
    }

    const contract = await prisma.vendorContract.create({
      data: {
        organizationId: req.organizationId,
        vendorId: data.vendorId,
        contractNumber: data.contractNumber,
        title: data.title,
        contractType: data.contractType,
        startDate: new Date(data.startDate),
        endDate: new Date(data.endDate),
        annualCost: data.annualCost,
        autoRenew: data.autoRenew,
        noticeDays: data.noticeDays,
        notes: data.notes || null,
      },
      include: { vendor: { select: { id: true, name: true, slaTier: true } } },
    });

    await recordAudit({
      organizationId: req.organizationId,
      actorId: req.user.id,
      action: 'CONTRACT_CREATED',
      entityType: 'VENDOR_CONTRACT',
      entityId: contract.id,
      summary: `Added ${contract.contractType} contract ${contract.contractNumber} (${vendor.name})`,
      ipAddress: req.ip,
    });

    res.status(201).json({ contract });
  } catch (err) {
    next(err);
  }
};

export const listLicenses = async (req, res, next) => {
  try {
    const licenses = await prisma.softwareLicense.findMany({
      where: { organizationId: req.organizationId },
      include: {
        vendor: { select: { id: true, name: true } },
        contract: { select: { id: true, contractNumber: true, endDate: true } },
        assignments: {
          where: { revokedAt: null },
          include: {
            user: { select: { id: true, name: true, email: true, department: true } },
            asset: { select: { id: true, assetCode: true, name: true } },
          },
          orderBy: { assignedAt: 'desc' },
        },
      },
      orderBy: { name: 'asc' },
    });

    const enriched = licenses.map((lic) => {
      const usedSeats = lic.assignments.length;
      const availableSeats = lic.totalSeats - usedSeats;
      let complianceStatus = 'COMPLIANT';
      if (usedSeats > lic.totalSeats) complianceStatus = 'OVER_ALLOCATED';
      else if (lic.totalSeats > 0 && usedSeats / lic.totalSeats >= 0.9) complianceStatus = 'NEAR_CAPACITY';
      return { ...lic, usedSeats, availableSeats, complianceStatus };
    });

    res.json({ licenses: enriched });
  } catch (err) {
    next(err);
  }
};

export const createLicense = async (req, res, next) => {
  try {
    const data = licenseSchema.parse(req.body);
    const license = await prisma.softwareLicense.create({
      data: {
        organizationId: req.organizationId,
        name: data.name,
        publisher: data.publisher || null,
        vendorId: data.vendorId || null,
        contractId: data.contractId || null,
        licenseType: data.licenseType,
        totalSeats: data.totalSeats,
        costPerSeat: data.costPerSeat,
        renewalDate: data.renewalDate ? new Date(data.renewalDate) : null,
        notes: data.notes || null,
      },
    });

    await recordAudit({
      organizationId: req.organizationId,
      actorId: req.user.id,
      action: 'LICENSE_CREATED',
      entityType: 'SOFTWARE_LICENSE',
      entityId: license.id,
      summary: `Added software license ${license.name} (${license.totalSeats} seats)`,
      ipAddress: req.ip,
    });

    res.status(201).json({ license });
  } catch (err) {
    next(err);
  }
};

export const assignLicenseSeat = async (req, res, next) => {
  try {
    const data = assignSeatSchema.parse(req.body);
    if (!data.userId && !data.assetId) {
      return res.status(400).json({ message: 'Select either a staff member or an asset to assign this seat.' });
    }

    const assignment = await withTransaction(req.organizationId, async (tx) => {
      const license = await tx.softwareLicense.findFirst({
        where: { id: req.params.id, organizationId: req.organizationId },
        include: { assignments: { where: { revokedAt: null } } },
      });
      if (!license) {
        const err = new Error('Software license not found');
        err.statusCode = 404;
        throw err;
      }

      if (license.assignments.length >= license.totalSeats) {
        const err = new Error(`All ${license.totalSeats} seat(s) are already allocated. Revoke a seat or increase entitlement.`);
        err.statusCode = 400;
        throw err;
      }

      const created = await tx.licenseAssignment.create({
        data: {
          organizationId: req.organizationId,
          licenseId: license.id,
          userId: data.userId || null,
          assetId: data.assetId || null,
          notes: data.notes || null,
        },
        include: {
          user: { select: { id: true, name: true, email: true } },
          asset: { select: { id: true, assetCode: true, name: true } },
        },
      });

      await recordAudit({
        organizationId: req.organizationId,
        actorId: req.user.id,
        action: 'LICENSE_ASSIGNED',
        entityType: 'SOFTWARE_LICENSE',
        entityId: license.id,
        summary: `Assigned ${license.name} seat to ${created.user?.name || created.asset?.assetCode}`,
        ipAddress: req.ip,
        client: tx,
      });

      if (created.user?.id) {
        await notifyUsers({
          organizationId: req.organizationId,
          userIds: [created.user.id],
          type: 'INFO',
          title: 'Software License Assigned',
          message: `You were assigned a seat for ${license.name}.`,
          link: '/my-workspace',
          client: tx,
        });
      }

      return created;
    });

    res.status(201).json({ assignment });
  } catch (err) {
    next(err);
  }
};

export const revokeLicenseSeat = async (req, res, next) => {
  try {
    const updated = await withTransaction(req.organizationId, async (tx) => {
      const existing = await tx.licenseAssignment.findFirst({
        where: {
          id: req.params.assignmentId,
          licenseId: req.params.id,
          organizationId: req.organizationId,
          revokedAt: null,
        },
        include: {
          license: { select: { name: true } },
          user: { select: { name: true } },
          asset: { select: { assetCode: true } },
        },
      });
      if (!existing) {
        const err = new Error('Active license seat assignment not found');
        err.statusCode = 404;
        throw err;
      }

      const revoked = await tx.licenseAssignment.update({
        where: { id: existing.id },
        data: { revokedAt: new Date() },
      });

      await recordAudit({
        organizationId: req.organizationId,
        actorId: req.user.id,
        action: 'LICENSE_REVOKED',
        entityType: 'SOFTWARE_LICENSE',
        entityId: existing.licenseId,
        summary: `Reclaimed ${existing.license.name} seat from ${existing.user?.name || existing.asset?.assetCode}`,
        ipAddress: req.ip,
        client: tx,
      });

      return revoked;
    });

    res.json({ assignment: updated });
  } catch (err) {
    next(err);
  }
};
