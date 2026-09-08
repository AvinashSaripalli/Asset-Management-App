import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import {
  FiUserMinus,
  FiPlus,
  FiCheckCircle,
  FiXCircle,
  FiLock,
  FiDatabase,
  FiKey,
  FiBox,
  FiCheck,
  FiAlertTriangle,
} from 'react-icons/fi';
import API from '../services/api';
import toast from 'react-hot-toast';
import Spinner from '../components/common/Spinner';

export default function ExitPage() {
  const { user } = useSelector((state) => state.auth);
  const [exits, setExits] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  // View state: 'hr' | 'it'
  const [activeView, setActiveView] = useState('hr');
  const [statusTab, setStatusTab] = useState('all');

  // Initiate Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [lastWorkingDay, setLastWorkingDay] = useState('');
  const [reason, setReason] = useState('Resignation');
  const [hrNotes, setHrNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchExits = async () => {
    try {
      setLoading(true);
      const res = await API.get(`/exit?view=${activeView}`);
      setExits(res.data.data || []);
    } catch (err) {
      toast.error('Failed to load employee exit records');
    } finally {
      setLoading(false);
    }
  };

  const fetchEmployees = async () => {
    try {
      const res = await API.get('/users');
      setUsers(res.data.users || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchExits();
    fetchEmployees();
  }, [activeView]);

  const handleInitiateExit = async (e) => {
    e.preventDefault();
    if (!selectedUserId || !lastWorkingDay) {
      toast.error('Please select an employee and last working day');
      return;
    }

    try {
      setSubmitting(true);
      await API.post('/exit', {
        employeeId: selectedUserId,
        lastWorkingDay,
        reason,
        hrNotes,
      });
      toast.success('Employee offboarding process initiated');
      setModalOpen(false);
      setSelectedUserId('');
      setLastWorkingDay('');
      fetchExits();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to initiate exit');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleChecklist = async (id, field, currentValue) => {
    try {
      await API.patch(`/exit/${id}/checklist`, {
        [field]: !currentValue,
      });
      toast.success('Checklist updated');
      fetchExits();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Checklist update failed');
    }
  };

  const handleToggleAssetCollection = async (exitId, collectionId, currentCollected) => {
    try {
      await API.patch(`/exit/${exitId}/assets/${collectionId}`, {
        isCollected: !currentCollected,
      });
      toast.success('Asset recovery status updated');
      fetchExits();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update asset status');
    }
  };

  const handleFinalizeExit = async (id) => {
    try {
      await API.patch(`/exit/${id}/checklist`, { status: 'completed' });
      toast.success('Exit finalized: All accounts revoked and assets recovered');
      fetchExits();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cannot complete exit');
    }
  };

  const filteredExits = exits.filter((e) => {
    if (statusTab === 'all') return true;
    return e.status === statusTab;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-xl flex items-center justify-center text-2xl font-bold">
            <FiUserMinus />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Employee Offboarding & Asset Recovery</h1>
            <p className="text-xs text-slate-500">
              Dual HR/IT clearance dashboard: System deactivation, storage/vault access revoking & mandatory hardware recovery.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Dual Perspective Toggle */}
          <div className="bg-slate-100 p-1 rounded-xl flex items-center text-xs font-semibold">
            <button
              onClick={() => setActiveView('hr')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activeView === 'hr' ? 'bg-white text-pink-700 shadow-sm' : 'text-slate-500'
              }`}
            >
              HR Queue
            </button>
            <button
              onClick={() => setActiveView('it')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activeView === 'it' ? 'bg-white text-sky-700 shadow-sm' : 'text-slate-500'
              }`}
            >
              IT Queue
            </button>
          </div>

          {['ADMIN', 'HR'].includes(user?.role) && (
            <button
              onClick={() => setModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors"
            >
              <FiPlus /> Initiate Exit
            </button>
          )}
        </div>
      </div>

      {/* Exits List */}
      {loading ? (
        <div className="py-12 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : filteredExits.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
          <FiUserMinus className="mx-auto text-4xl text-slate-300 mb-2" />
          <p className="text-sm font-semibold text-slate-700">No offboarding cases in this queue</p>
          <p className="text-xs text-slate-400 mt-1">Initiated employee exits will display checklist tasks here.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredExits.map((item) => {
            const allAssetsRecovered =
              item.assetCollections.length === 0 || item.assetCollections.every((a) => a.isCollected);

            return (
              <div
                key={item.id}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow space-y-4 text-xs"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">{item.employeeName}</h3>
                    <p className="text-slate-500">{item.designation} • {item.department}</p>
                    <p className="text-slate-400 text-[11px]">
                      Last Day: {new Date(item.lastWorkingDay).toLocaleDateString()} • Reason: {item.reason}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                      item.status === 'completed'
                        ? 'bg-emerald-100 text-emerald-800'
                        : item.status === 'in_progress'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {item.status.replace('_', ' ')}
                  </span>
                </div>

                {/* 5-Point Access Revocation Checklist */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <p className="font-semibold text-slate-700 text-[11px] uppercase tracking-wider">
                    Access Revocation & Clearance:
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.deactivateSystem}
                        onChange={() => handleToggleChecklist(item.id, 'deactivateSystem', item.deactivateSystem)}
                        className="rounded text-rose-600"
                      />
                      <span className={item.deactivateSystem ? 'line-through text-slate-400' : 'text-slate-700 font-medium'}>
                        Deactivate Bitrix/Portal
                      </span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.deactivateEmail}
                        onChange={() => handleToggleChecklist(item.id, 'deactivateEmail', item.deactivateEmail)}
                        className="rounded text-rose-600"
                      />
                      <span className={item.deactivateEmail ? 'line-through text-slate-400' : 'text-slate-700 font-medium'}>
                        Deactivate Email
                      </span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.deactivateSynology}
                        onChange={() => handleToggleChecklist(item.id, 'deactivateSynology', item.deactivateSynology)}
                        className="rounded text-rose-600"
                      />
                      <span className={item.deactivateSynology ? 'line-through text-slate-400' : 'text-slate-700 font-medium'}>
                        Deactivate Synology (NAS)
                      </span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.deactivatePassworks}
                        onChange={() => handleToggleChecklist(item.id, 'deactivatePassworks', item.deactivatePassworks)}
                        className="rounded text-rose-600"
                      />
                      <span className={item.deactivatePassworks ? 'line-through text-slate-400' : 'text-slate-700 font-medium'}>
                        Deactivate Passworks Vault
                      </span>
                    </label>
                  </div>
                </div>

                {/* Mandatory Per-Asset Collection Tracking */}
                <div className="p-3 bg-amber-50/60 border border-amber-200 rounded-xl space-y-2">
                  <div className="flex justify-between items-center">
                    <p className="font-bold text-amber-900 text-[11px] uppercase tracking-wider flex items-center gap-1">
                      <FiBox /> Hardware Recovery Audit ({item.assetCollections.filter((a) => a.isCollected).length} /{' '}
                      {item.assetCollections.length} Recovered)
                    </p>
                    {!allAssetsRecovered && (
                      <span className="text-[10px] text-rose-600 font-bold">Blocks Exit Finalization</span>
                    )}
                  </div>

                  {item.assetCollections.length === 0 ? (
                    <p className="text-slate-400 italic text-[11px]">No active assets assigned to this employee.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {item.assetCollections.map((col) => (
                        <div
                          key={col.id}
                          className="flex items-center justify-between p-2 bg-white rounded-lg border border-amber-200/80"
                        >
                          <div>
                            <p className="font-bold text-slate-800">{col.asset?.name}</p>
                            <p className="text-slate-400 text-[10px] font-mono">{col.asset?.assetCode}</p>
                          </div>
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={col.isCollected}
                              onChange={() => handleToggleAssetCollection(item.id, col.id, col.isCollected)}
                              className="rounded text-emerald-600 focus:ring-emerald-500"
                            />
                            <span
                              className={`text-[11px] font-semibold ${
                                col.isCollected ? 'text-emerald-700' : 'text-slate-600'
                              }`}
                            >
                              {col.isCollected ? 'Collected' : 'Pending Return'}
                            </span>
                          </label>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  {item.status !== 'completed' && (
                    <button
                      onClick={() => handleFinalizeExit(item.id)}
                      disabled={!allAssetsRecovered}
                      className={`px-3 py-1.5 rounded-lg font-semibold text-xs flex items-center gap-1 ${
                        allAssetsRecovered
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                          : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                      }`}
                      title={!allAssetsRecovered ? 'All assets must be collected before final exit' : ''}
                    >
                      <FiCheck /> Finalize & Close Exit
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Initiate Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-200 text-xs">
            <div className="border-b border-slate-100 pb-2 flex justify-between items-center">
              <h3 className="font-bold text-slate-900 text-base">Initiate Employee Offboarding</h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 text-xl font-bold">
                &times;
              </button>
            </div>

            <form onSubmit={handleInitiateExit} className="space-y-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Select Exiting Employee *</label>
                <select
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  required
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-rose-500 bg-white"
                >
                  <option value="">-- Choose Employee --</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.email} • {u.department || 'General'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Last Working Day *</label>
                <input
                  type="date"
                  value={lastWorkingDay}
                  onChange={(e) => setLastWorkingDay(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Exit Reason</label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Resignation, Contract End, Relocation"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">HR Handover Notes</label>
                <textarea
                  value={hrNotes}
                  onChange={(e) => setHrNotes(e.target.value)}
                  rows="2"
                  placeholder="Notes for IT team regarding equipment retrieval..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3 py-2 border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-semibold shadow-sm"
                >
                  {submitting ? 'Initiating...' : 'Initiate Offboarding'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
