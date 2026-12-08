-- CreateTable
CREATE TABLE "EnterpriseModel" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "modelNumber" TEXT NOT NULL,
    "manufacturer" TEXT,
    "categoryId" TEXT NOT NULL,
    "description" TEXT,
    "specifications" JSONB,
    "defaultUsefulLifeYears" INTEGER,
    "defaultSalvagePercent" DOUBLE PRECISION,
    "defaultWarrantyMonths" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EnterpriseModel_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "Asset" ADD COLUMN "modelId" TEXT;

-- CreateIndex
CREATE INDEX "EnterpriseModel_organizationId_categoryId_idx" ON "EnterpriseModel"("organizationId", "categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "EnterpriseModel_organizationId_modelNumber_key" ON "EnterpriseModel"("organizationId", "modelNumber");

-- CreateIndex
CREATE INDEX "Asset_modelId_idx" ON "Asset"("modelId");

-- AddForeignKey
ALTER TABLE "EnterpriseModel" ADD CONSTRAINT "EnterpriseModel_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EnterpriseModel" ADD CONSTRAINT "EnterpriseModel_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "EnterpriseModel"("id") ON DELETE SET NULL ON UPDATE CASCADE;
