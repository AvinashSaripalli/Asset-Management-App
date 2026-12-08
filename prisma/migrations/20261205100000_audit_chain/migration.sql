-- Tamper-evident audit trail: per-tenant hash chain.
-- Existing rows keep NULL seq/hash and are treated as pre-chain legacy records;
-- every new entry links to the previous hash (genesis: NULL).
CREATE TABLE "AuditChain" (
  "organizationId" TEXT NOT NULL,
  "lastSeq" INTEGER NOT NULL DEFAULT 0,
  "lastHash" TEXT,
  CONSTRAINT "AuditChain_pkey" PRIMARY KEY ("organizationId")
);

ALTER TABLE "AuditLog"
  ADD COLUMN "seq" INTEGER,
  ADD COLUMN "prevHash" TEXT,
  ADD COLUMN "hash" TEXT;

-- Multiple NULLs are permitted, so legacy rows do not violate uniqueness.
CREATE UNIQUE INDEX "AuditLog_organizationId_seq_key" ON "AuditLog"("organizationId", "seq");

ALTER TABLE "AuditChain"
  ADD CONSTRAINT "AuditChain_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

-- Audit history must not be rewritten implicitly when a user is removed.
ALTER TABLE "AuditLog" DROP CONSTRAINT "AuditLog_actorId_fkey";
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey"
  FOREIGN KEY ("actorId") REFERENCES "User"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
