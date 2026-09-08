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
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => headers.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${activeReport}-report-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('CSV downloaded');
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm print:hidden">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center text-2xl font-bold">
            <FiBarChart2 />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Executive Management Reports</h1>
            <p className="text-xs text-slate-500">
              Live enterprise analytics: Register, Custody History, Warranty Alerts, Straight-line Depreciation & Disposal
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => fetchReport(activeReport)}
            className="p-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 transition-colors"
            title="Refresh"
          >
            <FiRefreshCw />
          </button>
          <button
            onClick={exportCSV}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors"
          >
            <FiDownload /> Export CSV
          </button>
          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
          >
            <FiPrinter /> Print Report
          </button>
        </div>
      </div>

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
            <div key={key} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm text-xs">
              <span className="text-slate-400 uppercase tracking-wider font-semibold text-[10px]">
                {key.replace(/([A-Z])/g, ' $1').trim()}
              </span>
              <p className="text-xl font-bold text-slate-900 mt-1">
                {typeof val === 'number' && key.toLowerCase().includes('cost')
                  ? `₹${val.toLocaleString()}`
                  : typeof val === 'number' && key.toLowerCase().includes('value')
                  ? `₹${val.toLocaleString()}`
                  : typeof val === 'number' && key.toLowerCase().includes('depreciation')
                  ? `₹${val.toLocaleString()}`
                  : val}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Search Bar */}
      <div className="flex justify-between items-center print:hidden">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={`Search ${filteredData.length} records...`}
          className="px-3.5 py-2 border border-slate-200 rounded-xl text-xs w-72 focus:ring-2 focus:ring-indigo-500 bg-white"
        />
        <span className="text-xs text-slate-400 font-medium">Showing {filteredData.length} entries</span>
      </div>

      {/* Table Container */}
      {loading ? (
        <div className="py-12 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : filteredData.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
          <FiFileText className="mx-auto text-4xl text-slate-300 mb-2" />
          <p className="text-sm font-semibold text-slate-700">No report records found</p>
        </div>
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
                        ₹{Number(r.cost || 0).toLocaleString()}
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
                        {r.warrantyStart ? new Date(r.warrantyStart).toLocaleDateString() : '—'} $\to${' '}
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
                      <td className="py-3 px-4 font-semibold text-slate-900">₹{r.cost.toLocaleString()}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 bg-slate-100 rounded-full h-2 overflow-hidden max-w-[100px]">
                            <div
                              className="bg-indigo-600 h-full rounded-full"
                              style={{ width: `${r.depreciationPercent}%` }}
                            />
                          </div>
                          <span className="text-slate-500 text-[11px]">
                            ₹{r.depreciation.toLocaleString()} ({r.depreciationPercent}%)
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700">
                        ₹{r.estimatedValue.toLocaleString()}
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
                      <td className="py-3 px-4 font-bold text-slate-800">₹{r.salvageValue.toLocaleString()}</td>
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
