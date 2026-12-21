import prisma from '../config/db.js';
import { withTransaction } from '../config/tenant.js';
import { recordAudit } from '../utils/auditLogger.js';
import { resolveApprovalPolicy } from '../domain/approvalPolicy.js';
import { executeApprovedSubject, revertRejectedSubject } from '../domain/approvalExecution.js';
import { evaluateDecisionEligibility } from '../domain/approvalEligibility.js';
import { notifyRoles, notifyUsers } from '../utils/notify.js';

const APPROVAL_INCLUDE = {
  stages: {
    orderBy: { sequence: 'asc' },
    include: {
      decisions: {
        orderBy: { createdAt: 'asc' },
        include: { actor: { select: { id: true, name: true, role: true } } },
      },
    },
  },
  decisions: {
    orderBy: { createdAt: 'asc' },
    include: {
      actor: { select: { id: true, name: true, role: true } },
      stage: { select: { sequence: true, name: true } },
    },
  },
  requestedBy: { select: { id: true, name: true, role: true, department: true } },
  requestedFor: { select: { id: true, name: true, role: true, department: true } },
  asset: { select: { id: true, assetCode: true, name: true, status: true, assignedToId: true } },
  policy: { select: { id: true, name: true } },
};

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function canManagePolicies(user) {
  return user?.role === 'ADMIN' || Boolean(user?.permissions?.includes('approval-policy:manage'));
}

const TWO_PHASE_SUBJECTS = new Set(['PROCUREMENT', 'DISPOSAL']);

function canFulfillProcurement(user, request) {
  return (
    request.status === 'APPROVED' &&
    request.subjectType === 'PROCUREMENT' &&
    ['FINANCE', 'ADMIN'].includes(user?.role)
  );
}

function canProcessDisposal(user, request) {
  return (
    request.status === 'APPROVED' &&
    request.subjectType === 'DISPOSAL' &&
    ['IT', 'ADMIN'].includes(user?.role)
  );
}

function canInspectReturn(user, request) {
  return (
    request.status === 'PENDING' &&
    request.subjectType === 'RETURN' &&
    ['IT', 'ADMIN'].includes(user?.role)
  );
}

const DEFAULT_STAGE_SLA_HOURS = 48;

function computeSla(request, currentStage) {
  if (!['PENDING', 'APPROVED'].includes(request.status)) {
    return { slaHours: DEFAULT_STAGE_SLA_HOURS, elapsedHours: 0, slaRemainingHours: DEFAULT_STAGE_SLA_HOURS, slaState: 'COMPLETED' };
  }
  const anchor = currentStage?.startedAt || request.updatedAt || request.createdAt;
  const elapsedHours = Math.max(0, Math.round(((Date.now() - new Date(anchor).getTime()) / 3600000) * 10) / 10);
  const slaRemainingHours = Math.round((DEFAULT_STAGE_SLA_HOURS - elapsedHours) * 10) / 10;
  let slaState = 'ON_TRACK';
  if (elapsedHours >= DEFAULT_STAGE_SLA_HOURS) slaState = 'BREACHED';
  else if (elapsedHours >= DEFAULT_STAGE_SLA_HOURS * 0.75) slaState = 'AT_RISK';
  return { slaHours: DEFAULT_STAGE_SLA_HOURS, elapsedHours, slaRemainingHours, slaState };
}

function presentRequest(request, user) {
  const currentStage = request.stages.find((stage) => stage.sequence === request.currentSequence) || null;
  const eligibility =
    request.status === 'PENDING' && currentStage?.status === 'IN_REVIEW'
      ? evaluateDecisionEligibility(user, request, currentStage)
      : { ok: false, reason: null };
  const sla = computeSla(request, currentStage);

  return {
    ...request,
    currentStage,
    ...sla,
    canDecide: Boolean(eligibility.ok),
    decideBlockedReason: eligibility.reason,
    canReceiveProcurement: canFulfillProcurement(user, request),
    canProcessDisposal: canProcessDisposal(user, request),
    canInspectReturn: canInspectReturn(user, request),
    isRequester: request.requestedById === user.id,
    isBeneficiary: Boolean(request.requestedForId && request.requestedForId === user.id),
  };
}

