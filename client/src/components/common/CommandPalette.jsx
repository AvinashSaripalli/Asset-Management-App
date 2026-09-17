import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  FiSearch,
  FiBox,
  FiPlusCircle,
  FiCheckCircle,
  FiInbox,
  FiShoppingCart,
  FiTool,
  FiCornerDownLeft,
  FiRepeat,
  FiTrash2,
  FiBarChart2,
  FiSettings,
  FiFileText,
  FiUsers,
  FiArrowRight,
  FiX,
  FiCommand,
} from 'react-icons/fi';
import { login } from '../../features/auth/authSlice';
import API from '../../services/api';
import toast from 'react-hot-toast';

const DEMO_USERS = [
  { role: 'ADMIN', name: 'Suresh Kumar (Admin)', email: 'admin@example.com', pass: 'Admin@123' },
  { role: 'MANAGER', name: 'Ananya Roy (Manager)', email: 'manager@example.com', pass: 'Manager@123' },
  { role: 'HR', name: 'Pooja Verma (HR Lead)', email: 'hr@example.com', pass: 'Hr@12345' },
  { role: 'IT', name: 'Kiran Reddy (IT Admin)', email: 'it@example.com', pass: 'It@12345' },
  { role: 'ACCOUNTS', name: 'Deepak Mehta (Accounts)', email: 'accounts@example.com', pass: 'Accounts@123' },
  { role: 'VIEWER', name: 'Rahul Sharma (Employee)', email: 'viewer@example.com', pass: 'Viewer@123' },
];

const NAVIGATION_ITEMS = [
  { title: 'Dashboard Hub', desc: 'Overview, live KPIs, charts & bento hub', to: '/dashboard', icon: FiBox, group: 'Navigation' },
  { title: 'Asset Register', desc: 'Full inventory register with 10 saved filters', to: '/assets', icon: FiBox, group: 'Navigation' },
  { title: 'Register New Asset', desc: '10-tab enterprise asset registration wizard', to: '/assets/new', icon: FiPlusCircle, group: 'Actions' },
  { title: 'Approvals Center', desc: 'Pending approvals for Manager, HR, IT & Accounts', to: '/approvals', icon: FiCheckCircle, group: 'Navigation' },
  { title: 'New Asset Request', desc: 'Submit a new equipment or hardware requisition', to: '/requests/new', icon: FiPlusCircle, group: 'Actions' },
  { title: 'My Requests', desc: 'Track requisition history and approval logs', to: '/my-requests', icon: FiInbox, group: 'Navigation' },
  { title: 'Procurement Register', desc: 'PO tracking, quotes, quotes comparison & delivery checklists', to: '/procurement', icon: FiShoppingCart, group: 'Lifecycle' },
  { title: 'Repair Workflow', desc: 'Hardware diagnostics, vendor quotes & 3-stage repair approvals', to: '/repairs', icon: FiTool, group: 'Lifecycle' },
  { title: 'Asset Returns', desc: 'Return assets, IT physical inspection & HR signoff', to: '/returns', icon: FiCornerDownLeft, group: 'Lifecycle' },
  { title: 'Inter-Company Transfer', desc: 'Cross-entity re-tagging & multi-branch transfer', to: '/transfers/company', icon: FiRepeat, group: 'Lifecycle' },
  { title: 'User-to-User Transfer', desc: 'Direct employee custody handovers with IT verification', to: '/transfers/user', icon: FiRepeat, group: 'Lifecycle' },
  { title: 'Disposal Register', desc: 'Retirement, scrap, salvage recovery & write-offs', to: '/disposals', icon: FiTrash2, group: 'Lifecycle' },
  { title: 'Reports & Analytics', desc: '5 executive management reports with CSV export', to: '/reports', icon: FiBarChart2, group: 'Analytics' },
  { title: 'Audit Trail', desc: 'System-wide chronological tamper-evident logs', to: '/audit-log', icon: FiFileText, group: 'Administration' },
  { title: 'Settings & Entities', desc: 'Companies, departments, depreciation and configurations', to: '/settings', icon: FiSettings, group: 'Administration' },
];

