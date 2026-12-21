ALTER TABLE "Organization" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Location" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Category" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Department" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EnterpriseModel" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MaintenancePlan" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WorkOrder" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WorkOrderTask" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Stockroom" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StockItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StockMovement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TransferOrder" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AssetLoan" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Asset" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CustodyEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RepairTicket" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FloorAudit" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AuditLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Session" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AssetSequence" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AuditChain" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ApprovalPolicy" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ApprovalPolicyStage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ApprovalRequest" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ApprovalStageInstance" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ApprovalDecision" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RecoveryClaim" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Vendor" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "VendorContract" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SoftwareLicense" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LicenseAssignment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Notification" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DiscoveredSoftware" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProhibitedSoftware" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AgentEnrollmentToken" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AgentDevice" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DeviceSnapshot" ENABLE ROW LEVEL SECURITY;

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

DROP POLICY IF EXISTS tenant_isolation_department ON "Department";
CREATE POLICY tenant_isolation_department ON "Department"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_enterprise_model ON "EnterpriseModel";
CREATE POLICY tenant_isolation_enterprise_model ON "EnterpriseModel"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_maintenance_plan ON "MaintenancePlan";
CREATE POLICY tenant_isolation_maintenance_plan ON "MaintenancePlan"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_work_order ON "WorkOrder";
CREATE POLICY tenant_isolation_work_order ON "WorkOrder"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_work_order_task ON "WorkOrderTask";
CREATE POLICY tenant_isolation_work_order_task ON "WorkOrderTask"
  USING (EXISTS (SELECT 1 FROM "WorkOrder" wo WHERE wo.id = "WorkOrderTask"."workOrderId" AND wo."organizationId" = current_setting('app.current_organization_id', true)))
  WITH CHECK (EXISTS (SELECT 1 FROM "WorkOrder" wo WHERE wo.id = "WorkOrderTask"."workOrderId" AND wo."organizationId" = current_setting('app.current_organization_id', true)));

DROP POLICY IF EXISTS tenant_isolation_stockroom ON "Stockroom";
CREATE POLICY tenant_isolation_stockroom ON "Stockroom" USING ("organizationId" = current_setting('app.current_organization_id', true)) WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));
DROP POLICY IF EXISTS tenant_isolation_stock_item ON "StockItem";
CREATE POLICY tenant_isolation_stock_item ON "StockItem" USING ("organizationId" = current_setting('app.current_organization_id', true)) WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));
DROP POLICY IF EXISTS tenant_isolation_stock_movement ON "StockMovement";
CREATE POLICY tenant_isolation_stock_movement ON "StockMovement" USING ("organizationId" = current_setting('app.current_organization_id', true)) WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));
DROP POLICY IF EXISTS tenant_isolation_transfer_order ON "TransferOrder";
CREATE POLICY tenant_isolation_transfer_order ON "TransferOrder" USING ("organizationId" = current_setting('app.current_organization_id', true)) WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));
DROP POLICY IF EXISTS tenant_isolation_asset_loan ON "AssetLoan";
CREATE POLICY tenant_isolation_asset_loan ON "AssetLoan" USING ("organizationId" = current_setting('app.current_organization_id', true)) WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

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

DROP POLICY IF EXISTS tenant_isolation_asset_sequence ON "AssetSequence";
CREATE POLICY tenant_isolation_asset_sequence ON "AssetSequence"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_audit_chain ON "AuditChain";
CREATE POLICY tenant_isolation_audit_chain ON "AuditChain"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_approval_policy ON "ApprovalPolicy";
CREATE POLICY tenant_isolation_approval_policy ON "ApprovalPolicy"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_approval_policy_stage ON "ApprovalPolicyStage";
CREATE POLICY tenant_isolation_approval_policy_stage ON "ApprovalPolicyStage"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_approval_request ON "ApprovalRequest";
CREATE POLICY tenant_isolation_approval_request ON "ApprovalRequest"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_approval_stage ON "ApprovalStageInstance";
CREATE POLICY tenant_isolation_approval_stage ON "ApprovalStageInstance"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_approval_decision ON "ApprovalDecision";
CREATE POLICY tenant_isolation_approval_decision ON "ApprovalDecision"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_recovery_claim ON "RecoveryClaim";
CREATE POLICY tenant_isolation_recovery_claim ON "RecoveryClaim"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_vendor ON "Vendor";
CREATE POLICY tenant_isolation_vendor ON "Vendor"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_vendor_contract ON "VendorContract";
CREATE POLICY tenant_isolation_vendor_contract ON "VendorContract"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_software_license ON "SoftwareLicense";
CREATE POLICY tenant_isolation_software_license ON "SoftwareLicense"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_license_assignment ON "LicenseAssignment";
CREATE POLICY tenant_isolation_license_assignment ON "LicenseAssignment"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_notification ON "Notification";
CREATE POLICY tenant_isolation_notification ON "Notification"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_discovered_software ON "DiscoveredSoftware";
CREATE POLICY tenant_isolation_discovered_software ON "DiscoveredSoftware"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_prohibited_software ON "ProhibitedSoftware";
CREATE POLICY tenant_isolation_prohibited_software ON "ProhibitedSoftware"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_agent_enrollment_token ON "AgentEnrollmentToken";
CREATE POLICY tenant_isolation_agent_enrollment_token ON "AgentEnrollmentToken"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_agent_device ON "AgentDevice";
CREATE POLICY tenant_isolation_agent_device ON "AgentDevice"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));

DROP POLICY IF EXISTS tenant_isolation_device_snapshot ON "DeviceSnapshot";
CREATE POLICY tenant_isolation_device_snapshot ON "DeviceSnapshot"
  USING ("organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK ("organizationId" = current_setting('app.current_organization_id', true));
