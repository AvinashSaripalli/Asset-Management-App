import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { runWithTenant } from '../src/config/tenantContext.js';
import { withTransaction } from '../src/config/tenant.js';
import { createApprovalRequest, decideApproval, listApprovals, getApproval } from '../src/services/approvalService.js';

const owner = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });
const suffix = Date.now().toString(36);
const ids = {};

const APPROVAL_PERMISSIONS = ['approval:read', 'approval:decide', 'approval-policy:manage'];

async function cleanup() {
  if (!ids.org) return;
  const orgId = ids.org;
  await owner.approvalDecision.deleteMany({ where: { organizationId: orgId } });
  await owner.approvalStageInstance.deleteMany({ where: { organizationId: orgId } });
  await owner.approvalRequest.deleteMany({ where: { organizationId: orgId } });
  await owner.approvalPolicyStage.deleteMany({ where: { organizationId: orgId } });
  await owner.approvalPolicy.deleteMany({ where: { organizationId: orgId } });
  await owner.custodyEvent.deleteMany({ where: { organizationId: orgId } });
  await owner.repairTicket.deleteMany({ where: { organizationId: orgId } });
  await owner.asset.deleteMany({ where: { organizationId: orgId } });
  await owner.auditLog.deleteMany({ where: { organizationId: orgId } });
  await owner.auditChain.deleteMany({ where: { organizationId: orgId } });
  await owner.session.deleteMany({ where: { organizationId: orgId } });
  await owner.user.deleteMany({ where: { organizationId: orgId } });
  await owner.organization.delete({ where: { id: orgId } });
}

