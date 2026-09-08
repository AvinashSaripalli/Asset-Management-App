import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchStats, fetchDepreciation } from '../features/dashboard/dashboardSlice';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
} from 'recharts';
import Spinner from '../components/common/Spinner';
import { Link } from 'react-router-dom';
import {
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
  FiUserPlus,
  FiUserMinus,
  FiBarChart2,
  FiArrowUpRight,
  FiShield,
  FiClock,
  FiAlertTriangle,
  FiDollarSign,
} from 'react-icons/fi';
import API from '../services/api';

const STATUS_COLORS = {
  AVAILABLE: '#10b981',
  ASSIGNED: '#3b82f6',
  RESERVED: '#f59e0b',
  UNDER_REPAIR: '#ef4444',
  DISPOSED: '#64748b',
  LOST: '#dc2626',
};

export default function Dashboard() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { stats, loading } = useSelector((state) => state.dashboard);

  const [pendingApprovalsCount, setPendingApprovalsCount] = useState(0);
  const [repairsCount, setRepairsCount] = useState(0);
  const [returnsCount, setReturnsCount] = useState(0);
  const [procurementCount, setProcurementCount] = useState(0);

  useEffect(() => {
    dispatch(fetchStats());
    dispatch(fetchDepreciation());

    // Load counts for bento hub
    const loadLiveCounters = async () => {
      try {
        const [apprRes, repRes, retRes, procRes] = await Promise.all([
          API.get('/requests?status=pending_hr,reserve_manager_pending,it_checking,final_manager_pending,accounts_pending'),
          API.get('/repairs'),
          API.get('/returns'),
          API.get('/procurements'),
        ]);

        const allApprs = apprRes.data.requests || [];
        setPendingApprovalsCount(allApprs.length);
        setRepairsCount((repRes.data.data || []).filter((r) => !['completed', 'unrepairable'].includes(r.status)).length);
        setReturnsCount((retRes.data.data || []).filter((r) => r.status !== 'completed').length);
        setProcurementCount((procRes.data.data || []).filter((p) => p.status !== 'closed').length);
      } catch (err) {
        console.error('Failed to fetch module counters', err);
      }
    };

    loadLiveCounters();
  }, [dispatch]);

  const lifecycleCards = [
    {
      title: 'All Assets Register',
      desc: 'Master inventory, 10 saved views & filters',
      icon: FiBox,
      to: '/assets',
      count: stats?.totalAssets ?? 0,
      color: 'from-blue-600 to-indigo-700',
      tag: 'Inventory',
    },
    {
      title: 'New Asset Registration',
      desc: '10-tab wizard to onboard new hardware',
      icon: FiPlusCircle,
      to: '/assets/new',
      color: 'from-emerald-600 to-teal-700',
      tag: 'Onboarding',
    },
    {
      title: 'Approvals Center',
      desc: 'Role-aware queue for Manager, HR, IT & Accounts',
      icon: FiCheckCircle,
      to: '/approvals',
      badge: pendingApprovalsCount > 0 ? `${pendingApprovalsCount} Action Items` : 'All Clear',
      badgeColor: pendingApprovalsCount > 0 ? 'bg-rose-500 text-white animate-pulse' : 'bg-emerald-500/20 text-emerald-300',
      color: 'from-purple-600 to-indigo-700',
      tag: 'Workflows',
    },
    {
      title: 'Procurement Module',
      desc: 'POs, quotes, checklist & delivery check',
      icon: FiShoppingCart,
      to: '/procurement',
      count: procurementCount,
      color: 'from-amber-600 to-orange-700',
      tag: 'Commercial',
    },
    {
      title: 'Repair Workflow',
      desc: 'Manager $\\to$ Accounts $\\to$ IT 3-stage chain',
      icon: FiTool,
      to: '/repairs',
      count: repairsCount,
      color: 'from-rose-600 to-red-700',
      tag: 'Maintenance',
    },
    {
      title: 'Asset Return',
      desc: 'HR return with IT physical inspection',
      icon: FiCornerDownLeft,
      to: '/returns',
      count: returnsCount,
      color: 'from-pink-600 to-rose-700',
      tag: 'Recovery',
    },
    {
      title: 'Inter-Company Transfer',
      desc: 'Move assets between legal entities',
      icon: FiRepeat,
      to: '/transfers/company',
      color: 'from-indigo-600 to-sky-700',
      tag: 'Entity Re-tag',
    },
    {
      title: 'User-to-User Transfer',
      desc: 'Direct IT physical custody handover',
      icon: FiUserCheck,
      to: '/transfers/user',
      color: 'from-sky-600 to-cyan-700',
      tag: 'Fast Custody',
    },
    {
      title: 'Disposal Register',
      desc: 'Scrap, sell, or write off retired units',
      icon: FiTrash2,
      to: '/disposals',
      color: 'from-slate-700 to-slate-900',
      tag: 'Compliance',
    },
    {
      title: 'Employee Onboarding',
      desc: 'Joiner IT & HR provisioning checklist',
      icon: FiUserPlus,
      to: '/onboarding',
      color: 'from-teal-600 to-emerald-700',
      tag: 'Joiners',
    },
    {
      title: 'Employee Offboarding',
      desc: 'System deactivation & mandatory asset recovery',
      icon: FiUserMinus,
      to: '/exit',
      color: 'from-red-600 to-pink-700',
      tag: 'Leavers',
    },
    {
      title: 'Reports & Analytics',
      desc: '5 Executive management reports with CSV export',
      icon: FiBarChart2,
      to: '/reports',
      color: 'from-violet-600 to-purple-700',
      tag: 'Reporting',
    },
  ];

  const statusChartData = (stats?.statusDistribution || []).map((s) => ({
    name: s.status,
    value: s._count.id,
    color: STATUS_COLORS[s.status] || '#94a3b8',
  }));

  const categoryChartData = (stats?.categoryDistribution || []).map((c) => ({
    name: c.category?.name || 'Uncategorized',
    count: c._count.id,
  }));

  return (
    <div className="space-y-6">
      {/* Executive Welcome & Persona Banner */}
      <div className="relative overflow-hidden bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-900 text-white p-6 sm:p-8 rounded-3xl border border-slate-800 shadow-xl">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/30 text-indigo-300 font-mono text-[11px] font-semibold tracking-wider uppercase border border-indigo-500/40">
                Enterprise Hub • Bitrix24 Engine
              </span>
              <span className="px-2 py-0.5 rounded-full bg-white/10 text-slate-300 text-[11px] font-semibold">
                Role: {user?.role}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Welcome back, {user?.name}
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm max-w-2xl leading-relaxed">
              KN Asset Management coordinates your entire company fixed-asset lifecycle from procurement to disposal
              with multi-role sign-offs and full audit traceability.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/approvals"
              className="px-4 py-2.5 rounded-xl bg-white text-slate-900 text-xs font-bold hover:bg-slate-100 transition-colors shadow-lg flex items-center gap-2"
            >
              <FiCheckCircle className="text-indigo-600 text-sm" />
              Approvals Center
              {pendingApprovalsCount > 0 && (
                <span className="w-5 h-5 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center font-bold">
                  {pendingApprovalsCount}
                </span>
              )}
            </Link>
            <Link
              to="/requests/new"
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors shadow-lg shadow-indigo-600/30 flex items-center gap-2"
            >
              <FiPlusCircle className="text-sm" /> New Asset Request
            </Link>
          </div>
        </div>

        {/* Decorative background glow */}
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* KPI Stats Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-xl">
            <FiBox />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Total Assets</span>
            <p className="text-2xl font-black text-slate-900 leading-tight">{stats?.totalAssets ?? 0}</p>
            <span className="text-[10px] text-emerald-600 font-bold">Tracked in Master Register</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xl">
            <FiDollarSign />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Total Valuation</span>
            <p className="text-2xl font-black text-slate-900 leading-tight">
              ₹{Number(stats?.totalValue ?? 0).toLocaleString()}
            </p>
            <span className="text-[10px] text-slate-500">Gross Book Cost</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center text-xl">
            <FiCheckCircle />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Pending Sign-Offs</span>
            <p className="text-2xl font-black text-slate-900 leading-tight">{pendingApprovalsCount}</p>
            <span className="text-[10px] text-purple-600 font-bold">Across 6 Lifecycle Chains</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-xl">
            <FiTool />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Active Repairs</span>
            <p className="text-2xl font-black text-slate-900 leading-tight">{repairsCount}</p>
            <span className="text-[10px] text-amber-600 font-bold">Maintenance Pipeline</span>
          </div>
        </div>
      </div>

      {/* Bento Navigation Grid (12 Modules) */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Fixed Asset Lifecycle Hub (12 Modules)</h2>
            <p className="text-xs text-slate-400">Direct access to every stage of your asset ecosystem</p>
          </div>
          <span className="text-xs font-semibold text-indigo-600 font-mono">13 SCREENS INTEGRATED</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {lifecycleCards.map((card, idx) => {
            const Icon = card.icon;
            return (
              <Link
                key={idx}
                to={card.to}
                className="group relative bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-xl hover:border-indigo-300 transition-all duration-200 flex flex-col justify-between overflow-hidden"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div
                      className={`w-10 h-10 rounded-xl bg-gradient-to-br ${card.color} text-white flex items-center justify-center shadow-md shadow-indigo-500/20 group-hover:scale-110 transition-transform`}
                    >
                      <Icon className="text-lg" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                      {card.tag}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition-colors flex items-center justify-between">
                      {card.title}
                      <FiArrowUpRight className="text-slate-300 group-hover:text-indigo-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all text-sm" />
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 leading-snug line-clamp-2">{card.desc}</p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  {card.count !== undefined ? (
                    <div className="text-xs">
                      <span className="text-slate-400 text-[10px]">Active Records: </span>
                      <span className="font-bold text-slate-800">{card.count}</span>
                    </div>
                  ) : card.badge ? (
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${card.badgeColor}`}>
                      {card.badge}
                    </span>
                  ) : (
                    <span className="text-[11px] font-semibold text-indigo-600">Open Module $\to$</span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Analytics Charts & Live Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Status Distribution */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 text-sm">Asset Status Distribution</h3>
            <span className="text-xs text-slate-400">Real-time inventory state</span>
          </div>

          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusChartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  innerRadius={45}
                  paddingAngle={3}
                >
                  {statusChartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value, name) => [`${value} Assets`, name]}
                  contentStyle={{ backgroundColor: '#fff', borderRadius: '12px', fontSize: '12px', border: '1px solid #e2e8f0' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-slate-100">
            {statusChartData.map((s) => (
              <div key={s.name} className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: s.color }} />
                <span className="text-slate-600 truncate">{s.name}: <strong>{s.value}</strong></span>
              </div>
            ))}
          </div>
        </div>

        {/* Category Breakdown */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 text-sm">Top Hardware Categories</h3>
            <Link to="/assets" className="text-xs font-semibold text-indigo-600 hover:underline">
              View All Assets
            </Link>
          </div>

          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData.slice(0, 6)} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                <XAxis dataKey="name" angle={-25} textAnchor="end" interval={0} tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} />
                <Tooltip
                  formatter={(value) => [`${value} Assets`, 'Count']}
                  contentStyle={{ backgroundColor: '#fff', borderRadius: '12px', fontSize: '12px', border: '1px solid #e2e8f0' }}
                />
                <Bar dataKey="count" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
