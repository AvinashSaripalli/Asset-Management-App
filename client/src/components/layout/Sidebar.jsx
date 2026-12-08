import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  FiLayout,
  FiBox,
  FiPlusCircle,
  FiInbox,
  FiCheckCircle,
  FiShoppingCart,
  FiTool,
  FiCornerDownLeft,
  FiRepeat,
  FiUserCheck,
  FiTrash2,
  FiBarChart2,
  FiFileText,
  FiFolder,
  FiMapPin,
  FiSettings,
  FiChevronLeft,
  FiChevronRight,
  FiUpload,
  FiLogOut,
  FiShield,
  FiUsers,
} from 'react-icons/fi';
import { useDispatch } from 'react-redux';
import { logout } from '../../features/auth/authSlice';
import toast from 'react-hot-toast';

const navSections = [
  {
    title: 'Core',
    items: [
      { to: '/dashboard', icon: FiLayout, label: 'Dashboard Hub', roles: ['ADMIN', 'MANAGER', 'VIEWER', 'HR', 'IT', 'ACCOUNTS'] },
      { to: '/assets', icon: FiBox, label: 'Asset Register', roles: ['ADMIN', 'MANAGER', 'VIEWER', 'HR', 'IT', 'ACCOUNTS'] },
      { to: '/assets/new', icon: FiPlusCircle, label: 'Register Asset', roles: ['ADMIN', 'MANAGER', 'IT'] },
      { to: '/assets/import', icon: FiUpload, label: 'Bulk Import', roles: ['ADMIN', 'MANAGER', 'IT'] },
    ],
  },
  {
    title: 'Requests & Approvals',
    items: [
      { to: '/requests/new', icon: FiPlusCircle, label: 'New Request', roles: ['ADMIN', 'HR', 'IT', 'MANAGER'] },
      { to: '/my-requests', icon: FiInbox, label: 'My Requests', roles: ['ADMIN', 'MANAGER', 'VIEWER', 'HR', 'IT', 'ACCOUNTS'] },
      { to: '/approvals', icon: FiCheckCircle, label: 'Approvals Center', roles: ['ADMIN', 'HR', 'IT', 'MANAGER', 'ACCOUNTS'] },
    ],
  },
  {
    title: 'Lifecycle Operations',
    items: [
      { to: '/procurement', icon: FiShoppingCart, label: 'Procurement', roles: ['ADMIN', 'IT', 'ACCOUNTS', 'MANAGER'] },
      { to: '/repairs', icon: FiTool, label: 'Repairs', roles: ['ADMIN', 'IT', 'MANAGER', 'ACCOUNTS', 'HR', 'VIEWER'] },
      { to: '/maintenance', icon: FiTool, label: 'Maintenance Log', roles: ['ADMIN', 'MANAGER', 'IT'] },
      { to: '/returns', icon: FiCornerDownLeft, label: 'Return Asset', roles: ['ADMIN', 'HR', 'IT', 'MANAGER'] },
      { to: '/transfers/company', icon: FiRepeat, label: 'Inter-Company Transfer', roles: ['ADMIN', 'IT', 'MANAGER', 'HR'] },
      { to: '/transfers/user', icon: FiUserCheck, label: 'User Transfer', roles: ['ADMIN', 'IT'] },
      { to: '/disposals', icon: FiTrash2, label: 'Disposal', roles: ['ADMIN', 'IT', 'MANAGER'] },
    ],
  },
  {
    title: 'Reports & Admin',
    items: [
      { to: '/reports', icon: FiBarChart2, label: 'Reports & Analytics', roles: ['ADMIN', 'MANAGER', 'HR', 'IT', 'ACCOUNTS'] },
      { to: '/audit-log', icon: FiFileText, label: 'Audit Trail', roles: ['ADMIN', 'MANAGER', 'IT'] },
      { to: '/categories', icon: FiFolder, label: 'Categories', roles: ['ADMIN', 'MANAGER', 'IT'] },
      { to: '/locations', icon: FiMapPin, label: 'Locations', roles: ['ADMIN', 'MANAGER', 'IT'] },
      { to: '/users', icon: FiUsers, label: 'User Directory', roles: ['ADMIN'] },
      { to: '/settings', icon: FiSettings, label: 'Settings', roles: ['ADMIN', 'MANAGER'] },
    ],
  },
];

