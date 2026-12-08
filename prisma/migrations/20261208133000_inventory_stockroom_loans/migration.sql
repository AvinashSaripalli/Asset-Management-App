-- AlterTable work order cost/SLA fields
ALTER TABLE "WorkOrder" ADD COLUMN "laborCost" DECIMAL(14,2) NOT NULL DEFAULT 0;
ALTER TABLE "WorkOrder" ADD COLUMN "partsCost" DECIMAL(14,2) NOT NULL DEFAULT 0;
ALTER TABLE "WorkOrder" ADD COLUMN "downtimeMinutes" INTEGER NOT NULL DEFAULT 0;

-- CreateEnum
CREATE TYPE "StockMovementType" AS ENUM ('IN', 'OUT', 'ADJUST', 'TRANSFER_IN', 'TRANSFER_OUT');
CREATE TYPE "TransferOrderStatus" AS ENUM ('DRAFT', 'IN_TRANSIT', 'RECEIVED', 'CANCELLED');
CREATE TYPE "LoanStatus" AS ENUM ('ACTIVE', 'RETURNED', 'OVERDUE');

-- CreateTable
CREATE TABLE "Stockroom" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "locationId" TEXT,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Stockroom_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StockItem" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "stockroomId" TEXT NOT NULL,
    "categoryId" TEXT,
    "modelId" TEXT,
    "name" TEXT NOT NULL,
    "sku" TEXT,
    "quantityOnHand" INTEGER NOT NULL DEFAULT 0,
    "reorderPoint" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "StockItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StockMovement" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "stockItemId" TEXT NOT NULL,
    "movementType" "StockMovementType" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "notes" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StockMovement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TransferOrder" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "fromLocationId" TEXT,
    "toLocationId" TEXT NOT NULL,
    "fromStockroomId" TEXT,
    "toStockroomId" TEXT,
    "status" "TransferOrderStatus" NOT NULL DEFAULT 'DRAFT',
    "requestedById" TEXT NOT NULL,
    "receivedById" TEXT,
    "notes" TEXT,
    "shippedAt" TIMESTAMP(3),
    "receivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TransferOrder_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AssetLoan" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "borrowerId" TEXT NOT NULL,
    "issuedById" TEXT NOT NULL,
    "returnedById" TEXT,
    "status" "LoanStatus" NOT NULL DEFAULT 'ACTIVE',
    "dueDate" TIMESTAMP(3),
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "returnedAt" TIMESTAMP(3),
    "notes" TEXT,
    CONSTRAINT "AssetLoan_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Stockroom_organizationId_code_key" ON "Stockroom"("organizationId", "code");
CREATE INDEX "Stockroom_organizationId_idx" ON "Stockroom"("organizationId");
CREATE UNIQUE INDEX "StockItem_organizationId_stockroomId_name_key" ON "StockItem"("organizationId", "stockroomId", "name");
CREATE INDEX "StockItem_organizationId_stockroomId_idx" ON "StockItem"("organizationId", "stockroomId");
CREATE INDEX "StockMovement_organizationId_stockItemId_idx" ON "StockMovement"("organizationId", "stockItemId");
CREATE INDEX "TransferOrder_organizationId_status_idx" ON "TransferOrder"("organizationId", "status");
CREATE INDEX "TransferOrder_organizationId_assetId_idx" ON "TransferOrder"("organizationId", "assetId");
CREATE INDEX "AssetLoan_organizationId_assetId_idx" ON "AssetLoan"("organizationId", "assetId");
CREATE INDEX "AssetLoan_organizationId_borrowerId_idx" ON "AssetLoan"("organizationId", "borrowerId");

ALTER TABLE "Stockroom" ADD CONSTRAINT "Stockroom_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Stockroom" ADD CONSTRAINT "Stockroom_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "StockItem" ADD CONSTRAINT "StockItem_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StockItem" ADD CONSTRAINT "StockItem_stockroomId_fkey" FOREIGN KEY ("stockroomId") REFERENCES "Stockroom"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StockItem" ADD CONSTRAINT "StockItem_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "StockItem" ADD CONSTRAINT "StockItem_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "EnterpriseModel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_stockItemId_fkey" FOREIGN KEY ("stockItemId") REFERENCES "StockItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "TransferOrder" ADD CONSTRAINT "TransferOrder_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TransferOrder" ADD CONSTRAINT "TransferOrder_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TransferOrder" ADD CONSTRAINT "TransferOrder_fromLocationId_fkey" FOREIGN KEY ("fromLocationId") REFERENCES "Location"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TransferOrder" ADD CONSTRAINT "TransferOrder_toLocationId_fkey" FOREIGN KEY ("toLocationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TransferOrder" ADD CONSTRAINT "TransferOrder_fromStockroomId_fkey" FOREIGN KEY ("fromStockroomId") REFERENCES "Stockroom"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TransferOrder" ADD CONSTRAINT "TransferOrder_toStockroomId_fkey" FOREIGN KEY ("toStockroomId") REFERENCES "Stockroom"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TransferOrder" ADD CONSTRAINT "TransferOrder_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TransferOrder" ADD CONSTRAINT "TransferOrder_receivedById_fkey" FOREIGN KEY ("receivedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "AssetLoan" ADD CONSTRAINT "AssetLoan_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AssetLoan" ADD CONSTRAINT "AssetLoan_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AssetLoan" ADD CONSTRAINT "AssetLoan_borrowerId_fkey" FOREIGN KEY ("borrowerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AssetLoan" ADD CONSTRAINT "AssetLoan_issuedById_fkey" FOREIGN KEY ("issuedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AssetLoan" ADD CONSTRAINT "AssetLoan_returnedById_fkey" FOREIGN KEY ("returnedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