try {
  const org = await owner.organization.create({ data: { name: `Approval Smoke ${suffix}`, slug: `approval-smoke-${suffix}` } });
  ids.org = org.id;

  const requester = await owner.user.create({
    data: {
      organizationId: org.id,
      name: 'Smoke Requester',
      email: `smoke-requester-${suffix}@example.com`,
      role: 'HR',
      isOperator: true,
      password: 'x',
    },
  });
  const approver = await owner.user.create({
    data: {
      organizationId: org.id,
      name: 'Smoke Manager',
      email: `smoke-manager-${suffix}@example.com`,
      role: 'MANAGER',
      isOperator: true,
      password: 'x',
    },
  });
  const itApprover = await owner.user.create({
    data: {
      organizationId: org.id,
      name: 'Smoke IT',
      email: `smoke-it-${suffix}@example.com`,
      role: 'IT',
      isOperator: true,
      password: 'x',
    },
  });
  const beneficiary = await owner.user.create({
    data: {
      organizationId: org.id,
      name: 'Smoke Beneficiary',
      email: `smoke-beneficiary-${suffix}@example.com`,
      role: 'EMPLOYEE',
      isOperator: false,
      password: 'x',
    },
  });
  const category = await owner.category.create({
    data: { organizationId: org.id, name: 'Smoke Category', code: `SMK-${suffix}` },
  });
  const asset = await owner.asset.create({
    data: {
      organizationId: org.id,
      assetCode: `SMK-${suffix}`,
      name: 'Smoke Laptop',
      categoryId: category.id,
      status: 'ASSIGNED',
      assignedToId: beneficiary.id,
      currency: 'INR',
    },
  });

  await owner.approvalPolicy.create({
    data: {
      organizationId: org.id,
      name: 'Smoke Two Stage Return',
      subjectType: 'RETURN',
      priority: 1,
      stages: {
        create: [
          {
            organizationId: org.id,
            sequence: 1,
            name: 'Manager review',
            mode: 'ANY',
            approverRoles: ['MANAGER'],
            requiredApprovals: 1,
          },
          {
            organizationId: org.id,
            sequence: 2,
            name: 'IT review',
            mode: 'ANY',
            approverRoles: ['IT'],
            requiredApprovals: 1,
          },
        ],
      },
    },
  });

  let created;
  await runWithTenant(
    { actorOrgId: org.id, activeOrgId: org.id, userId: requester.id, isMsp: false },
    async () => {
      created = await withTransaction(org.id, (tx) =>
        createApprovalRequest(tx, {
          organizationId: org.id,
          subjectType: 'RETURN',
          subjectId: asset.id,
          assetId: asset.id,
          requestedById: requester.id,
          requestedForId: beneficiary.id,
          amount: 0,
          currency: 'INR',
          summary: 'Smoke return approval',
          payload: { assetId: asset.id, condition: 'GOOD', notes: 'smoke' },
          context: { categoryId: category.id },
        })
      );

      const inbox = await listApprovals({
        organizationId: org.id,
        user: { id: approver.id, role: 'MANAGER', permissions: APPROVAL_PERMISSIONS },
        scope: 'inbox',
      });
      assert.equal(inbox.total, 1, 'manager inbox should contain the pending return');
    }
  );

  assert.equal(created.status, 'PENDING');
  assert.equal(created.stages.length, 2);
  assert.equal(created.stages[0].status, 'IN_REVIEW');

  const afterManager = await decideApproval({
    organizationId: org.id,
    user: { id: approver.id, role: 'MANAGER', permissions: APPROVAL_PERMISSIONS },
    requestId: created.id,
    decision: 'APPROVE',
    comment: 'manager ok',
  });
  assert.equal(afterManager.status, 'PENDING');
  assert.equal(afterManager.currentSequence, 2);
  assert.equal(afterManager.stages[1].status, 'IN_REVIEW');

  const afterIt = await decideApproval({
    organizationId: org.id,
    user: { id: itApprover.id, role: 'IT', permissions: APPROVAL_PERMISSIONS },
    requestId: created.id,
    decision: 'APPROVE',
    comment: 'it ok',
  });
  assert.equal(afterIt.status, 'EXECUTED');

  const returnedAsset = await owner.asset.findUnique({ where: { id: asset.id } });
  assert.equal(returnedAsset.status, 'AVAILABLE');
  assert.equal(returnedAsset.assignedToId, null);

  const auditActions = await owner.auditLog.findMany({ where: { organizationId: org.id }, orderBy: { seq: 'asc' } });
  const actions = auditActions.map((entry) => entry.action);
  for (const expected of ['APPROVAL_SUBMITTED', 'APPROVAL_STAGE_APPROVED', 'APPROVAL_EXECUTED', 'ASSET_RETURNED']) {
    assert.ok(actions.includes(expected), `audit should include ${expected}; got ${actions.join(', ')}`);
  }

  const secondAsset = await owner.asset.create({
    data: {
      organizationId: org.id,
      assetCode: `SMK2-${suffix}`,
      name: 'Smoke Monitor',
      categoryId: category.id,
      status: 'ASSIGNED',
      assignedToId: beneficiary.id,
      currency: 'INR',
    },
  });

  let selfApprovalRequest;
  const selfSubmitted = await withTransaction(org.id, (tx) =>
    createApprovalRequest(tx, {
      organizationId: org.id,
      subjectType: 'RETURN',
      subjectId: secondAsset.id,
      assetId: secondAsset.id,
      requestedById: approver.id,
      requestedForId: beneficiary.id,
      amount: 0,
      currency: 'INR',
      summary: 'Smoke self approval attempt',
      payload: { assetId: secondAsset.id, condition: 'GOOD' },
      context: { categoryId: category.id },
    })
  );
  selfApprovalRequest = selfSubmitted;

  let selfBlocked = false;
  try {
    await decideApproval({
      organizationId: org.id,
      user: { id: approver.id, role: 'MANAGER', permissions: APPROVAL_PERMISSIONS },
      requestId: selfApprovalRequest.id,
      decision: 'APPROVE',
    });
  } catch (error) {
    selfBlocked = error.statusCode === 403 && /own request/i.test(error.message);
  }
  assert.equal(selfBlocked, true, 'requester must not approve their own request');

  let detail;
  await runWithTenant(
    { actorOrgId: org.id, activeOrgId: org.id, userId: itApprover.id, isMsp: false },
    async () => {
      detail = await getApproval({
        organizationId: org.id,
        user: { id: itApprover.id, role: 'IT', permissions: APPROVAL_PERMISSIONS },
        requestId: created.id,
      });
    }
  );
  assert.equal(detail.status, 'EXECUTED');

  console.log('approval smoke: PASS');
  console.log(JSON.stringify({ requestId: created.id, auditActions: actions }, null, 2));
} finally {
  await cleanup();
  await owner.$disconnect();
}
