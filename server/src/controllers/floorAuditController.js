import { z } from 'zod';
import prisma from '../config/db.js';
import { withTransaction } from '../config/tenant.js';
import { recordAudit } from '../utils/auditLogger.js';

const verifyScanSchema = z.object({
  locationId: z.string().uuid(),
  code: z.string().min(1),
});

const reconcileSchema = z.object({
  locationId: z.string().uuid(),
  mislocatedAssetIds: z.array(z.string().uuid()).default([]),
  summary: z
    .object({
      totalExpected: z.number().int().min(0),
      verifiedCount: z.number().int().min(0),
      mislocatedCount: z.number().int().min(0),
      missingCount: z.number().int().min(0),
      unregisteredCount: z.number().int().min(0),
    })
    .optional(),
  remarks: z.string().trim().optional(),
});

export const getAuditLocations = async (req, res, next) => {
  try {
    const orgId = req.organizationId;
    const locations = await prisma.location.findMany({
      where: { organizationId: orgId },
      orderBy: { name: 'asc' },
      include: {
        assets: {
          where: { archivedAt: null, status: { notIn: ['DISPOSED', 'LOST'] } },
          select: { id: true },
        },
        floorAudits: {
          orderBy: { completedAt: 'desc' },
          take: 1,
          select: { certificateNo: true, completedAt: true, verifiedCount: true, totalExpected: true },
        },
      },
    });

    const items = locations.map((loc) => ({
      id: loc.id,
      name: loc.name,
      code: loc.code,
      building: loc.building,
      floor: loc.floor,
      city: loc.city,
      activeAssetCount: loc.assets.length,
      lastAudit: loc.floorAudits[0] || null,
    }));

    res.json({ locations: items });
  } catch (err) {
    next(err);
  }
};

export const getAuditSession = async (req, res, next) => {
  try {
    const orgId = req.organizationId;
    const location = await prisma.location.findFirst({
      where: { id: req.params.locationId, organizationId: orgId },
    });

    if (!location) {
      return res.status(404).json({ message: 'Location not found' });
    }

    const expectedAssets = await prisma.asset.findMany({
      where: {
        organizationId: orgId,
        locationId: location.id,
        archivedAt: null,
        status: { notIn: ['DISPOSED', 'LOST'] },
      },
      orderBy: { assetCode: 'asc' },
      include: {
        category: { select: { name: true } },
        assignedTo: { select: { name: true, employeeId: true } },
      },
    });

    const history = await prisma.floorAudit.findMany({
      where: { organizationId: orgId, locationId: location.id },
      orderBy: { completedAt: 'desc' },
      take: 5,
      include: { auditor: { select: { name: true } } },
    });

    res.json({ location, expectedAssets, history });
  } catch (err) {
    next(err);
  }
};

export const verifyScan = async (req, res, next) => {
  try {
    const { locationId, code } = verifyScanSchema.parse(req.body);
    const orgId = req.organizationId;
    const cleanCode = code.trim();

    const asset = await prisma.asset.findFirst({
      where: {
        organizationId: orgId,
        archivedAt: null,
        OR: [
          { assetCode: { equals: cleanCode, mode: 'insensitive' } },
          { tagNumber: { equals: cleanCode, mode: 'insensitive' } },
          { serialNumber: { equals: cleanCode, mode: 'insensitive' } },
        ],
      },
      include: {
        category: { select: { name: true } },
        location: { select: { id: true, name: true, building: true, floor: true } },
        assignedTo: { select: { name: true } },
      },
    });

    if (!asset) {
      return res.json({
        status: 'UNREGISTERED',
        code: cleanCode,
        message: `Tag "${cleanCode}" is not registered in this organization.`,
      });
    }

    if (asset.locationId === locationId) {
      return res.json({
        status: 'VERIFIED',
        asset,
        message: `${asset.assetCode} (${asset.name}) verified in this room.`,
      });
    }

    return res.json({
      status: 'MISLOCATED',
      asset,
      currentLocation: asset.location,
      message: `${asset.assetCode} belongs to ${asset.location?.name || 'Unassigned Location'}.`,
    });
  } catch (err) {
    next(err);
  }
};

export const reconcileFloorAudit = async (req, res, next) => {
  try {
    const { locationId, mislocatedAssetIds, summary, remarks } = reconcileSchema.parse(req.body);
    const orgId = req.organizationId;

    const result = await withTransaction(req.organizationId, async (tx) => {
      const location = await tx.location.findFirst({
        where: { id: locationId, organizationId: orgId },
      });
      if (!location) {
        const err = new Error('Location not found');
        err.statusCode = 404;
        throw err;
      }

      const reconciled = [];
      for (const assetId of mislocatedAssetIds) {
        const ast = await tx.asset.findFirst({
          where: { id: assetId, organizationId: orgId, archivedAt: null },
          include: { location: { select: { name: true } } },
        });
        if (!ast) continue;

        await tx.asset.update({
          where: { id: ast.id },
          data: { locationId: location.id },
        });

        await tx.custodyEvent.create({
          data: {
            organizationId: orgId,
            assetId: ast.id,
            userId: ast.assignedToId,
            performedById: req.user.id,
            eventType: 'TRANSFERRED',
            condition: ast.condition,
            receiptNumber: `AUD-MOV-${ast.assetCode}-${Date.now().toString().slice(-5)}`,
            notes: `Floor audit reconciled from ${ast.location?.name || 'Unassigned'} to ${location.name}`,
          },
        });
        reconciled.push(ast.assetCode);
      }

      const certificateNo = `AUDIT-${location.code}-${Date.now().toString().slice(-6)}`;
      const floorAudit = await tx.floorAudit.create({
        data: {
          organizationId: orgId,
          locationId: location.id,
          auditorId: req.user.id,
          certificateNo,
          totalExpected: summary?.totalExpected ?? 0,
          verifiedCount: summary?.verifiedCount ?? 0,
          mislocatedCount: summary?.mislocatedCount ?? mislocatedAssetIds.length,
          missingCount: summary?.missingCount ?? 0,
          unregisteredCount: summary?.unregisteredCount ?? 0,
          reconciledIds: reconciled,
          remarks: remarks || `Physical audit completed for ${location.name}`,
        },
        include: {
          location: { select: { name: true, code: true, building: true, floor: true } },
          auditor: { select: { name: true, role: true } },
        },
      });

      await recordAudit(
        {
          organizationId: orgId,
          actorId: req.user.id,
          action: 'FLOOR_AUDIT_COMPLETED',
          entityType: 'LOCATION',
          entityId: location.id,
          summary: `Floor audit ${certificateNo} for ${location.name}: ${floorAudit.verifiedCount}/${floorAudit.totalExpected} verified, ${reconciled.length} reconciled`,
          changes: { certificateNo, reconciled },
          ipAddress: req.ip,
        },
        tx
      );

      return floorAudit;
    });

    res.status(201).json({ audit: result });
  } catch (err) {
    next(err);
  }
};
