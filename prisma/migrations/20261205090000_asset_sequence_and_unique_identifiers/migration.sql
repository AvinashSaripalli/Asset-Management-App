-- Per-organization atomic counter used to allocate monotonic asset codes.
CREATE TABLE "AssetSequence" (
    "organizationId" TEXT NOT NULL,
    "lastValue" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "AssetSequence_pkey" PRIMARY KEY ("organizationId")
);

-- AddForeignKey
ALTER TABLE "AssetSequence" ADD CONSTRAINT "AssetSequence_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Normalize blank identifiers to NULL so they do not collide under a unique index.
UPDATE "Asset" SET "tagNumber" = NULL WHERE "tagNumber" IS NOT NULL AND btrim("tagNumber") = '';
UPDATE "Asset" SET "serialNumber" = NULL WHERE "serialNumber" IS NOT NULL AND btrim("serialNumber") = '';

-- Fail fast with an actionable message if legacy duplicate identifiers exist.
DO $$
DECLARE
  dup_count integer;
BEGIN
  SELECT count(*) INTO dup_count FROM (
    SELECT "organizationId", lower(btrim("tagNumber")) AS key
    FROM "Asset"
    WHERE "tagNumber" IS NOT NULL
    GROUP BY 1, 2
    HAVING count(*) > 1
  ) d;
  IF dup_count > 0 THEN
    RAISE EXCEPTION 'Cannot add unique tag numbers: % duplicate group(s) exist. Resolve them before migrating.', dup_count;
  END IF;

  SELECT count(*) INTO dup_count FROM (
    SELECT "organizationId", lower(btrim("serialNumber")) AS key
    FROM "Asset"
    WHERE "serialNumber" IS NOT NULL
    GROUP BY 1, 2
    HAVING count(*) > 1
  ) d;
  IF dup_count > 0 THEN
    RAISE EXCEPTION 'Cannot add unique serial numbers: % duplicate group(s) exist. Resolve them before migrating.', dup_count;
  END IF;
END $$;

-- CreateIndex
CREATE UNIQUE INDEX "Asset_organizationId_tagNumber_key" ON "Asset"("organizationId", "tagNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Asset_organizationId_serialNumber_key" ON "Asset"("organizationId", "serialNumber");