export default function Sidebar({ user }) {
  const [collapsed, setCollapsed] = useState(false);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const roleColors = {
    ADMIN: 'bg-red-500/20 text-red-400 border-red-500/30',
    MANAGER: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
    HR: 'bg-pink-500/20 text-pink-400 border-pink-500/30',
    IT: 'bg-sky-500/20 text-sky-400 border-sky-500/30',
    ACCOUNTS: 'bg-violet-500/20 text-violet-400 border-violet-500/30',
    VIEWER: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  };

  const handleLogout = async () => {
    await dispatch(logout());
    toast.success('Logged out successfully');
    navigate('/login');
  };

  return (
    <aside
      className={`bg-slate-950 text-white h-screen fixed left-0 top-0 z-50 transition-all duration-300 flex flex-col border-r border-slate-800/80 ${
        collapsed ? 'w-[72px]' : 'w-64'
      }`}
    >
      {/* Brand Header */}
      <div
        className={`flex items-center px-4 h-16 border-b border-slate-800/80 transition-all ${
          collapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        <div className={`flex items-center gap-3 overflow-hidden ${collapsed ? 'hidden' : 'flex'}`}>
          <div className="w-9 h-9 bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/25 flex-shrink-0">
            <FiShield className="text-white text-lg" />
          </div>
          <div>
            <h1 className="font-bold text-sm tracking-tight text-white flex items-center gap-1.5">
              <span>KN AssetFlow</span>
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-indigo-500/30 text-indigo-300 font-mono">ENT</span>
            </h1>
            <p className="text-[10px] text-slate-400 font-medium uppercase tracking-widest">Enterprise Lifecycle</p>
          </div>
        </div>

        <button
          onClick={() => setCollapsed(!collapsed)}
          className="text-slate-400 hover:text-white p-1.5 hover:bg-white/5 rounded-lg transition-colors"
          title={collapsed ? 'Expand Menu' : 'Collapse Menu'}
        >
          {collapsed ? <FiChevronRight className="text-lg" /> : <FiChevronLeft className="text-lg" />}
        </button>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto py-3 px-3 dark-scrollbar" aria-label="Primary">
        {navSections.map((section, idx) => {
          const visibleItems = section.items.filter(
            (item) => !item.roles || item.roles.includes(user?.role) || user?.role === 'ADMIN'
          );
          if (visibleItems.length === 0) return null;

          return (
            <div key={idx} className="mb-4">
              {!collapsed && (
                <p className="px-2.5 mb-1.5 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                  {section.title}
                </p>
              )}
              <ul className="space-y-0.5">
                {visibleItems.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      className={({ isActive }) =>
                        `group relative flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-all duration-150 ${
                          collapsed ? 'justify-center px-2' : ''
                        } ${
                          isActive
                            ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-md shadow-indigo-600/25 font-semibold'
                            : 'text-slate-400 hover:bg-white/5 hover:text-white'
                        }`
                      }
                      title={collapsed ? item.label : undefined}
                    >
                      {({ isActive }) => (
                        <>
                          <span
                            className={`absolute left-0.5 top-1/2 -translate-y-1/2 w-1 h-6 rounded-full bg-white/90 transition-opacity duration-150 ${
                              isActive ? 'opacity-100' : 'opacity-0'
                            }`}
                          />
                          <item.icon className="text-base flex-shrink-0 group-hover:scale-110 transition-transform" />
                          {!collapsed && <span className="truncate">{item.label}</span>}
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* User Footer */}
      <div className="p-3 border-t border-slate-800/80 bg-slate-950/80">
        <div
          className={`flex items-center gap-2.5 p-2 rounded-xl bg-white/5 hover:bg-white/10 transition-colors ${
            collapsed ? 'justify-center p-1' : ''
          }`}
        >
          <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0">
            {user?.name?.charAt(0).toUpperCase() || 'U'}
          </div>
          {!collapsed && (
            <>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold truncate text-white leading-tight">{user?.name}</p>
                <div className="flex items-center gap-1 mt-0.5">
                  <span
                    className={`inline-block px-1.5 py-0.2 rounded border text-[9px] font-bold uppercase tracking-wide ${
                      roleColors[user?.role] || 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {user?.role}
                  </span>
                  <span className="text-[10px] text-slate-500 truncate">{user?.company || 'KNPL'}</span>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="text-slate-400 hover:text-red-400 p-1.5 hover:bg-red-500/10 rounded-lg transition-colors"
                title="Logout"
                aria-label="Logout"
              >
                <FiLogOut className="text-sm" />
              </button>
            </>
          )}
          {collapsed && (
            <button
              onClick={handleLogout}
              className="text-slate-400 hover:text-red-400 p-1 hover:bg-red-500/10 rounded-lg transition-colors"
              title="Logout"
              aria-label="Logout"
            >
              <FiLogOut className="text-sm" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
