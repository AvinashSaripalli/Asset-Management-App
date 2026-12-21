-- CreateEnum
CREATE TYPE "AgentDeviceStatus" AS ENUM ('ACTIVE', 'REVOKED');

-- CreateTable
CREATE TABLE "AgentEnrollmentToken" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT,
    "tokenHash" TEXT NOT NULL,
    "createdById" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "usedByDeviceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentEnrollmentToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentDevice" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "assetId" TEXT,
    "deviceKeyHash" TEXT NOT NULL,
    "hostname" TEXT,
    "domain" TEXT,
    "serialNumber" TEXT,
    "smbiosUuid" TEXT,
    "manufacturer" TEXT,
    "model" TEXT,
    "osName" TEXT,
    "osVersion" TEXT,
    "architecture" TEXT,
    "agentVersion" TEXT,
    "lastIp" TEXT,
    "lastUser" TEXT,
    "status" "AgentDeviceStatus" NOT NULL DEFAULT 'ACTIVE',
    "enrolledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3),
    "lastSnapshotAt" TIMESTAMP(3),

    CONSTRAINT "AgentDevice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeviceSnapshot" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "collectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "schemaVersion" INTEGER NOT NULL DEFAULT 1,
    "payload" JSONB NOT NULL,
    "hash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeviceSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AgentEnrollmentToken_tokenHash_key" ON "AgentEnrollmentToken"("tokenHash");
CREATE INDEX "AgentEnrollmentToken_organizationId_expiresAt_idx" ON "AgentEnrollmentToken"("organizationId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "AgentDevice_assetId_key" ON "AgentDevice"("assetId");
CREATE UNIQUE INDEX "AgentDevice_deviceKeyHash_key" ON "AgentDevice"("deviceKeyHash");
CREATE INDEX "AgentDevice_organizationId_status_idx" ON "AgentDevice"("organizationId", "status");
CREATE INDEX "AgentDevice_organizationId_hostname_idx" ON "AgentDevice"("organizationId", "hostname");
CREATE UNIQUE INDEX "AgentDevice_organizationId_serialNumber_key" ON "AgentDevice"("organizationId", "serialNumber");
CREATE UNIQUE INDEX "AgentDevice_organizationId_smbiosUuid_key" ON "AgentDevice"("organizationId", "smbiosUuid");

-- CreateIndex
CREATE INDEX "DeviceSnapshot_organizationId_deviceId_collectedAt_idx" ON "DeviceSnapshot"("organizationId", "deviceId", "collectedAt");
CREATE UNIQUE INDEX "DeviceSnapshot_deviceId_hash_key" ON "DeviceSnapshot"("deviceId", "hash");

-- AddForeignKey
ALTER TABLE "AgentEnrollmentToken" ADD CONSTRAINT "AgentEnrollmentToken_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AgentEnrollmentToken" ADD CONSTRAINT "AgentEnrollmentToken_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentDevice" ADD CONSTRAINT "AgentDevice_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AgentDevice" ADD CONSTRAINT "AgentDevice_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeviceSnapshot" ADD CONSTRAINT "DeviceSnapshot_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeviceSnapshot" ADD CONSTRAINT "DeviceSnapshot_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "AgentDevice"("id") ON DELETE CASCADE ON UPDATE CASCADE;
