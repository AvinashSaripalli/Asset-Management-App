import { Routes, Route, Navigate } from 'react-router-dom';
import { Box, CircularProgress } from '@mui/material';
import { useAuth } from './context/AuthContext';
import { PERMISSIONS, can } from './permissions';
import AppShell from './components/layout/AppShell';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import AssetsPage from './pages/AssetsPage';
import PeoplePage from './pages/PeoplePage';
import FloorAuditPage from './pages/FloorAuditPage';
import ReportsPage from './pages/ReportsPage';
import AuditLogPage from './pages/AuditLogPage';
import SettingsPage from './pages/SettingsPage';
import AccountSecurityPage from './pages/AccountSecurityPage';
import ApprovalsPage from './pages/ApprovalsPage';
import WorkOrdersPage from './pages/WorkOrdersPage';
import InventoryPage from './pages/InventoryPage';
import ContractsLicensesPage from './pages/ContractsLicensesPage';
import MyWorkspacePage from './pages/MyWorkspacePage';

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <CircularProgress size={28} />
      </Box>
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
        <Route path="settings" element={<RequirePermission permission={PERMISSIONS.SETTINGS_MANAGE}><SettingsPage /></RequirePermission>} />
        <Route path="account/security" element={<AccountSecurityPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
