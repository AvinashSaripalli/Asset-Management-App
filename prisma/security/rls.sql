ALTER TABLE "Organization" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Location" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Category" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Asset" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CustodyEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RepairTicket" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FloorAudit" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AuditLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Session" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_organization ON "Organization";
CREATE POLICY tenant_isolation_organization ON "Organization"
  USING (
    id = current_setting('app.actor_organization_id', true)
    OR id = current_setting('app.current_organization_id', true)
    OR current_setting('app.is_msp', true) = 'true'
  )
  WITH CHECK (
    id = current_setting('app.current_organization_id', true)
    OR current_setting('app.is_msp', true) = 'true'
  );

DROP POLICY IF EXISTS tenant_isolation_user ON "User";
CREATE POLICY tenant_isolation_user ON "User"
  USING (
    "organizationId" = current_setting('app.actor_organization_id', true)
    OR "organizationId" = current_setting('app.current_organization_id', true)
  )
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_location ON "Location";
CREATE POLICY tenant_isolation_location ON "Location"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_category ON "Category";
CREATE POLICY tenant_isolation_category ON "Category"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_asset ON "Asset";
CREATE POLICY tenant_isolation_asset ON "Asset"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_custody ON "CustodyEvent";
CREATE POLICY tenant_isolation_custody ON "CustodyEvent"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_repair ON "RepairTicket";
CREATE POLICY tenant_isolation_repair ON "RepairTicket"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_floor_audit ON "FloorAudit";
CREATE POLICY tenant_isolation_floor_audit ON "FloorAudit"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_audit_log ON "AuditLog";
CREATE POLICY tenant_isolation_audit_log ON "AuditLog"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_session ON "Session";
CREATE POLICY tenant_isolation_session ON "Session"
  USING (
    "organizationId" = current_setting('app.actor_organization_id', true)
    OR "organizationId" = current_setting('app.current_organization_id', true)
  )
  WITH CHECK (
    "organizationId" = current_setting('app.actor_organization_id', true)
    OR "organizationId" = current_setting('app.current_organization_id', true)
  );
