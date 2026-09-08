import { Routes, Route, Navigate } from 'react-router-dom';
import { lazy, Suspense, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { getMe } from './features/auth/authSlice';
import MainLayout from './components/layout/MainLayout';
import ProtectedRoute from './components/common/ProtectedRoute';
import Spinner from './components/common/Spinner';

const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const AssetList = lazy(() => import('./pages/AssetList'));
const AssetDetail = lazy(() => import('./pages/AssetDetail'));
const AssetForm = lazy(() => import('./pages/AssetForm'));
const CategoryPage = lazy(() => import('./pages/CategoryPage'));
const LocationPage = lazy(() => import('./pages/LocationPage'));
const MaintenancePage = lazy(() => import('./pages/MaintenancePage'));
const AuditLogPage = lazy(() => import('./pages/AuditLogPage'));
const UserPage = lazy(() => import('./pages/UserPage'));
const NewRequest = lazy(() => import('./pages/NewRequest'));
const MyRequests = lazy(() => import('./pages/MyRequests'));
const Approvals = lazy(() => import('./pages/Approvals'));

// Dedicated KN Lifecycle Modules
const ProcurementPage = lazy(() => import('./pages/ProcurementPage'));
const RepairPage = lazy(() => import('./pages/RepairPage'));
const ReturnPage = lazy(() => import('./pages/ReturnPage'));
const CompanyTransferPage = lazy(() => import('./pages/CompanyTransferPage'));
const UserTransferPage = lazy(() => import('./pages/UserTransferPage'));
const DisposalPage = lazy(() => import('./pages/DisposalPage'));
const OnboardingPage = lazy(() => import('./pages/OnboardingPage'));
const ExitPage = lazy(() => import('./pages/ExitPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

const PageLoader = () => (
  <div className="h-[60vh] flex items-center justify-center">
    <div className="flex flex-col items-center gap-3">
      <Spinner size="lg" />
      <p className="text-sm text-slate-400">Loading KN Enterprise...</p>
    </div>
  </div>
);

export default function App() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);

  useEffect(() => {
    if (!user) {
      dispatch(getMe());
    }
  }, [dispatch, user]);

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route
          path="/login"
          element={
            user ? (
              <Navigate to="/dashboard" replace />
            ) : (
              <Login />
            )
          }
        />
        <Route
          path="/register"
          element={
            user ? (
              <Navigate to="/dashboard" replace />
            ) : (
              <Register />
            )
          }
        />

        <Route element={<ProtectedRoute />}>
          <Route element={<MainLayout />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard />} />

            {/* Asset Register & Registration Wizard */}
            <Route path="/assets" element={<AssetList />} />
            <Route path="/assets/new" element={<AssetForm />} />
            <Route path="/assets/:id" element={<AssetDetail />} />
            <Route path="/assets/:id/edit" element={<AssetForm />} />

            {/* Requests & Approvals */}
            <Route path="/requests/new" element={<NewRequest />} />
            <Route path="/my-requests" element={<MyRequests />} />
            <Route path="/approvals" element={<Approvals />} />

            {/* Fixed Asset Lifecycles */}
            <Route path="/procurement" element={<ProcurementPage />} />
            <Route path="/repairs" element={<RepairPage />} />
            <Route path="/returns" element={<ReturnPage />} />
            <Route path="/transfers/company" element={<CompanyTransferPage />} />
            <Route path="/transfers/user" element={<UserTransferPage />} />
            <Route path="/disposals" element={<DisposalPage />} />

            {/* People Lifecycles */}
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/exit" element={<ExitPage />} />

            {/* Reports & Analytics */}
            <Route path="/reports" element={<ReportsPage />} />

            {/* Categories & Locations */}
            <Route path="/categories" element={<CategoryPage />} />
            <Route path="/locations" element={<LocationPage />} />

            {/* Maintenance & Audit Log */}
            <Route element={<ProtectedRoute roles={['ADMIN', 'MANAGER', 'IT']} />}>
              <Route path="/maintenance" element={<MaintenancePage />} />
              <Route path="/audit-log" element={<AuditLogPage />} />
            </Route>

            {/* Admin & Settings */}
            <Route element={<ProtectedRoute roles={['ADMIN', 'MANAGER']} />}>
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
            <Route element={<ProtectedRoute roles={['ADMIN']} />}>
              <Route path="/users" element={<UserPage />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Suspense>
  );
}