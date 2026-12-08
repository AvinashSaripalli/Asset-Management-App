-- Store monetary amounts as exact NUMERIC(14,2) instead of binary floating point.
-- Values are rounded to two decimal places during conversion.
ALTER TABLE "Asset"
  ALTER COLUMN "purchasePrice" TYPE NUMERIC(14, 2) USING round("purchasePrice"::numeric, 2),
  ALTER COLUMN "currentValue"  TYPE NUMERIC(14, 2) USING round("currentValue"::numeric, 2),
  ALTER COLUMN "salvageValue"  TYPE NUMERIC(14, 2) USING round("salvageValue"::numeric, 2);

ALTER TABLE "RepairTicket"
  ALTER COLUMN "estimatedCost" TYPE NUMERIC(14, 2) USING round("estimatedCost"::numeric, 2),
  ALTER COLUMN "actualCost"    TYPE NUMERIC(14, 2) USING round("actualCost"::numeric, 2);
