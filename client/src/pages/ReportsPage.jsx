import { useState, useEffect } from 'react';
import {
  FiBarChart2,
  FiDownload,
  FiPrinter,
  FiFileText,
  FiCalendar,
  FiDollarSign,
  FiCheckCircle,
  FiAlertTriangle,
  FiClock,
  FiRefreshCw,
} from 'react-icons/fi';
import API from '../services/api';
import toast from 'react-hot-toast';
import Spinner from '../components/common/Spinner';
import EmptyState from '../components/common/EmptyState';
import PageHeader from '../components/common/PageHeader';
import { formatCurrency } from '../utils/helpers';

export default function ReportsPage() {
  const [activeReport, setActiveReport] = useState('register');
  const [reportData, setReportData] = useState({ summary: {}, data: [] });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const reports = [
    { id: 'register', label: '1. Asset Register Report', desc: 'Master inventory, capital costs & allocation' },
    { id: 'assignment-history', label: '2. Assignment History', desc: 'Complete historical and active custody logs' },
    { id: 'warranty', label: '3. Warranty & AMC Expiry', desc: 'Warranty status, upcoming expirations & AMC terms' },
    { id: 'ageing-depreciation', label: '4. Ageing & Depreciation', desc: 'Asset age, straight-line book value & loss' },
    { id: 'disposal-register', label: '5. Disposal Register', desc: 'Retired, scrapped, and write-off audit trail' },
  ];

  const fetchReport = async (reportId) => {
    try {
      setLoading(true);
      const res = await API.get(`/reports/${reportId}`);
      setReportData(res.data);
    } catch (err) {
      toast.error('Failed to load report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport(activeReport);
    setSearch('');
  }, [activeReport]);

  const exportCSV = () => {
    if (!reportData.data || reportData.data.length === 0) {
      toast.error('No data to export');
      return;
    }

    const rows = reportData.data;
    const headers = Object.keys(rows[0]);
    const csvContent = [
      headers.join(','),
      ...rows.map((r) => headers.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(',')),
    ].join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeReport}-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('CSV downloaded successfully');
  };

  const handlePrint = () => {
    window.print();
  };

  const filteredData = (reportData.data || []).filter((row) => {
    if (!search) return true;
    return Object.values(row).some((val) =>
      String(val).toLowerCase().includes(search.toLowerCase())
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="Executive Management Reports"
        subtitle="Live enterprise analytics: Register, Custody History, Warranty Alerts, Straight-line Depreciation & Disposal"
        icon={FiBarChart2}
        actions={
          <>
            <button
              onClick={() => fetchReport(activeReport)}
              className="p-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 transition-colors"
              title="Refresh"
            >
              <FiRefreshCw />
            </button>
            <button onClick={exportCSV} className="btn-secondary">
              <FiDownload className="text-base" /> Export CSV
            </button>
            <button onClick={handlePrint} className="btn-secondary">
              <FiPrinter className="text-base" /> Print Report
            </button>
          </>
        }
      />

      {/* Report Selector Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 print:hidden text-xs">
        {reports.map((rep) => (
          <button
            key={rep.id}
            onClick={() => setActiveReport(rep.id)}
            className={`p-3 rounded-xl text-left border transition-all ${
              activeReport === rep.id
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/20'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <p className="font-bold leading-snug">{rep.label}</p>
            <p className={`text-[10px] mt-0.5 line-clamp-1 ${activeReport === rep.id ? 'text-indigo-100' : 'text-slate-400'}`}>
              {rep.desc}
            </p>
          </button>
        ))}
      </div>

      {/* KPI Cards Summary */}
      {reportData.summary && Object.keys(reportData.summary).length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Object.entries(reportData.summary).map(([key, val]) => (
            <div key={key} className="card p-4 text-xs">
              <span className="text-slate-400 uppercase tracking-wider font-semibold text-[10px]">
                {key.replace(/([A-Z])/g, ' $1').trim()}
              </span>
              <p className="text-2xl font-black text-slate-900 mt-1.5 tracking-tight">
                {typeof val === 'number' && /cost|value|depreciation|loss/i.test(key)
                  ? formatCurrency(val)
                  : typeof val === 'number'
                  ? val.toLocaleString()
                  : val}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Search Bar */}
      <div className="flex justify-between items-center gap-4 print:hidden">
        <div className="relative w-full max-w-sm">
          <FiFileText className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${filteredData.length} records...`}
            className="input pl-10"
          />
        </div>
        <span className="text-xs text-slate-400 font-medium whitespace-nowrap">Showing {filteredData.length} entries</span>
      </div>

      {/* Table Container */}
      {loading ? (
        <div className="py-12 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : filteredData.length === 0 ? (
        <EmptyState
          icon={FiFileText}
          title="No report records found"
          message="Try adjusting the report type or filters above."
        />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            {/* 1. Register Report View */}
            {activeReport === 'register' && (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase">
                  <tr>
                    <th className="py-3 px-4">Asset ID</th>
                    <th className="py-3 px-4">Asset Name & Category</th>
                    <th className="py-3 px-4">Brand / Model</th>
                    <th className="py-3 px-4">Status & Condition</th>
                    <th className="py-3 px-4">Department & Assignee</th>
                    <th className="py-3 px-4">Purchase Date</th>
                    <th className="py-3 px-4 text-right">Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredData.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">{r.assetCode}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{r.name}</div>
                        <div className="text-[11px] text-slate-400">{r.category} • {r.company}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-700">{r.brand} {r.model}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded font-semibold text-[10px] bg-slate-100 text-slate-700">
                          {r.status}
                        </span>
                        <span className="ml-1 text-[10px] text-slate-400">({r.condition})</span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800">{r.assignedTo}</div>
                        <div className="text-[11px] text-slate-400">{r.department}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {r.purchaseDate ? new Date(r.purchaseDate).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-900">
                        {formatCurrency(r.cost || 0, r.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* 2. Assignment History View */}
            {activeReport === 'assignment-history' && (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase">
                  <tr>
                    <th className="py-3 px-4">Asset</th>
                    <th className="py-3 px-4">Assigned To</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Assigned Date</th>
                    <th className="py-3 px-4">Returned Date</th>
                    <th className="py-3 px-4">Assigned By</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredData.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{r.assetName}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{r.assetCode}</div>
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-800">{r.assignedTo}</td>
                      <td className="py-3 px-4 text-slate-600">{r.department}</td>
                      <td className="py-3 px-4 text-slate-600">
                        {r.assignedDate ? new Date(r.assignedDate).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {r.returnedDate ? new Date(r.returnedDate).toLocaleDateString() : 'Active in Possession'}
                      </td>
                      <td className="py-3 px-4 text-slate-500">{r.assignedBy}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                            r.status === 'Active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* 3. Warranty & AMC Expiry View */}
            {activeReport === 'warranty' && (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase">
                  <tr>
                    <th className="py-3 px-4">Asset ID & Name</th>
                    <th className="py-3 px-4">Vendor</th>
                    <th className="py-3 px-4">Warranty Period</th>
                    <th className="py-3 px-4">AMC Term</th>
                    <th className="py-3 px-4">Days Left</th>
                    <th className="py-3 px-4 text-right">Warranty Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredData.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{r.name}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{r.assetCode}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-700">{r.vendor}</td>
                      <td className="py-3 px-4 text-slate-600">
                        {r.warrantyStart ? new Date(r.warrantyStart).toLocaleDateString() : '—'} →{' '}
                        {r.warrantyEnd ? new Date(r.warrantyEnd).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {r.amcEnd ? new Date(r.amcEnd).toLocaleDateString() : 'No AMC'}
                      </td>
                      <td className="py-3 px-4 font-bold">
                        {r.daysLeft !== null ? (
                          <span className={r.daysLeft < 0 ? 'text-rose-600' : r.daysLeft <= 60 ? 'text-amber-600' : 'text-emerald-600'}>
                            {r.daysLeft} days
                          </span>
                        ) : '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] ${
                            r.status === 'Active'
                              ? 'bg-emerald-100 text-emerald-800'
                              : r.status === 'Expiring Soon'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* 4. Ageing & Depreciation View */}
            {activeReport === 'ageing-depreciation' && (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase">
                  <tr>
                    <th className="py-3 px-4">Asset ID & Name</th>
                    <th className="py-3 px-4">Asset Age</th>
                    <th className="py-3 px-4">Purchase Cost</th>
                    <th className="py-3 px-4">Accumulated Depreciation</th>
                    <th className="py-3 px-4 text-right">Current Book Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredData.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{r.name}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{r.assetCode}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-700 font-medium">{r.ageInYears}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{formatCurrency(r.cost, r.currency)}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 bg-slate-100 rounded-full h-2 overflow-hidden max-w-[100px]">
                            <div
                              className="bg-indigo-600 h-full rounded-full"
                              style={{ width: `${r.depreciationPercent}%` }}
                            />
                          </div>
                          <span className="text-slate-500 text-[11px]">
                            {formatCurrency(r.depreciation, r.currency)} ({r.depreciationPercent}%)
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700">
                        {formatCurrency(r.estimatedValue, r.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* 5. Disposal Register View */}
            {activeReport === 'disposal-register' && (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase">
                  <tr>
                    <th className="py-3 px-4">Disposal ID</th>
                    <th className="py-3 px-4">Asset Name & Code</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Reason</th>
                    <th className="py-3 px-4">Requested & Approved</th>
                    <th className="py-3 px-4">Salvage Value</th>
                    <th className="py-3 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredData.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">{r.disposalNumber}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{r.assetName}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{r.assetCode}</div>
                      </td>
                      <td className="py-3 px-4 font-bold uppercase text-[10px] text-slate-700">{r.method}</td>
                      <td className="py-3 px-4 text-slate-600 max-w-xs truncate">{r.reason}</td>
                      <td className="py-3 px-4 text-[11px]">
                        <div>Req: {r.requestedBy}</div>
                        <div className="text-slate-400">{r.approvedBy}</div>
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-800">{formatCurrency(r.salvageValue, r.currency)}</td>
                      <td className="py-3 px-4 text-right">
                        <span className="px-2 py-0.5 rounded-full font-bold text-[10px] bg-slate-100 text-slate-800">
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
