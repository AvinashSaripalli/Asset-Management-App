import { useState, useEffect, useRef, useCallback } from 'react';
import { FiBell, FiCheck, FiCheckCircle, FiX, FiTool, FiRepeat, FiTrash2, FiCornerDownLeft, FiShoppingCart, FiAlertTriangle, FiPackage, FiCheckSquare } from 'react-icons/fi';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { fetchUnreadCount, fetchNotifications, markAsRead, markAllAsRead } from '../../features/notifications/notificationSlice';
import { formatDistanceToNow } from 'date-fns';

const TYPE_ICONS = {
  APPROVAL_REQUIRED: { icon: FiCheckCircle, color: 'text-amber-500 bg-amber-50 border-amber-100' },
  REQUEST_REJECTED: { icon: FiX, color: 'text-rose-500 bg-rose-50 border-rose-100' },
  ASSIGNMENT_READY: { icon: FiCheck, color: 'text-emerald-500 bg-emerald-50 border-emerald-100' },
  ASSET_ASSIGNED: { icon: FiCheck, color: 'text-emerald-500 bg-emerald-50 border-emerald-100' },
  REPAIR_STATUS: { icon: FiTool, color: 'text-sky-500 bg-sky-50 border-sky-100' },
  REPAIR_REJECTED: { icon: FiX, color: 'text-rose-500 bg-rose-50 border-rose-100' },
  RETURN_PENDING: { icon: FiCornerDownLeft, color: 'text-pink-500 bg-pink-50 border-pink-100' },
  RETURN_READY: { icon: FiCornerDownLeft, color: 'text-pink-500 bg-pink-50 border-pink-100' },
  RETURN_COMPLETED: { icon: FiCheck, color: 'text-emerald-500 bg-emerald-50 border-emerald-100' },
  RETURN_REJECTED: { icon: FiX, color: 'text-rose-500 bg-rose-50 border-rose-100' },
  TRANSFER_COMPLETED: { icon: FiRepeat, color: 'text-indigo-500 bg-indigo-50 border-indigo-100' },
  TRANSFER_REJECTED: { icon: FiX, color: 'text-rose-500 bg-rose-50 border-rose-100' },
  DISPOSAL_COMPLETED: { icon: FiTrash2, color: 'text-slate-500 bg-slate-50 border-slate-100' },
  DISPOSAL_REJECTED: { icon: FiX, color: 'text-rose-500 bg-rose-50 border-rose-100' },
  PROCUREMENT_DELIVERED: { icon: FiShoppingCart, color: 'text-orange-500 bg-orange-50 border-orange-100' },
  PROCUREMENT_CONVERTED: { icon: FiPackage, color: 'text-purple-500 bg-purple-50 border-purple-100' },
  REQUEST_ACCEPTED: { icon: FiCheck, color: 'text-emerald-500 bg-emerald-50 border-emerald-100' },
  REPAIR_COMPLETED: { icon: FiTool, color: 'text-emerald-500 bg-emerald-50 border-emerald-100' },
};

const fallbackIcon = { icon: FiAlertTriangle, color: 'text-slate-500 bg-slate-50 border-slate-100' };

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const { items, unreadCount } = useSelector((state) => state.notifications);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const dropdownRef = useRef(null);

  const pollCount = useCallback(() => {
    dispatch(fetchUnreadCount());
  }, [dispatch]);

  useEffect(() => {
    pollCount();
    const interval = setInterval(pollCount, 30000);
    return () => clearInterval(interval);
  }, [pollCount]);

  useEffect(() => {
    if (open) {
      dispatch(fetchNotifications({ limit: 20 }));
    }
  }, [open, dispatch]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAll = async () => {
    await dispatch(markAllAsRead());
  };

  const handleItemClick = (n) => {
    if (!n.read) dispatch(markAsRead(n.id));
    setOpen(false);
    const routes = {
      AssetRequest: '/approvals',
      RepairRequest: '/repairs',
      ReturnRequest: '/returns',
      CompanyTransfer: '/transfers/company',
      DisposalRequest: '/disposals',
      Asset: '/assets',
    };
    const route = routes[n.entityType];
    if (route) navigate(route);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setOpen(!open)}
        className="relative p-2 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-colors"
        title="Notifications"
        aria-label="View notifications"
      >
        <FiBell className="text-lg" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] flex items-center justify-center px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold ring-2 ring-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-xl z-50 flex flex-col overflow-hidden animate-fadeIn">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50/60">
            <div>
              <p className="text-sm font-bold text-slate-900">Notifications</p>
              {unreadCount > 0 && (
                <p className="text-[11px] text-slate-500">{unreadCount} unread</p>
              )}
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAll}
                  className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 hover:underline flex items-center gap-1"
                >
                  <FiCheckSquare className="text-xs" /> Mark all read
                </button>
              )}
              <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-slate-600 p-1 rounded" aria-label="Close">
                <FiX className="text-sm" />
              </button>
            </div>
          </div>

          <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-50">
            {items.length === 0 ? (
              <div className="px-4 py-12 text-center">
                <FiBell className="mx-auto text-3xl text-slate-200 mb-2" />
                <p className="text-sm font-medium text-slate-500">No notifications yet</p>
                <p className="text-[11px] text-slate-400">Activity from approvals, repairs, and transfers will appear here.</p>
              </div>
            ) : (
              items.map((n) => {
                const { icon: Icon, color } = TYPE_ICONS[n.type] || fallbackIcon;
                return (
                  <button
                    key={n.id}
                    onClick={() => handleItemClick(n)}
                    className={`w-full flex items-start gap-3 px-4 py-3 text-left transition-colors ${
                      n.read ? 'bg-white hover:bg-slate-50' : 'bg-indigo-50/40 hover:bg-indigo-50/70'
                    }`}
                  >
                    <span className={`w-8 h-8 flex-shrink-0 rounded-lg border flex items-center justify-center ${color}`}>
                      <Icon className="text-sm" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className={`text-[12px] leading-snug ${n.read ? 'text-slate-700' : 'font-semibold text-slate-900'}`}>
                          {n.title}
                        </p>
                        {!n.read && <span className="w-2 h-2 mt-1 flex-shrink-0 rounded-full bg-indigo-500" />}
                      </div>
                      <p className="text-[11px] text-slate-500 leading-snug mt-0.5 line-clamp-2">{n.message}</p>
                      <p className="text-[10px] text-slate-400 mt-1">
                        {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
