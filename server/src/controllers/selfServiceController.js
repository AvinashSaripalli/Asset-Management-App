import { z } from 'zod';
import prisma from '../config/db.js';
import { withTransaction } from '../config/tenant.js';
import { recordAudit } from '../utils/auditLogger.js';
import { createApprovalRequest } from '../services/approvalService.js';

const reportIssueSchema = z.object({
  requestType: z.enum(['REPAIR', 'RETURN']),
  issue: z.string().trim().min(3).max(500),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
});

export const getMyWorkspace = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const orgId = req.organizationId;

    const [assignedAssets, assignedLicenses, myRequests, recoveryClaims] = await Promise.all([
      prisma.asset.findMany({
        where: { organizationId: orgId, assignedToId: userId, archivedAt: null },
        include: {
          category: { select: { name: true } },
          location: { select: { name: true } },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.licenseAssignment.findMany({
        where: { organizationId: orgId, userId, revokedAt: null },
        include: {
          license: { select: { id: true, name: true, publisher: true, licenseType: true, renewalDate: true } },
        },
        orderBy: { assignedAt: 'desc' },
      }),
      prisma.approvalRequest.findMany({
        where: {
          organizationId: orgId,
          OR: [{ requestedById: userId }, { requestedForId: userId }],
        },
        include: {
          asset: { select: { id: true, assetCode: true, name: true } },
          stages: { orderBy: { sequence: 'asc' } },
        },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
      prisma.recoveryClaim.findMany({
        where: { organizationId: orgId, userId },
        include: { asset: { select: { assetCode: true, name: true } } },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    res.json({ assignedAssets, assignedLicenses, myRequests, recoveryClaims });
  } catch (err) {
    next(err);
  }
};

export const acknowledgeAssetReceipt = async (req, res, next) => {
  try {
    const asset = await withTransaction(req.organizationId, async (tx) => {
      const existing = await tx.asset.findFirst({
        where: {
          id: req.params.id,
          organizationId: req.organizationId,
          assignedToId: req.user.id,
          archivedAt: null,
        },
      });
      if (!existing) {
        const err = new Error('Assigned asset not found for your account');
        err.statusCode = 404;
        throw err;
      }

      const updated = await tx.asset.update({
        where: { id: existing.id },
        data: { acknowledgedAt: new Date() },
      });

      await tx.custodyEvent.create({
        data: {
          organizationId: req.organizationId,
          assetId: existing.id,
          userId: req.user.id,
          performedById: req.user.id,
          eventType: 'ACKNOWLEDGED',
          condition: existing.condition,
          notes: 'Employee digitally acknowledged physical receipt',
        },
      });

      await recordAudit({
        organizationId: req.organizationId,
        actorId: req.user.id,
        action: 'ASSET_ACKNOWLEDGED',
        entityType: 'ASSET',
        entityId: existing.id,
        summary: `${req.user.name} acknowledged receipt of ${existing.assetCode}`,
        ipAddress: req.ip,
        client: tx,
      });

      return updated;
    });

    res.json({ asset });
  } catch (err) {
    next(err);
  }
};

export const reportSelfServiceIssue = async (req, res, next) => {
  try {
    const data = reportIssueSchema.parse(req.body);
    const asset = await prisma.asset.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.organizationId,
        assignedToId: req.user.id,
        archivedAt: null,
      },
    });
    if (!asset) {
      return res.status(404).json({ message: 'Assigned asset not found for your account' });
    }

    const result = await withTransaction(req.organizationId, async (tx) => {
      if (data.requestType === 'REPAIR') {
        const ticket = await tx.repairTicket.create({
          data: {
            organizationId: req.organizationId,
            assetId: asset.id,
            reportedById: req.user.id,
            issue: data.issue,
            priority: data.priority,
            status: 'PENDING_APPROVAL',
          },
        });
        const approval = await createApprovalRequest(tx, {
          organizationId: req.organizationId,
          subjectType: 'REPAIR',
          subjectId: ticket.id,
          assetId: asset.id,
          requestedById: req.user.id,
          requestedForId: req.user.id,
          title: `Self-service repair: ${asset.assetCode} · ${asset.name}`,
          summary: data.issue,
          payload: {
            assetCode: asset.assetCode,
            assetName: asset.name,
            issue: data.issue,
            priority: data.priority,
          },
          ipAddress: req.ip,
        });
        return { request: approval.request, ticket };
      }

      const approval = await createApprovalRequest(tx, {
        organizationId: req.organizationId,
        subjectType: 'RETURN',
        subjectId: asset.id,
        assetId: asset.id,
        requestedById: req.user.id,
        requestedForId: req.user.id,
        title: `Self-service return: ${asset.assetCode} · ${asset.name}`,
        summary: data.issue,
        payload: {
          assetCode: asset.assetCode,
          assetName: asset.name,
          condition: asset.condition,
          notes: data.issue,
        },
        ipAddress: req.ip,
      });
      return { request: approval.request };
    });

    res.status(202).json(result);
  } catch (err) {
    next(err);
  }
};