function canReadRequest(user, request) {
  if (user.role === 'ADMIN' || canManagePolicies(user)) return true;
  if (request.requestedById === user.id || request.requestedForId === user.id) return true;
  if (request.subjectType === 'PROCUREMENT' && user.role === 'FINANCE') return true;
  if ((request.subjectType === 'DISPOSAL' || request.subjectType === 'RETURN') && user.role === 'IT') return true;
  if (request.stages.some((stage) => stage.approverRoles.includes(user.role))) return true;
  if (request.decisions.some((decision) => decision.actorId === user.id)) return true;
  return false;
}

export async function createApprovalRequest(tx, input) {
  const {
    organizationId,
    subjectType,
    subjectId,
    assetId = null,
    requestedById,
    requestedForId = null,
    amount = null,
    currency = 'INR',
    summary,
    payload = null,
    context = {},
  } = input;

  if (!organizationId || !subjectType || !subjectId || !requestedById || !summary) {
    throw httpError(400, 'Approval request is missing required fields');
  }

  const existing = await tx.approvalRequest.findFirst({
    where: { organizationId, subjectType, subjectId, status: 'PENDING' },
    select: { id: true },
  });
  if (existing) {
    throw httpError(409, 'An approval request is already pending for this operation');
  }

  const resolved = await resolveApprovalPolicy(tx, {
    organizationId,
    subjectType,
    amount,
    context,
  });

  if (!resolved.stages.length) {
    throw httpError(400, `No approval stages are configured for ${subjectType}`);
  }

  const firstSequence = resolved.stages[0].sequence;
  const now = new Date();

  const request = await tx.approvalRequest.create({
    data: {
      organizationId,
      subjectType,
      subjectId,
      assetId,
      policyId: resolved.policyId,
      status: 'PENDING',
      currentSequence: firstSequence,
      requestedById,
      requestedForId,
      amount,
      currency,
      summary,
      payload,
      stages: {
        create: resolved.stages.map((stage, index) => ({
          organizationId,
          sequence: stage.sequence,
          name: stage.name,
          mode: stage.mode,
          approverRoles: stage.approverRoles,
          requiredApprovals: Math.max(1, stage.requiredApprovals || 1),
          maxAmount: stage.maxAmount,
          status: index === 0 ? 'IN_REVIEW' : 'PENDING',
          startedAt: index === 0 ? now : null,
        })),
      },
    },
  });

  await recordAudit(
    {
      organizationId,
      actorId: requestedById,
      action: 'APPROVAL_SUBMITTED',
      entityType: 'APPROVAL_REQUEST',
      entityId: request.id,
      summary: `Submitted ${subjectType} approval: ${summary}`,
      changes: {
        subjectType,
        subjectId,
        policyId: resolved.policyId,
        policyName: resolved.policyName,
        stages: resolved.stages.length,
      },
    },
    tx
  );

  const firstStageRoles = resolved.stages[0]?.approverRoles || [];
  await notifyRoles({
    organizationId,
    roles: firstStageRoles,
    excludeUserIds: [requestedById, requestedForId],
    type: 'ACTION',
    title: `New ${subjectType} Approval Needed`,
    message: summary,
    link: '/approvals',
    client: tx,
  });

  return tx.approvalRequest.findUnique({
    where: { id: request.id },
    include: APPROVAL_INCLUDE,
  });
}

