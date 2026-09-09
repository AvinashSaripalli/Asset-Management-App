import { useState, useEffect, useRef } from 'react';
import { FiMenu, FiLogOut, FiUsers, FiCheck, FiChevronDown, FiSearch } from 'react-icons/fi';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { logout, login } from '../../features/auth/authSlice';
import NotificationBell from './NotificationBell';
import toast from 'react-hot-toast';

const DEMO_USERS = [
  { role: 'ADMIN', name: 'Suresh Kumar (Admin)', email: 'admin@example.com', pass: 'Admin@123', color: 'bg-red-500 text-white' },
  { role: 'MANAGER', name: 'Ananya Roy (Manager)', email: 'manager@example.com', pass: 'Manager@123', color: 'bg-amber-500 text-white' },
  { role: 'HR', name: 'Pooja Verma (HR Lead)', email: 'hr@example.com', pass: 'Hr@12345', color: 'bg-pink-500 text-white' },
  { role: 'IT', name: 'Kiran Reddy (IT Admin)', email: 'it@example.com', pass: 'It@12345', color: 'bg-sky-500 text-white' },
  { role: 'ACCOUNTS', name: 'Deepak Mehta (Accounts)', email: 'accounts@example.com', pass: 'Accounts@123', color: 'bg-violet-500 text-white' },
  { role: 'VIEWER', name: 'Rahul Sharma (Employee)', email: 'viewer@example.com', pass: 'Viewer@123', color: 'bg-emerald-500 text-white' },
];

export default function Navbar({ onMenuClick, currentPage, onOpenCommandPalette }) {
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const roleMenuRef = useRef(null);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);

  useEffect(() => {
    if (!roleMenuOpen) return undefined;
    const handlePointerDown = (e) => {
      if (roleMenuRef.current && !roleMenuRef.current.contains(e.target)) {
        setRoleMenuOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setRoleMenuOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [roleMenuOpen]);

  const handleLogout = async () => {
    await dispatch(logout());
    toast.success('Logged out successfully');
    navigate('/login');
  };

  const handleSwitchRole = async (target) => {
    setRoleMenuOpen(false);
    try {
      const res = await dispatch(login({ email: target.email, password: target.pass })).unwrap();
      toast.success(`Switched role to ${target.role} (${target.name})`);
    } catch (err) {
      toast.error(err || 'Failed to switch role');
    }
  };

  const roleColors = {
    ADMIN: 'bg-red-100 text-red-700 border-red-300',
    MANAGER: 'bg-amber-100 text-amber-700 border-amber-300',
    HR: 'bg-pink-100 text-pink-700 border-pink-300',
    IT: 'bg-sky-100 text-sky-700 border-sky-300',
    ACCOUNTS: 'bg-violet-100 text-violet-700 border-violet-300',
    VIEWER: 'bg-emerald-100 text-emerald-700 border-emerald-300',
  };

  return (
    <header className="bg-white/90 backdrop-blur-md border-b border-slate-200 h-16 flex items-center justify-between px-4 md:px-6 sticky top-0 z-30">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="lg:hidden text-slate-500 hover:text-slate-700 p-2 hover:bg-slate-100 rounded-lg transition-colors"
          aria-label="Toggle menu"
        >
          <FiMenu className="text-xl" />
        </button>
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <p className="text-[11px] font-bold text-indigo-600 uppercase tracking-wider">KN AssetFlow · Enterprise</p>
          </div>
          <p className="text-base font-bold text-slate-900 leading-tight">{currentPage || 'Dashboard Hub'}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {/* Command Palette Trigger */}
        <button
          onClick={onOpenCommandPalette}
          className="hidden md:flex items-center gap-2.5 px-3 py-1.5 rounded-xl border border-slate-200/90 bg-slate-50/80 hover:bg-slate-100/90 text-xs text-slate-400 hover:text-slate-600 transition-all shadow-sm w-48 lg:w-64 justify-between group"
          title="Press Ctrl + K to launch Command Palette"
        >
          <span className="flex items-center gap-2 truncate">
            <FiSearch className="text-slate-400 group-hover:text-indigo-600 transition-colors" />
            <span className="truncate">Command search...</span>
          </span>
          <kbd className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-500 shadow-sm">
            Ctrl K
          </kbd>
        </button>

        {/* Notifications Bell */}
        <NotificationBell />
        {/* Role Quick-Switcher Modal/Dropdown */}
        <div className="relative" ref={roleMenuRef}>
          <button
            onClick={() => setRoleMenuOpen(!roleMenuOpen)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 transition-colors shadow-sm"
            title="Switch User Role for Testing"
            aria-haspopup="menu"
            aria-expanded={roleMenuOpen}
          >
            <FiUsers className="text-indigo-600" />
            <span className="hidden sm:inline">Switch Persona:</span>
            <span className="font-bold text-indigo-700">{user?.role}</span>
            <FiChevronDown className={`text-slate-400 transition-transform ${roleMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {roleMenuOpen && (
            <div
              className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-xl shadow-xl z-50 py-1.5 animate-fade-in"
              role="menu"
              aria-label="Role Simulator"
            >
              <div className="px-3 py-1.5 border-b border-slate-100">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Live Role Simulator</p>
                <p className="text-[11px] text-slate-500">Test workflows as different approvers:</p>
              </div>
              <div className="max-h-60 overflow-y-auto py-1">
                {DEMO_USERS.map((u) => {
                  const isActive = user?.role === u.role;
                  return (
                    <button
                      key={u.role}
                      onClick={() => handleSwitchRole(u)}
                      role="menuitem"
                      className={`w-full flex items-center justify-between px-3 py-2 text-left text-xs transition-colors hover:bg-indigo-50/70 ${
                        isActive ? 'bg-indigo-50 font-semibold text-indigo-900' : 'text-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${u.color}`}>
                          {u.role.charAt(0)}
                        </span>
                        <div>
                          <p className="leading-tight">{u.name}</p>
                          <p className="text-[10px] text-slate-400">{u.role}</p>
                        </div>
                      </div>
                      {isActive && <FiCheck className="text-indigo-600 text-sm" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* User Info Badge */}
        <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-slate-200">
          <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-full flex items-center justify-center text-xs font-bold text-white shadow-sm">
            {user?.name?.charAt(0).toUpperCase()}
          </div>
          <div className="hidden md:block">
            <p className="text-xs font-semibold text-slate-800 leading-tight">{user?.name}</p>
            <span className={`inline-block px-1.5 py-0.2 rounded border text-[9px] font-bold uppercase ${roleColors[user?.role] || 'bg-slate-100 text-slate-700'}`}>
              {user?.role}
            </span>
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-red-600 p-2 hover:bg-red-50 rounded-lg transition-colors font-medium"
          title="Logout"
          aria-label="Logout"
        >
          <FiLogOut />
          <span className="hidden md:inline">Logout</span>
        </button>
      </div>
    </header>
  );
}
