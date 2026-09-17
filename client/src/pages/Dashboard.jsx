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
  FiCheckCircle,
  FiShoppingCart,
  FiTool,
  FiCornerDownLeft,
  FiRepeat,
  FiUserCheck,
  FiTrash2,
  FiBarChart2,
  FiArrowUpRight,
  FiClock,
  FiAlertTriangle,
  FiDollarSign,
} from 'react-icons/fi';
import API from '../services/api';
import { formatCurrency } from '../utils/helpers';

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

        const allApprs = Array.isArray(apprRes.data.data) ? apprRes.data.data : apprRes.data.requests || [];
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

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const lifecycleCards = [
    {
      title: 'All Assets Register',
      desc: 'Master inventory with saved views & filters',
      icon: FiBox,
      to: '/assets',
      count: stats?.totalAssets ?? 0,
      color: 'from-blue-600 to-indigo-700',
      tag: 'Inventory',
    },
    {
      title: 'New Asset Registration',
      desc: 'Guided wizard to onboard new hardware',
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
      desc: 'Manager → Accounts → IT 3-stage chain',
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
      title: 'Reports & Analytics',
      desc: '5 executive reports with CSV export',
      icon: FiBarChart2,
      to: '/reports',
      color: 'from-violet-600 to-purple-700',
      tag: 'Reporting',
    },
  ];

  const kpis = [
    {
      label: 'Total Assets',
      value: (stats?.totalAssets ?? 0).toLocaleString(),
      caption: 'Tracked in master register',
      icon: FiBox,
      tile: 'from-indigo-50 to-blue-50 text-indigo-600',
    },
    {
      label: 'Total Valuation',
      value: formatCurrency(stats?.totalValue),
      caption: 'Gross book cost',
      icon: FiDollarSign,
      tile: 'from-emerald-50 to-teal-50 text-emerald-600',
    },
    {
      label: 'Pending Sign-Offs',
      value: pendingApprovalsCount.toLocaleString(),
      caption: pendingApprovalsCount > 0 ? 'Actions awaiting your role' : 'All workflows clear',
      icon: FiCheckCircle,
      tile: 'from-purple-50 to-violet-50 text-purple-600',
    },
    {
      label: 'Active Repairs',
      value: repairsCount.toLocaleString(),
      caption: 'Maintenance pipeline',
      icon: FiTool,
      tile: 'from-amber-50 to-orange-50 text-amber-600',
    },
  ];

  const statusChartData = Object.entries(stats?.assetsByStatus || {}).map(([status, value]) => ({
    name: status,
    value,
    color: STATUS_COLORS[status] || '#94a3b8',
  }));

  const categoryChartData = (stats?.categoryBreakdown || []).map((c) => ({
    name: c.name,
    count: c.count,
  }));

  if (loading && !stats) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Spinner size="lg" label="Gathering enterprise insights…" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Executive Welcome & Persona Banner */}
      <div className="relative overflow-hidden bg-slate-950 p-6 sm:p-8 rounded-3xl border border-slate-800 text-white shadow-xl">
        <div className="absolute -top-24 -right-16 w-96 h-96 bg-indigo-600/20 rounded-full blur-3xl" />
        <div className="absolute -bottom-32 -left-16 w-96 h-96 bg-violet-600/10 rounded-full blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.04] pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
            backgroundSize: '42px 42px',
          }}
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-mono text-[11px] font-semibold uppercase tracking-wider">
                KN AssetFlow · Enterprise
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/10 text-slate-300 border border-white/10 text-[11px] font-semibold">
                {user?.role}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              {greeting}, {user?.name?.split(' ')[0] || 'there'} <span className="text-indigo-400">👋</span>
            </h1>
            <p className="text-slate-400 text-xs sm:text-sm max-w-2xl leading-relaxed">
              <span className="font-medium text-slate-300">{todayLabel}</span> · KN Asset Management coordinates your
              company's entire fixed-asset lifecycle — from procurement to disposal — with multi-role sign-offs and full
              audit traceability.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/approvals"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-slate-900 text-xs font-bold hover:bg-slate-100 transition-colors shadow-lg"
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
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-colors shadow-lg shadow-indigo-600/40"
            >
              <FiPlusCircle className="text-sm" /> New Asset Request
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Stats Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="group bg-white p-5 rounded-2xl border border-slate-200 shadow-card hover:shadow-lifted hover:-translate-y-0.5 transition-all duration-300"
            >
              <div className="flex items-start justify-between">
                <div className={`icon-tile bg-gradient-to-br ${kpi.tile} group-hover:scale-105 transition-transform duration-300`}>
                  <Icon className="text-xl" />
                </div>
              </div>
              <p className="mt-4 text-3xl font-black text-slate-900 tracking-tight leading-none">{kpi.value}</p>
              <p className="mt-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">{kpi.label}</p>
              <p className="mt-0.5 text-[10px] text-slate-400">{kpi.caption}</p>
            </div>
          );
        })}
      </div>

      {/* Bento Navigation Grid (10 Modules) */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Fixed Asset Lifecycle Hub</h2>
            <p className="text-xs text-slate-400">Direct access to every stage of your asset ecosystem</p>
          </div>
          <span className="chip bg-indigo-50 text-indigo-600 border border-indigo-100">10 Enterprise Modules</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {lifecycleCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.to}
                to={card.to}
                className="group relative bg-white p-5 rounded-2xl border border-slate-200 shadow-card hover:shadow-lifted hover:border-indigo-200 hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between overflow-hidden"
              >
                <div className="absolute -top-10 -right-10 w-28 h-28 bg-indigo-50/0 group-hover:bg-indigo-50/70 rounded-full blur-2xl transition-colors duration-300" />
                <div className="space-y-3 relative">
                  <div className="flex items-center justify-between">
                    <div
                      className={`w-10 h-10 rounded-xl bg-gradient-to-br ${card.color} text-white flex items-center justify-center shadow-md group-hover:scale-110 group-hover:rotate-3 transition-transform duration-300`}
                    >
                      <Icon className="text-lg" />
                    </div>
                    <span className="chip bg-slate-100 text-slate-500">{card.tag}</span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center justify-between gap-2">
                      <span className="group-hover:text-indigo-600 transition-colors">{card.title}</span>
                      <FiArrowUpRight className="text-slate-300 group-hover:text-indigo-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all text-sm flex-shrink-0" />
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 leading-snug line-clamp-2">{card.desc}</p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between relative">
                  {card.count !== undefined ? (
                    <div className="text-xs">
                      <span className="text-slate-400 text-[10px]">Active Records: </span>
                      <span className="font-bold text-slate-800">{card.count.toLocaleString()}</span>
                    </div>
                  ) : card.badge ? (
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${card.badgeColor}`}>
                      {card.badge}
                    </span>
                  ) : (
                    <span className="text-[11px] font-semibold text-indigo-600">Open Module →</span>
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
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-card space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Asset Status Distribution</h3>
              <p className="text-xs text-slate-400">Real-time inventory state</p>
            </div>
            <span className="chip bg-indigo-50 text-indigo-600 border border-indigo-100">
              {(stats?.totalAssets ?? 0).toLocaleString()} Assets
            </span>
          </div>

          <div className="relative h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusChartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={84}
                  innerRadius={52}
                  paddingAngle={3}
                  strokeWidth={2}
                >
                  {statusChartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value, name) => [`${value} Assets`, name]}
                  contentStyle={{ backgroundColor: '#fff', borderRadius: '12px', fontSize: '12px', border: '1px solid #e2e8f0', boxShadow: '0 10px 24px -8px rgba(15,23,42,0.15)' }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-black text-slate-900">{(stats?.totalAssets ?? 0).toLocaleString()}</span>
              <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Total Assets</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs pt-3 border-t border-slate-100">
            {statusChartData.map((s) => (
              <div key={s.name} className="flex items-center gap-2 bg-slate-50/80 border border-slate-100 rounded-lg px-2.5 py-1.5">
                <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: s.color }} />
                <span className="text-slate-600 font-medium truncate">
                  {s.name.replace(/_/g, ' ')} · <strong className="text-slate-900">{s.value}</strong>
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Category Breakdown */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-card space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Top Hardware Categories</h3>
              <p className="text-xs text-slate-400">Asset count by category</p>
            </div>
            <Link to="/assets" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline">
              View All Assets →
            </Link>
          </div>

          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData.slice(0, 6)} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                <XAxis dataKey="name" angle={-25} textAnchor="end" interval={0} tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} allowDecimals={false} />
                <Tooltip
                  formatter={(value) => [`${value} Assets`, 'Count']}
                  cursor={{ fill: 'rgba(99,102,241,0.06)' }}
                  contentStyle={{ backgroundColor: '#fff', borderRadius: '12px', fontSize: '12px', border: '1px solid #e2e8f0', boxShadow: '0 10px 24px -8px rgba(15,23,42,0.15)' }}
                />
                <Bar dataKey="count" fill="#6366f1" radius={[6, 6, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}