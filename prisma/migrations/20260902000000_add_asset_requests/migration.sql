-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('pending_hr', 'hr_verified', 'hr_rejected', 'it_checking', 'reserve_manager_pending', 'pending_assignment', 'final_manager_pending', 'return_to_it', 'employee_pending', 'accepted', 'rejected', 'converted_to_procurement', 'procurement_manager_pending', 'accounts_pending', 'payment_approval_pending', 'payment_approved', 'procurement_delivered', 'it_delivery_check', 'asset_registration', 'closed', 'manager_rejected');

-- CreateEnum
CREATE TYPE "RequestType" AS ENUM ('new_asset_assignment', 'new_asset_procurement');

-- CreateEnum
CREATE TYPE "StockAction" AS ENUM ('reservation', 'procurement');

-- CreateEnum
CREATE TYPE "ApprovalOutcome" AS ENUM ('pending', 'approved', 'rejected');

-- CreateEnum
CREATE TYPE "AssetCondition" AS ENUM ('NEW', 'EXCELLENT', 'GOOD', 'FAIR', 'DAMAGED', 'LOST');

-- AlterEnum
BEGIN;
CREATE TYPE "AssetStatus_new" AS ENUM ('AVAILABLE', 'RESERVED', 'ASSIGNED', 'UNDER_REPAIR', 'RETURNED', 'LOST', 'DISPOSED');
ALTER TABLE "Asset" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Asset" ALTER COLUMN "status" TYPE "AssetStatus_new" USING ("status"::text::"AssetStatus_new");
ALTER TYPE "AssetStatus" RENAME TO "AssetStatus_old";
ALTER TYPE "AssetStatus_new" RENAME TO "AssetStatus";
DROP TYPE "AssetStatus_old";
ALTER TABLE "Asset" ALTER COLUMN "status" SET DEFAULT 'AVAILABLE';
COMMIT;

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'HR';
ALTER TYPE "Role" ADD VALUE 'IT';
ALTER TYPE "Role" ADD VALUE 'ACCOUNTS';

-- AlterTable
ALTER TABLE "Asset" ADD COLUMN     "accessories" TEXT[],
ADD COLUMN     "amcEnd" TIMESTAMP(3),
ADD COLUMN     "amcStart" TIMESTAMP(3),
ADD COLUMN     "assetCode" TEXT,
ADD COLUMN     "branch" TEXT,
ADD COLUMN     "brand" TEXT,
ADD COLUMN     "company" TEXT,
ADD COLUMN     "condition" "AssetCondition" NOT NULL DEFAULT 'NEW',
ADD COLUMN     "currency" TEXT DEFAULT 'INR',
ADD COLUMN     "deliveryDate" TIMESTAMP(3),
ADD COLUMN     "department" TEXT,
ADD COLUMN     "hostname" TEXT,
ADD COLUMN     "invoiceNumber" TEXT,
ADD COLUMN     "ipAddress" TEXT,
ADD COLUMN     "macAddress" TEXT,
ADD COLUMN     "model" TEXT,
ADD COLUMN     "os" TEXT,
ADD COLUMN     "poNumber" TEXT,
ADD COLUMN     "processor" TEXT,
ADD COLUMN     "ram" TEXT,
ADD COLUMN     "remarks" TEXT,
ADD COLUMN     "serialNumber" TEXT,
ADD COLUMN     "specs" JSONB,
ADD COLUMN     "storage" TEXT,
ADD COLUMN     "storageLocation" TEXT,
ADD COLUMN     "subcategory" TEXT,
ADD COLUMN     "vendor" TEXT,
ADD COLUMN     "warrantyEnd" TIMESTAMP(3),
ADD COLUMN     "warrantyStart" TIMESTAMP(3),
ALTER COLUMN "status" SET DEFAULT 'AVAILABLE';

