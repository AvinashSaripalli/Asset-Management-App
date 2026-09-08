import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import {
  FiCornerDownLeft,
  FiPlus,
  FiCheckCircle,
  FiXCircle,
  FiCheck,
  FiAlertTriangle,
  FiUser,
  FiBox,
} from 'react-icons/fi';
import API from '../services/api';
import toast from 'react-hot-toast';
import Spinner from '../components/common/Spinner';

export default function ReturnPage() {
  const { user } = useSelector((state) => state.auth);
  const [returns, setReturns] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('all');

  // Initiate Modal
  const [initModalOpen, setInitModalOpen] = useState(false);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [returnReason, setReturnReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // IT Inspection Modal
  const [inspectModalOpen, setInspectModalOpen] = useState(false);
  const [currentReturn, setCurrentReturn] = useState(null);
  const [inspectItems, setInspectItems] = useState([]);
  const [inspectComment, setInspectComment] = useState('');

  const fetchReturns = async () => {
    try {
      setLoading(true);
      const res = await API.get('/returns');
      setReturns(res.data.data || []);
    } catch (err) {
      toast.error('Failed to load return requests');
    } finally {
      setLoading(false);
    }
  };

  const fetchEmployees = async () => {
    try {
      const res = await API.get('/users');
      setEmployees(res.data.users || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchReturns();
    fetchEmployees();
  }, []);

  const handleCreateReturn = async () => {
    if (!selectedEmployeeId || !returnReason) {
      toast.error('Please select an employee and state the return reason');
      return;
    }
    try {
      setSubmitting(true);
      await API.post('/returns', {
        employeeId: selectedEmployeeId,
        reason: returnReason,
      });
      toast.success('Asset return initiated; sent to IT for physical inspection');
      setInitModalOpen(false);
      setSelectedEmployeeId('');
      setReturnReason('');
      fetchReturns();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to initiate return');
    } finally {
      setSubmitting(false);
    }
  };

  const openInspection = (ret) => {
    setCurrentReturn(ret);
    setInspectItems(
      ret.items.map((it) => ({
        id: it.id,
        name: it.asset?.name,
        code: it.asset?.assetCode,
        isReturned: it.isReturned || true,
        condition: it.condition || 'GOOD',
        isDamaged: it.isDamaged || false,
        isLost: it.isLost || false,
        remarks: it.remarks || '',
      }))
    );
    setInspectComment('');
    setInspectModalOpen(true);
  };

  const submitInspection = async () => {
    if (!currentReturn) return;
    try {
      await API.patch(`/returns/${currentReturn.id}/it-inspect`, {
        comment: inspectComment,
        items: inspectItems,
      });
      toast.success('IT inspection recorded; sent to HR for final sign-off');
      setInspectModalOpen(false);
      fetchReturns();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Inspection failed');
    }
  };

  const handleHRFinalize = async (retId, action) => {
    try {
      await API.patch(`/returns/${retId}/hr-finalize`, {
        action,
        comment: `Finalized by HR (${user?.name})`,
      });
      toast.success(`Return request ${action === 'complete' ? 'Completed & Assets updated' : 'Rejected'}`);
      fetchReturns();
    } catch (err) {
      toast.error(err.response?.data?.message || 'HR action failed');
    }
  };

  const filteredReturns = returns.filter((r) => {
    if (filterStatus === 'all') return true;
    return r.status === filterStatus;
  });

  const getStatusBadge = (status) => {
    const map = {
      pending_it: { label: 'Pending IT Inspection', color: 'bg-sky-100 text-sky-800' },
      pending_hr: { label: 'Pending HR Finalization', color: 'bg-pink-100 text-pink-800 font-semibold' },
      completed: { label: 'Completed', color: 'bg-emerald-100 text-emerald-800 font-bold' },
      rejected: { label: 'Rejected', color: 'bg-red-100 text-red-700' },
    };
    const b = map[status] || { label: status, color: 'bg-slate-100 text-slate-700' };
    return <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${b.color}`}>{b.label}</span>;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-pink-50 text-pink-600 rounded-xl flex items-center justify-center text-2xl font-bold">
            <FiCornerDownLeft />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Asset Return Management</h1>
            <p className="text-xs text-slate-500">
              HR-initiated asset return $\to$ IT physical inspection $\to$ HR final sign-off (damaged assets auto-route to repair)
            </p>
          </div>
        </div>

        {['ADMIN', 'HR'].includes(user?.role) && (
          <button
            onClick={() => setInitModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-pink-600 hover:bg-pink-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors"
          >
            <FiPlus /> Initiate Asset Return
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        {[
          { id: 'all', label: 'All Returns' },
          { id: 'pending_it', label: 'Pending IT Inspection' },
          { id: 'pending_hr', label: 'Pending HR Finalization' },
          { id: 'completed', label: 'Completed' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilterStatus(tab.id)}
            className={`px-3.5 py-2 rounded-xl font-medium transition-all whitespace-nowrap ${
              filterStatus === tab.id
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Returns List */}
      {loading ? (
        <div className="py-12 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : filteredReturns.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
          <FiCornerDownLeft className="mx-auto text-4xl text-slate-300 mb-2" />
          <p className="text-sm font-semibold text-slate-700">No return requests found</p>
          <p className="text-xs text-slate-400 mt-1">HR can initiate an asset recovery when an employee changes role or project.</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase">
                <tr>
                  <th className="py-3 px-4">Return ID & Employee</th>
                  <th className="py-3 px-4">Items / Assets</th>
                  <th className="py-3 px-4">Reason & Initiator</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredReturns.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{r.returnNumber}</div>
                      <div className="font-semibold text-indigo-600">{r.employee?.name}</div>
                      <div className="text-[11px] text-slate-500">{r.employee?.department || 'General'}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="space-y-1">
                        {r.items?.map((item) => (
                          <div key={item.id} className="flex items-center gap-1.5 text-[11px]">
                            <FiBox className="text-slate-400" />
                            <span className="font-semibold text-slate-800">{item.asset?.name}</span>
                            <span className="text-slate-400">({item.asset?.assetCode})</span>
                            {item.isDamaged && (
                              <span className="px-1.5 py-0.2 rounded bg-rose-100 text-rose-700 font-bold text-[9px]">
                                DAMAGED
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-800 font-medium">{r.reason}</div>
                      <div className="text-[11px] text-slate-500">Initiated by: {r.requestedBy?.name}</div>
                    </td>
                    <td className="py-3 px-4">{getStatusBadge(r.status)}</td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      {/* IT Inspection action */}
                      {['ADMIN', 'IT'].includes(user?.role) && r.status === 'pending_it' && (
                        <button
                          onClick={() => openInspection(r)}
                          className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg font-semibold text-xs"
                        >
                          Perform IT Inspection
                        </button>
                      )}

                      {/* HR Finalization action */}
                      {['ADMIN', 'HR'].includes(user?.role) && r.status === 'pending_hr' && (
                        <>
                          <button
                            onClick={() => handleHRFinalize(r.id, 'complete')}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold text-xs"
                          >
                            Finalize Return
                          </button>
                          <button
                            onClick={() => handleHRFinalize(r.id, 'reject')}
                            className="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-semibold text-xs"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* HR Initiate Modal */}
      {initModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-200 text-xs">
            <div className="border-b border-slate-100 pb-2 flex justify-between items-center">
              <h3 className="font-bold text-slate-900 text-base">Initiate Asset Return</h3>
              <button onClick={() => setInitModalOpen(false)} className="text-slate-400 text-xl font-bold">
                &times;
              </button>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Select Employee</label>
              <select
                value={selectedEmployeeId}
                onChange={(e) => setSelectedEmployeeId(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-pink-500 bg-white"
              >
                <option value="">-- Choose Employee --</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} ({e.email} • {e.department || 'General'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Return Reason *</label>
              <textarea
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                rows="3"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-pink-500"
                placeholder="e.g. Project completion, hardware upgrade, internal team transfer..."
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setInitModalOpen(false)}
                className="px-3 py-2 border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateReturn}
                disabled={submitting}
                className="px-4 py-2 bg-pink-600 hover:bg-pink-700 text-white rounded-xl font-semibold shadow-sm"
              >
                {submitting ? 'Submitting...' : 'Submit to IT Inspection'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IT Inspection Checklist Modal */}
      {inspectModalOpen && currentReturn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4 border border-slate-200 text-xs">
            <div className="border-b border-slate-100 pb-2 flex justify-between items-center">
              <div>
                <h3 className="font-bold text-slate-900 text-base">IT Physical Inspection Checklist</h3>
                <p className="text-slate-400">Employee: {currentReturn.employee?.name}</p>
              </div>
              <button onClick={() => setInspectModalOpen(false)} className="text-slate-400 text-xl font-bold">
                &times;
              </button>
            </div>

            <div className="space-y-3 max-h-80 overflow-y-auto">
              {inspectItems.map((item, idx) => (
                <div key={item.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-900">{item.name} ({item.code})</span>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.isReturned}
                        onChange={(e) => {
                          const updated = [...inspectItems];
                          updated[idx].isReturned = e.target.checked;
                          setInspectItems(updated);
                        }}
                        className="rounded text-sky-600"
                      />
                      <span className="font-semibold text-slate-700">Physically Handed Over</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="font-medium text-slate-600 block mb-0.5">Physical Condition</label>
                      <select
                        value={item.condition}
                        onChange={(e) => {
                          const updated = [...inspectItems];
                          updated[idx].condition = e.target.value;
                          if (e.target.value === 'DAMAGED') updated[idx].isDamaged = true;
                          setInspectItems(updated);
                        }}
                        className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                      >
                        <option value="EXCELLENT">Excellent</option>
                        <option value="GOOD">Good</option>
                        <option value="FAIR">Fair</option>
                        <option value="DAMAGED">Damaged</option>
                        <option value="LOST">Lost</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-3 pt-4">
                      <label className="flex items-center gap-1.5 cursor-pointer text-rose-700 font-semibold">
                        <input
                          type="checkbox"
                          checked={item.isDamaged}
                          onChange={(e) => {
                            const updated = [...inspectItems];
                            updated[idx].isDamaged = e.target.checked;
                            setInspectItems(updated);
                          }}
                          className="rounded text-rose-600"
                        />
                        Damaged? (Auto-Repair)
                      </label>
                    </div>
                  </div>

                  <div>
                    <input
                      type="text"
                      value={item.remarks}
                      onChange={(e) => {
                        const updated = [...inspectItems];
                        updated[idx].remarks = e.target.value;
                        setInspectItems(updated);
                      }}
                      placeholder="Inspection remarks (scratches, accessories checked...)"
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">IT Overall Remarks</label>
              <textarea
                value={inspectComment}
                onChange={(e) => setInspectComment(e.target.value)}
                rows="2"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-500"
                placeholder="Summary for HR sign-off..."
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setInspectModalOpen(false)}
                className="px-3 py-2 border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 font-medium"
              >
                Cancel
              </button>
              <button
                onClick={submitInspection}
                className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-semibold shadow-sm"
              >
                Submit Inspection to HR
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
