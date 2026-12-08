-- Generic multi-level approval engine (Phase 1).
-- Requests snapshot their policy stages so later policy edits do not change
-- the routing of approvals already in flight.

ALTER TYPE "RepairStatus" ADD VALUE IF NOT EXISTS 'PENDING_APPROVAL';
ALTER TYPE "RepairStatus" ADD VALUE IF NOT EXISTS 'REJECTED';

CREATE TYPE "ApprovalSubjectType" AS ENUM ('RETURN', 'REPAIR', 'PROCUREMENT', 'DISPOSAL');
CREATE TYPE "ApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'EXECUTED');
CREATE TYPE "ApprovalStageStatus" AS ENUM ('PENDING', 'IN_REVIEW', 'APPROVED', 'REJECTED', 'SKIPPED');
CREATE TYPE "ApprovalDecisionType" AS ENUM ('APPROVE', 'REJECT');
CREATE TYPE "ApprovalStageMode" AS ENUM ('ANY', 'ALL');

CREATE TABLE "ApprovalPolicy" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "subjectType" "ApprovalSubjectType" NOT NULL,
  "priority" INTEGER NOT NULL DEFAULT 100,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "conditions" JSONB,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ApprovalPolicy_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ApprovalPolicyStage" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "policyId" TEXT NOT NULL,
  "sequence" INTEGER NOT NULL,
  "name" TEXT NOT NULL,
  "mode" "ApprovalStageMode" NOT NULL DEFAULT 'ANY',
  "approverRoles" "UserRole"[] DEFAULT ARRAY[]::"UserRole"[],
  "requiredApprovals" INTEGER NOT NULL DEFAULT 1,
  "maxAmount" DECIMAL(14,2),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ApprovalPolicyStage_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ApprovalRequest" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "subjectType" "ApprovalSubjectType" NOT NULL,
  "subjectId" TEXT NOT NULL,
  "assetId" TEXT,
  "policyId" TEXT,
  "status" "ApprovalStatus" NOT NULL DEFAULT 'PENDING',
  "currentSequence" INTEGER NOT NULL DEFAULT 1,
  "requestedById" TEXT NOT NULL,
  "requestedForId" TEXT,
  "amount" DECIMAL(14,2),
  "currency" TEXT NOT NULL DEFAULT 'INR',
  "summary" TEXT NOT NULL,
  "payload" JSONB,
  "decisionComment" TEXT,
  "version" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "ApprovalRequest_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ApprovalStageInstance" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "sequence" INTEGER NOT NULL,
  "name" TEXT NOT NULL,
  "mode" "ApprovalStageMode" NOT NULL DEFAULT 'ANY',
  "approverRoles" "UserRole"[] DEFAULT ARRAY[]::"UserRole"[],
  "requiredApprovals" INTEGER NOT NULL DEFAULT 1,
  "maxAmount" DECIMAL(14,2),
  "status" "ApprovalStageStatus" NOT NULL DEFAULT 'PENDING',
  "approvalCount" INTEGER NOT NULL DEFAULT 0,
  "startedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ApprovalStageInstance_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ApprovalDecision" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "stageId" TEXT NOT NULL,
  "actorId" TEXT NOT NULL,
  "decision" "ApprovalDecisionType" NOT NULL,
  "comment" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ApprovalDecision_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ApprovalPolicy_organizationId_name_key" ON "ApprovalPolicy"("organizationId", "name");
CREATE INDEX "ApprovalPolicy_organizationId_subjectType_isActive_idx" ON "ApprovalPolicy"("organizationId", "subjectType", "isActive");
CREATE UNIQUE INDEX "ApprovalPolicyStage_policyId_sequence_key" ON "ApprovalPolicyStage"("policyId", "sequence");
CREATE INDEX "ApprovalPolicyStage_organizationId_idx" ON "ApprovalPolicyStage"("organizationId");
CREATE INDEX "ApprovalRequest_organizationId_status_idx" ON "ApprovalRequest"("organizationId", "status");
CREATE INDEX "ApprovalRequest_organizationId_subjectType_subjectId_idx" ON "ApprovalRequest"("organizationId", "subjectType", "subjectId");
CREATE INDEX "ApprovalRequest_organizationId_requestedForId_idx" ON "ApprovalRequest"("organizationId", "requestedForId");
CREATE UNIQUE INDEX "ApprovalStageInstance_requestId_sequence_key" ON "ApprovalStageInstance"("requestId", "sequence");
CREATE INDEX "ApprovalStageInstance_organizationId_status_idx" ON "ApprovalStageInstance"("organizationId", "status");
CREATE UNIQUE INDEX "ApprovalDecision_stageId_actorId_key" ON "ApprovalDecision"("stageId", "actorId");
CREATE INDEX "ApprovalDecision_organizationId_requestId_idx" ON "ApprovalDecision"("organizationId", "requestId");

ALTER TABLE "ApprovalPolicy" ADD CONSTRAINT "ApprovalPolicy_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ApprovalPolicy" ADD CONSTRAINT "ApprovalPolicy_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ApprovalPolicyStage" ADD CONSTRAINT "ApprovalPolicyStage_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "ApprovalPolicy"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ApprovalRequest" ADD CONSTRAINT "ApprovalRequest_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ApprovalRequest" ADD CONSTRAINT "ApprovalRequest_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ApprovalRequest" ADD CONSTRAINT "ApprovalRequest_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "ApprovalPolicy"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ApprovalRequest" ADD CONSTRAINT "ApprovalRequest_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ApprovalRequest" ADD CONSTRAINT "ApprovalRequest_requestedForId_fkey" FOREIGN KEY ("requestedForId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ApprovalStageInstance" ADD CONSTRAINT "ApprovalStageInstance_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ApprovalStageInstance" ADD CONSTRAINT "ApprovalStageInstance_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ApprovalRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ApprovalDecision" ADD CONSTRAINT "ApprovalDecision_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ApprovalDecision" ADD CONSTRAINT "ApprovalDecision_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ApprovalRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ApprovalDecision" ADD CONSTRAINT "ApprovalDecision_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "ApprovalStageInstance"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ApprovalDecision" ADD CONSTRAINT "ApprovalDecision_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
