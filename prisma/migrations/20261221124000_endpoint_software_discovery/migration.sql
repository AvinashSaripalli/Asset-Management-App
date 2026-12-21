-- CreateTable
CREATE TABLE "DiscoveredSoftware" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "publisher" TEXT,
    "version" TEXT,
    "installDate" TEXT,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DiscoveredSoftware_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProhibitedSoftware" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "namePattern" TEXT NOT NULL,
    "reason" TEXT,
    "severity" TEXT NOT NULL DEFAULT 'HIGH',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProhibitedSoftware_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DiscoveredSoftware_deviceId_name_key" ON "DiscoveredSoftware"("deviceId", "name");
CREATE INDEX "DiscoveredSoftware_organizationId_name_idx" ON "DiscoveredSoftware"("organizationId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "ProhibitedSoftware_organizationId_namePattern_key" ON "ProhibitedSoftware"("organizationId", "namePattern");
CREATE INDEX "ProhibitedSoftware_organizationId_idx" ON "ProhibitedSoftware"("organizationId");

-- AddForeignKey
ALTER TABLE "DiscoveredSoftware" ADD CONSTRAINT "DiscoveredSoftware_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DiscoveredSoftware" ADD CONSTRAINT "DiscoveredSoftware_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "AgentDevice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProhibitedSoftware" ADD CONSTRAINT "ProhibitedSoftware_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