export async function listApprovals({ organizationId, user, scope = 'inbox', status, subjectType, search = '' }) {
  const where = { organizationId };
  if (status) where.status = status;
  if (subjectType) where.subjectType = subjectType;

  if (scope === 'requests') {
    where.OR = [{ requestedById: user.id }, { requestedForId: user.id }];
  } else if (scope === 'inbox') {
    where.status = 'PENDING';
  } else if (scope === 'fulfillment') {
    where.OR = [
      { status: 'APPROVED', subjectType: { in: ['PROCUREMENT', 'DISPOSAL'] } },
      { status: 'PENDING', subjectType: 'RETURN' },
    ];
  }

  const rows = await prisma.approvalRequest.findMany({
    where,
    include: APPROVAL_INCLUDE,
    orderBy: { createdAt: 'desc' },
    take: 500,
  });

  let rowsOut = rows;
  if (scope === 'inbox') {
    rowsOut = rows.filter((request) => presentRequest(request, user).canDecide);
  } else if (scope === 'fulfillment') {
    rowsOut = rows.filter((request) => {
      const p = presentRequest(request, user);
      return p.canReceiveProcurement || p.canProcessDisposal || p.canInspectReturn;
    });
  } else if (scope === 'all' && !canManagePolicies(user)) {
    rowsOut = rows.filter((request) => canReadRequest(user, request));
  }

  if (search.trim()) {
    const q = search.trim().toLowerCase();
    rowsOut = rowsOut.filter((request) => {
      const haystack = [
        request.summary,
        request.asset?.assetCode,
        request.asset?.name,
        request.requestedBy?.name,
        request.requestedFor?.name,
        request.subjectType,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }

  return {
    requests: rowsOut.map((request) => presentRequest(request, user)),
    total: rowsOut.length,
  };
}

export async function getApproval({ organizationId, user, requestId }) {
  const request = await prisma.approvalRequest.findFirst({
    where: { id: requestId, organizationId },
    include: APPROVAL_INCLUDE,
  });
  if (!request) throw httpError(404, 'Approval request not found');
  if (!canReadRequest(user, request)) {
    throw httpError(403, 'You do not have access to this approval request');
  }
  return presentRequest(request, user);
}

export async function pendingApprovalCount({ organizationId, user }) {
  const rows = await prisma.approvalRequest.findMany({
    where: { organizationId, status: { in: ['PENDING', 'APPROVED'] } },
    include: APPROVAL_INCLUDE,
    take: 500,
  });
  return rows.filter((request) => {
    const p = presentRequest(request, user);
    return p.canDecide || p.canReceiveProcurement || p.canProcessDisposal || p.canInspectReturn;
  }).length;
}

export async function decideApproval({ organizationId, user, requestId, decision, comment = null, ipAddress = null }) {
  if (!['APPROVE', 'REJECT'].includes(decision)) {
    throw httpError(400, 'Decision must be APPROVE or REJECT');
  }

  return withTransaction(organizationId, async (tx) => {
    await tx.$queryRaw`
      SELECT "id" FROM "ApprovalRequest"
      WHERE "id" = ${requestId} AND "organizationId" = ${organizationId}
      FOR UPDATE
    `;

    const request = await tx.approvalRequest.findFirst({
      where: { id: requestId, organizationId },
      include: APPROVAL_INCLUDE,
    });
    if (!request) throw httpError(404, 'Approval request not found');
    if (request.status !== 'PENDING') {
      throw httpError(400, `This request is already ${request.status.toLowerCase()}`);
    }

    const stage = request.stages.find((item) => item.sequence === request.currentSequence);
    if (!stage || stage.status !== 'IN_REVIEW') {
      throw httpError(409, 'The current approval stage is not open for decisions');
    }

    const eligibility = evaluateDecisionEligibility(user, request, stage);
    if (!eligibility.ok) throw httpError(403, eligibility.reason);

    const alreadyDecided = stage.decisions.some((item) => item.actorId === user.id);
    if (alreadyDecided) throw httpError(409, 'You have already decided on this stage');

    const now = new Date();

    await tx.approvalDecision.create({
      data: {
        organizationId,
        requestId: request.id,
        stageId: stage.id,
        actorId: user.id,
        decision,
        comment: comment || null,
      },
    });

    if (decision === 'REJECT') {
      await tx.approvalStageInstance.update({
        where: { id: stage.id },
        data: { status: 'REJECTED', completedAt: now },
      });
      await tx.approvalRequest.update({
        where: { id: request.id },
        data: {
          status: 'REJECTED',
          decisionComment: comment || null,
          completedAt: now,
          version: { increment: 1 },
        },
      });

      await revertRejectedSubject(tx, request, user.id);

      await recordAudit(
        {
          organizationId,
          actorId: user.id,
          action: 'APPROVAL_REJECTED',
          entityType: 'APPROVAL_REQUEST',
          entityId: request.id,
          summary: `Rejected ${request.subjectType} approval: ${request.summary}`,
          changes: { stage: stage.sequence, comment: comment || null },
          ipAddress,
        },
        tx
      );

      await notifyUsers({
        organizationId,
        userIds: [request.requestedById, request.requestedForId],
        type: 'WARNING',
        title: `${request.subjectType} Request Rejected`,
        message: `${request.summary}${comment ? ` — ${comment}` : ''}`,
        link: '/approvals',
        client: tx,
      });
    } else {
      const approvalCount = stage.approvalCount + 1;
      const required = stage.mode === 'ALL' ? Math.max(1, stage.requiredApprovals) : 1;

      if (approvalCount < required) {
        await tx.approvalStageInstance.update({
          where: { id: stage.id },
          data: { approvalCount },
        });
        await tx.approvalRequest.update({
          where: { id: request.id },
          data: { version: { increment: 1 } },
        });

        await recordAudit(
          {
            organizationId,
            actorId: user.id,
            action: 'APPROVAL_STAGE_PROGRESS',
            entityType: 'APPROVAL_REQUEST',
            entityId: request.id,
            summary: `Approved stage ${stage.sequence} (${approvalCount}/${required}) for ${request.summary}`,
            changes: { stage: stage.sequence, approvalCount, required },
            ipAddress,
          },
          tx
        );
      } else {
        await tx.approvalStageInstance.update({
          where: { id: stage.id },
          data: { status: 'APPROVED', approvalCount, completedAt: now },
        });

        const nextStage = request.stages.find(
          (item) => item.sequence > stage.sequence && item.status === 'PENDING'
        );

        if (nextStage) {
          await tx.approvalStageInstance.update({
            where: { id: nextStage.id },
            data: { status: 'IN_REVIEW', startedAt: now },
          });
          await tx.approvalRequest.update({
            where: { id: request.id },
            data: { currentSequence: nextStage.sequence, version: { increment: 1 } },
          });

          await recordAudit(
            {
              organizationId,
              actorId: user.id,
              action: 'APPROVAL_STAGE_APPROVED',
              entityType: 'APPROVAL_REQUEST',
              entityId: request.id,
              summary: `Stage ${stage.sequence} approved; moved to ${nextStage.name}`,
              changes: { fromStage: stage.sequence, toStage: nextStage.sequence },
              ipAddress,
            },
            tx
          );

          await notifyRoles({
            organizationId,
            roles: nextStage.approverRoles,
            excludeUserIds: [request.requestedById, request.requestedForId, user.id],
            type: 'ACTION',
            title: `${request.subjectType} Awaiting ${nextStage.name}`,
            message: request.summary,
            link: '/approvals',
            client: tx,
          });
        } else {
          if (TWO_PHASE_SUBJECTS.has(request.subjectType)) {
            await tx.approvalRequest.update({
              where: { id: request.id },
              data: { status: 'APPROVED', version: { increment: 1 } },
            });

            await recordAudit(
              {
                organizationId,
                actorId: user.id,
                action: 'APPROVAL_READY_FOR_FULFILLMENT',
                entityType: 'APPROVAL_REQUEST',
                entityId: request.id,
                summary: `Approved ${request.subjectType}; awaiting ${
                  request.subjectType === 'PROCUREMENT' ? 'Finance goods receipt' : 'IT disposal processing'
                }: ${request.summary}`,
                changes: { stages: request.stages.length, nextStatus: 'APPROVED' },
                ipAddress,
              },
              tx
            );

            await notifyRoles({
              organizationId,
              roles: [request.subjectType === 'PROCUREMENT' ? 'FINANCE' : 'IT'],
              excludeUserIds: [user.id],
              type: 'ACTION',
              title: `${request.subjectType} Ready to Fulfill`,
              message: request.summary,
              link: '/approvals',
              client: tx,
            });
            await notifyUsers({
              organizationId,
              userIds: [request.requestedById, request.requestedForId],
              type: 'SUCCESS',
              title: `${request.subjectType} Approved`,
              message: `${request.summary} is approved and queued for fulfillment.`,
              link: '/approvals',
              client: tx,
            });
          } else {
            await tx.approvalRequest.update({
              where: { id: request.id },
              data: { status: 'APPROVED', version: { increment: 1 } },
            });

            await executeApprovedSubject(tx, request, user.id);

            await tx.approvalRequest.update({
              where: { id: request.id },
              data: { status: 'EXECUTED', completedAt: now, version: { increment: 1 } },
            });

            await recordAudit(
              {
                organizationId,
                actorId: user.id,
                action: 'APPROVAL_EXECUTED',
                entityType: 'APPROVAL_REQUEST',
                entityId: request.id,
                summary: `Approved and executed ${request.subjectType}: ${request.summary}`,
                changes: { stages: request.stages.length },
                ipAddress,
              },
              tx
            );

            await notifyUsers({
              organizationId,
              userIds: [request.requestedById, request.requestedForId],
              type: 'SUCCESS',
              title: `${request.subjectType} Executed`,
              message: request.summary,
              link: '/approvals',
              client: tx,
            });
          }
        }
      }
    }

    return tx.approvalRequest.findFirst({
      where: { id: request.id, organizationId },
      include: APPROVAL_INCLUDE,
    });
  });
}

export async function cancelApproval({ organizationId, user, requestId, reason = null, ipAddress = null }) {
  return withTransaction(organizationId, async (tx) => {
    await tx.$queryRaw`
      SELECT "id" FROM "ApprovalRequest"
      WHERE "id" = ${requestId} AND "organizationId" = ${organizationId}
      FOR UPDATE
    `;

    const request = await tx.approvalRequest.findFirst({
      where: { id: requestId, organizationId },
      include: APPROVAL_INCLUDE,
    });
    if (!request) throw httpError(404, 'Approval request not found');

    const canCancel = request.requestedById === user.id || canManagePolicies(user);
    if (!canCancel) {
      throw httpError(403, 'Only the requester or an approval administrator can cancel this request');
    }
    if (request.status !== 'PENDING') {
      throw httpError(400, `This request is already ${request.status.toLowerCase()}`);
    }

    const now = new Date();
    await tx.approvalStageInstance.updateMany({
      where: { requestId: request.id, status: { in: ['PENDING', 'IN_REVIEW'] } },
      data: { status: 'SKIPPED', completedAt: now },
    });
    await tx.approvalRequest.update({
      where: { id: request.id },
      data: {
        status: 'CANCELLED',
        decisionComment: reason || null,
        completedAt: now,
        version: { increment: 1 },
      },
    });

    await revertRejectedSubject(tx, request, user.id);

    await recordAudit(
      {
        organizationId,
        actorId: user.id,
        action: 'APPROVAL_CANCELLED',
        entityType: 'APPROVAL_REQUEST',
        entityId: request.id,
        summary: `Cancelled ${request.subjectType} approval: ${request.summary}`,
        changes: { reason: reason || null },
        ipAddress,
      },
      tx
    );

    return tx.approvalRequest.findFirst({
      where: { id: request.id, organizationId },
      include: APPROVAL_INCLUDE,
    });
  });
}

export async function receiveProcurement({ organizationId, user, requestId, fulfillment = {}, ipAddress = null }) {
  if (!['FINANCE', 'ADMIN'].includes(user?.role)) {
    throw httpError(403, 'Only Finance or Admin can receive approved procurement requests');
  }

  return withTransaction(organizationId, async (tx) => {
    await tx.$queryRaw`
      SELECT "id" FROM "ApprovalRequest"
      WHERE "id" = ${requestId} AND "organizationId" = ${organizationId}
      FOR UPDATE
    `;

    const request = await tx.approvalRequest.findFirst({
      where: { id: requestId, organizationId },
      include: APPROVAL_INCLUDE,
    });
    if (!request) throw httpError(404, 'Approval request not found');
    if (request.subjectType !== 'PROCUREMENT') {
      throw httpError(400, 'This request is not a procurement request');
    }
    if (request.status !== 'APPROVED') {
      throw httpError(400, `Procurement must be approved before receiving (current: ${request.status})`);
    }

    const result = await executeApprovedSubject(tx, request, user.id, fulfillment);
    const createdCodes = (result.assets || []).map((a) => a.assetCode);

    await tx.approvalRequest.update({
      where: { id: request.id },
      data: {
        status: 'EXECUTED',
        completedAt: new Date(),
        version: { increment: 1 },
        payload: {
          ...(request.payload && typeof request.payload === 'object' ? request.payload : {}),
          received: {
            poNumber: fulfillment.poNumber || null,
            invoiceNumber: fulfillment.invoiceNumber || null,
            actualUnitCost: fulfillment.actualUnitCost ?? null,
            receivedBy: user.name,
            receivedAt: new Date().toISOString(),
            assetCodes: createdCodes,
          },
        },
      },
    });

    if (result.recoveryClaim) {
      await notifyRoles({
        organizationId,
        roles: ['HR', 'FINANCE'],
        excludeUserIds: [user.id],
        type: 'WARNING',
        title: 'Recovery Claim Logged on Return',
        message: `${result.asset?.assetCode || 'Asset'}: ${result.recoveryClaim.description}`,
        link: '/people',
        client: tx,
      });
      if (result.recoveryClaim.userId) {
        await notifyUsers({
          organizationId,
          userIds: [result.recoveryClaim.userId],
          type: 'WARNING',
          title: 'Asset Return Recovery Claim',
          message: `A recovery claim was logged on ${result.asset?.assetCode || 'your returned asset'}.`,
          link: '/my-workspace',
          client: tx,
        });
      }
    } else {
      await notifyUsers({
        organizationId,
        userIds: [request.requestedById, request.requestedForId],
        type: 'SUCCESS',
        title: 'Return Inspection Completed',
        message: `${result.asset?.assetCode || 'Asset'} returned cleanly to stock.`,
        link: '/approvals',
        client: tx,
      });
    }

    const updated = await tx.approvalRequest.findFirst({
      where: { id: request.id, organizationId },
      include: APPROVAL_INCLUDE,
    });

    return { request: presentRequest(updated, user), assets: result.assets || [] };
  });
}

export async function processDisposal({ organizationId, user, requestId, fulfillment = {}, ipAddress = null }) {
  if (!['IT', 'ADMIN'].includes(user?.role)) {
    throw httpError(403, 'Only IT or Admin can process approved disposals');
  }

  return withTransaction(organizationId, async (tx) => {
    await tx.$queryRaw`
      SELECT "id" FROM "ApprovalRequest"
      WHERE "id" = ${requestId} AND "organizationId" = ${organizationId}
      FOR UPDATE
    `;

    const request = await tx.approvalRequest.findFirst({
      where: { id: requestId, organizationId },
      include: APPROVAL_INCLUDE,
    });
    if (!request) throw httpError(404, 'Approval request not found');
    if (request.subjectType !== 'DISPOSAL') {
      throw httpError(400, 'This request is not a disposal request');
    }
    if (request.status !== 'APPROVED') {
      throw httpError(400, `Disposal must be approved before processing (current: ${request.status})`);
    }

    const result = await executeApprovedSubject(tx, request, user.id, fulfillment);

    await tx.approvalRequest.update({
      where: { id: request.id },
      data: {
        status: 'EXECUTED',
        completedAt: new Date(),
        version: { increment: 1 },
        payload: {
          ...(request.payload && typeof request.payload === 'object' ? request.payload : {}),
          disposalExecution: {
            vendor: fulfillment.vendor || null,
            certificateRef: fulfillment.certificateRef || null,
            salvageValue: fulfillment.salvageValue ?? null,
            processedBy: user.name,
            processedAt: new Date().toISOString(),
          },
        },
      },
    });

    if (result.recoveryClaim) {
      await notifyRoles({
        organizationId,
        roles: ['HR', 'FINANCE'],
        excludeUserIds: [user.id],
        type: 'WARNING',
        title: 'Recovery Claim Logged on Return',
        message: `${result.asset?.assetCode || 'Asset'}: ${result.recoveryClaim.description}`,
        link: '/people',
        client: tx,
      });
      if (result.recoveryClaim.userId) {
        await notifyUsers({
          organizationId,
          userIds: [result.recoveryClaim.userId],
          type: 'WARNING',
          title: 'Asset Return Recovery Claim',
          message: `A recovery claim was logged on ${result.asset?.assetCode || 'your returned asset'}.`,
          link: '/my-workspace',
          client: tx,
        });
      }
    } else {
      await notifyUsers({
        organizationId,
        userIds: [request.requestedById, request.requestedForId],
        type: 'SUCCESS',
        title: 'Return Inspection Completed',
        message: `${result.asset?.assetCode || 'Asset'} returned cleanly to stock.`,
        link: '/approvals',
        client: tx,
      });
    }

    const updated = await tx.approvalRequest.findFirst({
      where: { id: request.id, organizationId },
      include: APPROVAL_INCLUDE,
    });

    return { request: presentRequest(updated, user), asset: result.asset };
  });
}

export async function inspectReturn({ organizationId, user, requestId, inspection = {}, ipAddress = null }) {
  if (!['IT', 'ADMIN'].includes(user?.role)) {
    throw httpError(403, 'Only IT or Admin can inspect and take custody of returned assets');
  }

  return withTransaction(organizationId, async (tx) => {
    await tx.$queryRaw`
      SELECT "id" FROM "ApprovalRequest"
      WHERE "id" = ${requestId} AND "organizationId" = ${organizationId}
      FOR UPDATE
    `;

    const request = await tx.approvalRequest.findFirst({
      where: { id: requestId, organizationId },
      include: APPROVAL_INCLUDE,
    });
    if (!request) throw httpError(404, 'Approval request not found');
    if (request.subjectType !== 'RETURN') {
      throw httpError(400, 'This request is not a return request');
    }
    if (request.status !== 'PENDING' && request.status !== 'APPROVED') {
      throw httpError(400, `This return request is already ${request.status.toLowerCase()}`);
    }

    const now = new Date();
    const activeStage = request.stages.find((s) => s.status === 'IN_REVIEW' || s.status === 'PENDING');
    if (activeStage) {
      await tx.approvalStageInstance.updateMany({
        where: { requestId: request.id, status: { in: ['PENDING', 'IN_REVIEW'] } },
        data: { status: 'APPROVED', approvalCount: 1, completedAt: now },
      });
    }

    const result = await executeApprovedSubject(tx, request, user.id, inspection);

    await tx.approvalRequest.update({
      where: { id: request.id },
      data: {
        status: 'EXECUTED',
        completedAt: now,
        version: { increment: 1 },
        payload: {
          ...(request.payload && typeof request.payload === 'object' ? request.payload : {}),
          inspection: {
            coreAssetPresent: inspection.coreAssetPresent !== false,
            condition: inspection.condition || 'GOOD',
            missingAccessories: inspection.missingAccessories || [],
            damageOrShortageAmount: Number(inspection.damageOrShortageAmount || 0),
            recoveryClaimId: result.recoveryClaim?.id || null,
            inspectedBy: user.name,
            inspectedAt: now.toISOString(),
          },
        },
      },
    });

    if (result.recoveryClaim) {
      await notifyRoles({
        organizationId,
        roles: ['HR', 'FINANCE'],
        excludeUserIds: [user.id],
        type: 'WARNING',
        title: 'Recovery Claim Logged on Return',
        message: `${result.asset?.assetCode || 'Asset'}: ${result.recoveryClaim.description}`,
        link: '/people',
        client: tx,
      });
      if (result.recoveryClaim.userId) {
        await notifyUsers({
          organizationId,
          userIds: [result.recoveryClaim.userId],
          type: 'WARNING',
          title: 'Asset Return Recovery Claim',
          message: `A recovery claim was logged on ${result.asset?.assetCode || 'your returned asset'}.`,
          link: '/my-workspace',
          client: tx,
        });
      }
    } else {
      await notifyUsers({
        organizationId,
        userIds: [request.requestedById, request.requestedForId],
        type: 'SUCCESS',
        title: 'Return Inspection Completed',
        message: `${result.asset?.assetCode || 'Asset'} returned cleanly to stock.`,
        link: '/approvals',
        client: tx,
      });
    }

    const updated = await tx.approvalRequest.findFirst({
      where: { id: request.id, organizationId },
      include: APPROVAL_INCLUDE,
    });

    return {
      request: presentRequest(updated, user),
      asset: result.asset,
      recoveryClaim: result.recoveryClaim || null,
    };
  });
}

export async function settleRecoveryClaim({ organizationId, user, claimId, resolution, settledAmount, settlementNotes, ipAddress = null }) {
  if (!['HR', 'FINANCE', 'MANAGER', 'ADMIN'].includes(user?.role)) {
    throw httpError(403, 'Only HR, Finance, Manager, or Admin can settle recovery claims');
  }

  return withTransaction(organizationId, async (tx) => {
    const claim = await tx.recoveryClaim.findFirst({
      where: { id: claimId, organizationId },
      include: {
        asset: { select: { assetCode: true, name: true } },
        user: { select: { id: true, name: true } },
      },
    });
    if (!claim) throw httpError(404, 'Recovery claim not found');
    if (claim.status !== 'PENDING_SETTLEMENT') {
      throw httpError(400, `Claim is already settled (${claim.status})`);
    }

    const updated = await tx.recoveryClaim.update({
      where: { id: claim.id },
      data: {
        status: resolution,
        settledAmount: resolution === 'WAIVED' ? 0 : settledAmount ?? claim.estimatedAmount,
        settlementNotes: settlementNotes || null,
        settledById: user.id,
        settledAt: new Date(),
      },
      include: {
        asset: { select: { assetCode: true, name: true } },
        settledBy: { select: { name: true, role: true } },
      },
    });

    await recordAudit(
      {
        organizationId,
        actorId: user.id,
        action: 'RECOVERY_CLAIM_SETTLED',
        entityType: 'USER',
        entityId: claim.userId || claim.assetId,
        summary: `Settled ${claim.claimType} for ${claim.asset?.assetCode} (${resolution}) · Amount ${updated.settledAmount}`,
        changes: { claimId: claim.id, resolution, settledAmount: Number(updated.settledAmount) },
        ipAddress,
      },
      tx
    );

    return updated;
  });
}

export { canReadRequest, canManagePolicies };
