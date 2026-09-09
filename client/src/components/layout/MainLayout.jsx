import { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import CommandPalette from '../common/CommandPalette';
import { useSelector } from 'react-redux';

const pageTitles = {
  '/dashboard': 'Dashboard Hub',
  '/assets': 'Asset Register',
  '/assets/new': 'Register New Asset',
  '/assets/import': 'Bulk Import',
  '/requests/new': 'New Asset Request',
  '/my-requests': 'My Requests',
  '/approvals': 'Approvals Center',
  '/procurement': 'Procurement Module',
  '/repairs': 'Repair Workflow',
  '/returns': 'Asset Returns',
  '/transfers/company': 'Inter-Company Transfer',
  '/transfers/user': 'User-to-User Transfer',
  '/disposals': 'Disposal Register',
  '/reports': 'Reports & Analytics',
  '/categories': 'Categories',
  '/locations': 'Locations',
  '/maintenance': 'Maintenance Log',
  '/audit-log': 'Audit Trail',
  '/settings': 'System Settings',
  '/users': 'User Management',
};

export default function MainLayout() {
  const { user } = useSelector((state) => state.auth);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const { pathname } = useLocation();
  const currentPage = pageTitles[pathname] || (pathname.startsWith('/assets/') ? 'Asset Details' : 'Enterprise AssetFlow');

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.title = `${currentPage} · KN AssetFlow`;
  }, [currentPage]);

  // Global Ctrl + K / Cmd + K listener
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800">
      <div className="hidden lg:block">
        <Sidebar user={user} />
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm animate-fade-in"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-50 h-full animate-slide-in-left">
            <Sidebar user={user} />
          </div>
        </div>
      )}

      <div className="lg:pl-64 flex flex-col min-h-screen">
        <Navbar
          onMenuClick={() => setMobileOpen(true)}
          currentPage={currentPage}
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        />
        <main key={pathname} className="flex-1 p-4 md:p-6 lg:p-8 w-full animate-fade-in-up">
          <Outlet />
        </main>
      </div>

      {/* Global Command Palette */}
      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
      />
    </div>
  );
}
