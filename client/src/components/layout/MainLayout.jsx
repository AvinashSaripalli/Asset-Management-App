import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import { useSelector } from 'react-redux';

const pageTitles = {
  '/dashboard': 'Dashboard',
  '/assets': 'Assets',
  '/categories': 'Categories',
  '/locations': 'Locations',
  '/maintenance': 'Maintenance',
  '/audit-log': 'Audit Log',
  '/users': 'Users',
};

export default function MainLayout() {
  const { user } = useSelector((state) => state.auth);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();
  const currentPage = pageTitles[pathname] || 'AssetFlow';

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="hidden lg:block">
        <Sidebar user={user} />
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-50 h-full animate-slide-up">
            <Sidebar user={user} />
          </div>
        </div>
      )}

      <div className="lg:pl-64">
        <Navbar onMenuClick={() => setMobileOpen(true)} currentPage={currentPage} />
        <main className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto animate-fade-in">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
