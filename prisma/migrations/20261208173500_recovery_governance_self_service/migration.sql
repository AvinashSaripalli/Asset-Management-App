-- CreateEnum
CREATE TYPE "RecoveryClaimType" AS ENUM ('MISSING_ACCESSORY', 'DAMAGED_HARDWARE', 'MISSING_CORE_ASSET');

-- CreateEnum
CREATE TYPE "RecoveryClaimStatus" AS ENUM ('PENDING_SETTLEMENT', 'DEDUCTED_IN_FNF', 'PAID_REPLACED', 'WAIVED');

-- CreateEnum
CREATE TYPE "VendorSlaTier" AS ENUM ('GOLD', 'SILVER', 'STANDARD');

-- CreateEnum
CREATE TYPE "ContractType" AS ENUM ('AMC', 'WARRANTY', 'LEASE', 'SAAS_AGREEMENT', 'SUPPORT');

-- CreateEnum
CREATE TYPE "ContractStatus" AS ENUM ('ACTIVE', 'EXPIRING', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "LicenseType" AS ENUM ('PER_USER', 'PER_DEVICE', 'SITE', 'SUBSCRIPTION');

-- AlterEnum
ALTER TYPE "CustodyEventType" ADD VALUE IF NOT EXISTS 'ACKNOWLEDGED';

-- AlterTable
ALTER TABLE "Asset" ADD COLUMN IF NOT EXISTS "acknowledgedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "RecoveryClaim" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "userId" TEXT,
    "approvalRequestId" TEXT,
    "createdById" TEXT NOT NULL,
    "settledById" TEXT,
    "claimType" "RecoveryClaimType" NOT NULL,
    "missingItems" JSONB,
    "description" TEXT NOT NULL,
    "estimatedAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "settledAmount" DECIMAL(14,2),
    "status" "RecoveryClaimStatus" NOT NULL DEFAULT 'PENDING_SETTLEMENT',
    "settlementNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "settledAt" TIMESTAMP(3),

    CONSTRAINT "RecoveryClaim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Vendor" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "contactName" TEXT,
    "contactEmail" TEXT,
    "contactPhone" TEXT,
    "website" TEXT,
    "slaTier" "VendorSlaTier" NOT NULL DEFAULT 'STANDARD',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Vendor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VendorContract" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "contractNumber" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "contractType" "ContractType" NOT NULL DEFAULT 'AMC',
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "annualCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "autoRenew" BOOLEAN NOT NULL DEFAULT false,
    "noticeDays" INTEGER NOT NULL DEFAULT 30,
    "status" "ContractStatus" NOT NULL DEFAULT 'ACTIVE',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VendorContract_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SoftwareLicense" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "vendorId" TEXT,
    "contractId" TEXT,
    "name" TEXT NOT NULL,
    "publisher" TEXT,
    "licenseType" "LicenseType" NOT NULL DEFAULT 'PER_USER',
    "totalSeats" INTEGER NOT NULL DEFAULT 1,
    "costPerSeat" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "renewalDate" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SoftwareLicense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LicenseAssignment" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "licenseId" TEXT NOT NULL,
    "userId" TEXT,
    "assetId" TEXT,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),
    "notes" TEXT,

    CONSTRAINT "LicenseAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RecoveryClaim_organizationId_userId_status_idx" ON "RecoveryClaim"("organizationId", "userId", "status");
CREATE INDEX "RecoveryClaim_organizationId_assetId_idx" ON "RecoveryClaim"("organizationId", "assetId");

-- CreateIndex
CREATE UNIQUE INDEX "Vendor_organizationId_name_key" ON "Vendor"("organizationId", "name");
CREATE INDEX "Vendor_organizationId_idx" ON "Vendor"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "VendorContract_organizationId_contractNumber_key" ON "VendorContract"("organizationId", "contractNumber");
CREATE INDEX "VendorContract_organizationId_endDate_idx" ON "VendorContract"("organizationId", "endDate");

-- CreateIndex
CREATE INDEX "SoftwareLicense_organizationId_idx" ON "SoftwareLicense"("organizationId");

-- CreateIndex
CREATE INDEX "LicenseAssignment_organizationId_licenseId_idx" ON "LicenseAssignment"("organizationId", "licenseId");
CREATE INDEX "LicenseAssignment_userId_idx" ON "LicenseAssignment"("userId");

-- AddForeignKey
ALTER TABLE "RecoveryClaim" ADD CONSTRAINT "RecoveryClaim_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RecoveryClaim" ADD CONSTRAINT "RecoveryClaim_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RecoveryClaim" ADD CONSTRAINT "RecoveryClaim_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "RecoveryClaim" ADD CONSTRAINT "RecoveryClaim_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "RecoveryClaim" ADD CONSTRAINT "RecoveryClaim_settledById_fkey" FOREIGN KEY ("settledById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vendor" ADD CONSTRAINT "Vendor_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VendorContract" ADD CONSTRAINT "VendorContract_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VendorContract" ADD CONSTRAINT "VendorContract_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SoftwareLicense" ADD CONSTRAINT "SoftwareLicense_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SoftwareLicense" ADD CONSTRAINT "SoftwareLicense_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SoftwareLicense" ADD CONSTRAINT "SoftwareLicense_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "VendorContract"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LicenseAssignment" ADD CONSTRAINT "LicenseAssignment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LicenseAssignment" ADD CONSTRAINT "LicenseAssignment_licenseId_fkey" FOREIGN KEY ("licenseId") REFERENCES "SoftwareLicense"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LicenseAssignment" ADD CONSTRAINT "LicenseAssignment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "LicenseAssignment" ADD CONSTRAINT "LicenseAssignment_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