export default function CommandPalette({ isOpen, onClose }) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [liveAssets, setLiveAssets] = useState([]);
  const [searchingAssets, setSearchingAssets] = useState(false);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setLiveAssets([]);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Live asset search when query is >= 2 chars
  useEffect(() => {
    if (!query.trim() || query.length < 2) {
      setLiveAssets([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearchingAssets(true);
      try {
        const res = await API.get(`/assets?search=${encodeURIComponent(query)}&limit=5`);
        const assetsList = Array.isArray(res.data.data) ? res.data.data : res.data.data?.assets || res.data.assets || [];
        setLiveAssets(assetsList);
      } catch (e) {
        // ignore
      } finally {
        setSearchingAssets(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  // Filter items
  const cleanQ = query.toLowerCase().trim();
  const filteredNav = NAVIGATION_ITEMS.filter(
    (item) => item.title.toLowerCase().includes(cleanQ) || item.desc.toLowerCase().includes(cleanQ)
  );

  const filteredRoles = DEMO_USERS.filter(
    (u) =>
      cleanQ.startsWith('switch') ||
      cleanQ.startsWith('role') ||
      u.name.toLowerCase().includes(cleanQ) ||
      u.role.toLowerCase().includes(cleanQ)
  );

  // Combine items
  const allItems = [
    ...filteredNav.map((item) => ({ type: 'NAV', ...item })),
    ...liveAssets.map((asset) => ({
      type: 'ASSET',
      title: `${asset.name} (${asset.assetCode})`,
      desc: `${asset.brand || ''} ${asset.model || ''} • Status: ${asset.status}`,
      asset,
      to: `/assets/${asset.id}`,
      icon: FiBox,
      group: 'Assets Found',
    })),
    ...filteredRoles.map((u) => ({
      type: 'ROLE',
      title: `Switch Persona to ${u.name}`,
      desc: `Log in as ${u.role} (${u.email})`,
      userObj: u,
      icon: FiUsers,
      group: 'Role Switcher',
    })),
  ];

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!isOpen) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % (allItems.length || 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + allItems.length) % (allItems.length || 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const selected = allItems[selectedIndex];
        if (selected) {
          executeItem(selected);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, allItems, selectedIndex]);

  const executeItem = async (item) => {
    onClose();
    if (item.type === 'NAV' || item.type === 'ASSET') {
      navigate(item.to);
    } else if (item.type === 'ROLE') {
      try {
        await dispatch(login({ email: item.userObj.email, password: item.userObj.pass })).unwrap();
        toast.success(`Active persona: ${item.userObj.name} (${item.userObj.role})`);
      } catch (err) {
        toast.error(err || 'Failed to switch role');
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity animate-fade-in"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden z-10 animate-fade-scale">
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 gap-3">
          <FiSearch className="text-indigo-600 text-lg flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Type a command, jump to page, search asset or persona..."
            className="w-full bg-transparent text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
            >
              <FiX className="text-sm" />
            </button>
          )}
          <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 flex-shrink-0">
            ESC
          </span>
        </div>

        {/* Results List */}
        <div ref={listRef} className="max-h-[60vh] overflow-y-auto p-2 scrollbar-thin scrollbar-thumb-slate-200">
          {allItems.length === 0 ? (
            <div className="py-12 text-center text-slate-400">
              <FiCommand className="mx-auto text-3xl mb-2 text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-medium">No results found for &ldquo;{query}&rdquo;</p>
              <p className="text-xs text-slate-400 mt-1">Try &ldquo;Asset&rdquo;, &ldquo;Repair&rdquo;, or &ldquo;Switch&rdquo;</p>
            </div>
          ) : (
            <div className="space-y-1">
              {allItems.map((item, index) => {
                const isSelected = index === selectedIndex;
                const IconComponent = item.icon || FiBox;
                return (
                  <button
                    key={`${item.type}-${item.title}-${index}`}
                    onClick={() => executeItem(item)}
                    onMouseEnter={() => setSelectedIndex(index)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-left transition-all ${
                      isSelected
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        <IconComponent className="text-sm" />
                      </div>
                      <div className="min-w-0 truncate">
                        <p className={`text-xs font-semibold truncate ${isSelected ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                          {item.title}
                        </p>
                        <p className={`text-[11px] truncate ${isSelected ? 'text-indigo-100' : 'text-slate-400'}`}>
                          {item.desc}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                      <span
                        className={`text-[9px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-md ${
                          isSelected
                            ? 'bg-indigo-700/50 text-indigo-100'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                        }`}
                      >
                        {item.group || item.type}
                      </span>
                      {isSelected && <FiArrowRight className="text-xs text-white" />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer shortcuts hint */}
        <div className="px-4 py-2 bg-slate-50 dark:bg-slate-950/50 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[9px]">↑</kbd>
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[9px]">↓</kbd>
              <span>Navigate</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[9px]">↵</kbd>
              <span>Select</span>
            </span>
          </div>
          <span className="font-mono text-[10px] text-indigo-500">KN AssetFlow Quick Command</span>
        </div>
      </div>
    </div>
  );
}