-- CreateTable
CREATE TABLE "AssetAssignment" (
    "id" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "assigneeId" TEXT,
    "assigneeName" TEXT,
    "department" TEXT,
    "designation" TEXT,
    "assignedDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expectedReturnDate" TIMESTAMP(3),
    "returnedDate" TIMESTAMP(3),
    "returnRemark" TEXT,
    "assignedById" TEXT,
    "isCurrent" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssetAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssetRequest" (
    "id" TEXT NOT NULL,
    "requestType" "RequestType" NOT NULL DEFAULT 'new_asset_assignment',
    "status" "RequestStatus" NOT NULL DEFAULT 'pending_hr',
    "stockAction" "StockAction",
    "company" TEXT,
    "categoryId" TEXT,
    "categoryName" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "estimatedCost" DECIMAL(12,2),
    "requesterId" TEXT NOT NULL,
    "requesterComment" TEXT,
    "assignedEmployeeId" TEXT,
    "assetId" TEXT,
    "procurementSpecs" JSONB,
    "requestTypeLabel" TEXT,
    "hrApproverId" TEXT,
    "hrStatus" "ApprovalOutcome" NOT NULL DEFAULT 'pending',
    "hrComment" TEXT,
    "hrDate" TIMESTAMP(3),
    "itApproverId" TEXT,
    "itStatus" "ApprovalOutcome" NOT NULL DEFAULT 'pending',
    "itComment" TEXT,
    "itDate" TIMESTAMP(3),
    "managerId" TEXT,
    "managerStatus" "ApprovalOutcome" NOT NULL DEFAULT 'pending',
    "managerComment" TEXT,
    "managerDate" TIMESTAMP(3),
    "finalManagerId" TEXT,
    "finalManagerStatus" "ApprovalOutcome" NOT NULL DEFAULT 'pending',
    "finalManagerComment" TEXT,
    "finalManagerDate" TIMESTAMP(3),
    "procurementComment" TEXT,
    "poNumber" TEXT,
    "vendor" TEXT,
    "purchaseCost" DECIMAL(12,2),
    "currency" TEXT DEFAULT 'INR',
    "acceptedByEmployee" BOOLEAN NOT NULL DEFAULT false,
    "acceptedDate" TIMESTAMP(3),
    "sourceRequestId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssetRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RequestHistory" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "userId" TEXT,
    "eventType" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "fromStatus" TEXT,
    "toStatus" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RequestHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AssetRequest_requesterId_idx" ON "AssetRequest"("requesterId");

-- CreateIndex
CREATE INDEX "AssetRequest_status_idx" ON "AssetRequest"("status");

-- CreateIndex
CREATE INDEX "AssetRequest_assignedEmployeeId_idx" ON "AssetRequest"("assignedEmployeeId");

-- CreateIndex
CREATE INDEX "RequestHistory_requestId_idx" ON "RequestHistory"("requestId");

-- CreateIndex
CREATE UNIQUE INDEX "Asset_assetCode_key" ON "Asset"("assetCode");

-- AddForeignKey
ALTER TABLE "AssetAssignment" ADD CONSTRAINT "AssetAssignment_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetAssignment" ADD CONSTRAINT "AssetAssignment_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetAssignment" ADD CONSTRAINT "AssetAssignment_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetRequest" ADD CONSTRAINT "AssetRequest_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetRequest" ADD CONSTRAINT "AssetRequest_assignedEmployeeId_fkey" FOREIGN KEY ("assignedEmployeeId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetRequest" ADD CONSTRAINT "AssetRequest_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetRequest" ADD CONSTRAINT "AssetRequest_hrApproverId_fkey" FOREIGN KEY ("hrApproverId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetRequest" ADD CONSTRAINT "AssetRequest_itApproverId_fkey" FOREIGN KEY ("itApproverId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetRequest" ADD CONSTRAINT "AssetRequest_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequestHistory" ADD CONSTRAINT "RequestHistory_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "AssetRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequestHistory" ADD CONSTRAINT "RequestHistory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;