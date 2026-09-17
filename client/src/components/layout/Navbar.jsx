import { FiMenu, FiLogOut, FiSearch } from 'react-icons/fi';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { logout } from '../../features/auth/authSlice';
import NotificationBell from './NotificationBell';
import toast from 'react-hot-toast';

export default function Navbar({ onMenuClick, currentPage, onOpenCommandPalette }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);

  const handleLogout = async () => {
    await dispatch(logout());
    toast.success('Logged out successfully');
    navigate('/login');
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
