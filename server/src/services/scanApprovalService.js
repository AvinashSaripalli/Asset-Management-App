import { PrismaClient } from '@prisma/client';
import { verifyQrToken } from './qrCodeService.js';
import { env } from '../config/env.js';

const prisma = new PrismaClient();

/** Map QR "action" string → Prisma ApprovalSubjectType */
const ACTION_SUBJECT_MAP = {
  procure: 'PROCUREMENT',
  return_: 'RETURN',   // avoid conflict with built-in return
  repair: 'REPAIR',
  dispose: 'DISPOSAL',
};

/**
 * Find the active ApprovalPolicy that matches the subjectType and amount.
 * The policy's conditions.maxAmount is used as the threshold.
 */
async function findPolicy(subjectType, amount) {
  const amountNum = Number(amount) || 0;
  const policies = await prisma.approvalPolicy.findMany({
    where: { subjectType, isActive: true },
  });

  let chosen = null;
  for (const p of policies) {
    const cond = JSON.parse(p.conditions || '{}');
    const max = cond.maxAmount ?? Infinity;
    if (amountNum <= max) {
      // keep the most restrictive (smallest maxAmount)
      if (!chosen || max < Number(JSON.parse(chosen.conditions || '{}').maxAmount ?? Infinity)) {
        chosen = p;
      }
    }
  }
  return chosen;
}

/**
 * Main entry point – called from the /api/scan/start route.
 * 1️⃣ Verify the QR token
 * 2️⃣ Resolve subject type & amount
 * 3️⃣ Pick the matching policy
 * 4️⃣ Create an ApprovalRequest + first stage (auto‑approved if under threshold)
 */
export async function startApprovalFromQr(token) {
  let payload;
  try {
    payload = verifyQrToken(token);
  } catch (e) {
    throw new Error('Invalid or expired QR token');
  }

  const { assetId, action, amount } = payload;
  // Normalise action key (the map may have return_).
  const normalizedAction = action === 'return' ? 'return_' : action;
  const subjectType = ACTION_SUBJECT_MAP[normalizedAction];
  if (!subjectType) {
    throw new Error(`Unknown QR action: ${action}`);
  }

  const policy = await findPolicy(subjectType, Number(amount));
  if (!policy) {
    throw new Error(`No approval policy for ${subjectType} with amount ${amount}`);
  }

  // System user (created by seed)
  const systemUser = await prisma.user.findUnique({
    where: { email: 'scan@local.asset' },
  });
  if (!systemUser) throw new Error('System user not seeded');

  // ----- Create ApprovalRequest -------------------------------------------------
  const request = await prisma.approvalRequest.create({
    data: {
      organizationId: payload.organizationId || 'org-demo',
      subjectType,
      subjectId: assetId,
      amount: Number(amount) || undefined,
      currency: 'INR',
      requestedById: systemUser.id,
      requestedForId: undefined,
      summary: `Auto‑created from QR scan – ${action} of asset ${assetId}`,
      payload: JSON.stringify({ qrTokenId: token, originalAmount: amount }),
      status: 'PENDING',
    },
  });

  // ----- Create first stage instance -------------------------------------------
  const conditions = JSON.parse(policy.conditions || '{}');
  const approverRoles = conditions.approverRoles ?? [];
  const maxAmount = conditions.maxAmount ?? Infinity;

  const autoApprove = Number(amount) <= Number(maxAmount);

  const stage = await prisma.approvalStageInstance.create({
    data: {
      organizationId: policy.organizationId,
      requestId: request.id,
      sequence: 1,
      name: policy.name,
      mode: 'ANY',
      approverRoles,
      requiredApprovals: autoApprove ? 0 : 1,
      status: autoApprove ? 'APPROVED' : 'PENDING',
      approvalCount: autoApprove ? 0 : 0,
      startedAt: autoApprove ? new Date() : null,
      completedAt: autoApprove ? new Date() : null,
    },
  });

  // If auto‑approved, record a decision so the workflow can move forward.
  if (autoApprove) {
    await prisma.approvalDecision.create({
      data: {
        organizationId: policy.organizationId,
        requestId: request.id,
        stageId: stage.id,
        actorId: systemUser.id,
        decision: 'APPROVE',
        comment: 'Auto‑approved because amount ≤ policy max',
      },
    });
  }

  return { request, stage, policy, autoApprove };
}