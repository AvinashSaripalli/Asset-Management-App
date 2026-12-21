import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Flex, Spin } from 'antd';
import { useAuth } from './context/AuthContext';
import { PERMISSIONS, can } from './permissions';
import AppShell from './components/layout/AppShell';
import LoginPage from './pages/LoginPage';

const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const AssetsPage = lazy(() => import('./pages/AssetsPage'));
const PeoplePage = lazy(() => import('./pages/PeoplePage'));
const FloorAuditPage = lazy(() => import('./pages/FloorAuditPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const AuditLogPage = lazy(() => import('./pages/AuditLogPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const AccountSecurityPage = lazy(() => import('./pages/AccountSecurityPage'));
const ApprovalsPage = lazy(() => import('./pages/ApprovalsPage'));
const WorkOrdersPage = lazy(() => import('./pages/WorkOrdersPage'));
const InventoryPage = lazy(() => import('./pages/InventoryPage'));
const ContractsLicensesPage = lazy(() => import('./pages/ContractsLicensesPage'));
const MyWorkspacePage = lazy(() => import('./pages/MyWorkspacePage'));
const DevicesPage = lazy(() => import('./pages/DevicesPage'));
const UiKitPage = lazy(() => import('./pages/UiKitPage'));

function PageFallback() {
  return (
    <Flex align="center" justify="center" style={{ padding: '80px 0' }}>
      <Spin size="large" />
    </Flex>
  );
}

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <Flex align="center" justify="center" style={{ minHeight: '100vh' }}>
        <Spin size="large" />
      </Flex>
    );
  }
  return user ? children : <Navigate to="/login" replace />;
}

function RequirePermission({ permission, children }) {
  const { user } = useAuth();
  return can(user, permission) ? children : <Navigate to="/" replace />;
}

export default function App() {
  const { user } = useAuth();

  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
        <Route
          path="/"
          element={
            <RequireAuth>
              <AppShell />
            </RequireAuth>
          }
        >
          <Route
            index
            element={can(user, PERMISSIONS.DASHBOARD_READ) ? <DashboardPage /> : <Navigate to="/my-workspace" replace />}
          />
          <Route path="my-workspace" element={<MyWorkspacePage />} />
          <Route path="assets" element={<RequirePermission permission={PERMISSIONS.ASSET_READ}><AssetsPage /></RequirePermission>} />
          <Route path="contracts-licenses" element={<RequirePermission permission={PERMISSIONS.ASSET_READ}><ContractsLicensesPage /></RequirePermission>} />
          <Route path="work-orders" element={<RequirePermission permission={PERMISSIONS.ASSET_READ}><WorkOrdersPage /></RequirePermission>} />
          <Route path="inventory" element={<RequirePermission permission={PERMISSIONS.ASSET_READ}><InventoryPage /></RequirePermission>} />
          <Route path="approvals" element={<RequirePermission permission={PERMISSIONS.APPROVAL_READ}><ApprovalsPage /></RequirePermission>} />
          <Route path="people" element={<RequirePermission permission={PERMISSIONS.PEOPLE_READ}><PeoplePage /></RequirePermission>} />
          <Route path="audits" element={<RequirePermission permission={PERMISSIONS.FLOOR_AUDIT_RUN}><FloorAuditPage /></RequirePermission>} />
          <Route path="reports" element={<RequirePermission permission={PERMISSIONS.REPORT_READ}><ReportsPage /></RequirePermission>} />
          <Route path="audit-log" element={<RequirePermission permission={PERMISSIONS.AUDIT_LOG_READ}><AuditLogPage /></RequirePermission>} />
          <Route path="devices" element={<RequirePermission permission={PERMISSIONS.DEVICE_READ}><DevicesPage /></RequirePermission>} />
          <Route path="settings" element={<RequirePermission permission={PERMISSIONS.SETTINGS_MANAGE}><SettingsPage /></RequirePermission>} />
          <Route path="account/security" element={<AccountSecurityPage />} />
          <Route path="ui-kit" element={<UiKitPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
