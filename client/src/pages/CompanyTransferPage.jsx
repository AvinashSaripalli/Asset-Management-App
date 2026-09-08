import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import {
  FiRepeat,
  FiPlus,
  FiCheckCircle,
  FiXCircle,
  FiArrowRight,
  FiShield,
  FiTag,
} from 'react-icons/fi';
import API from '../services/api';
import toast from 'react-hot-toast';
import Spinner from '../components/common/Spinner';

export default function CompanyTransferPage() {
  const { user } = useSelector((state) => state.auth);
  const [transfers, setTransfers] = useState([]);
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [destinationCompany, setDestinationCompany] = useState('KNPL-HYD');
  const [transferReason, setTransferReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchTransfers = async () => {
    try {
      setLoading(true);
      const res = await API.get('/transfers/company');
      setTransfers(res.data.data || []);
    } catch (err) {
      toast.error('Failed to load inter-company transfers');
    } finally {
      setLoading(false);
    }
  };

  const fetchAssets = async () => {
    try {
      const res = await API.get('/assets?limit=100');
      setAssets((res.data.assets || []).filter((a) => a.status !== 'DISPOSED'));
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchTransfers();
    fetchAssets();
  }, []);

  const handleCreate = async () => {
    if (!selectedAssetId || !destinationCompany || !transferReason) {
      toast.error('Please fill in all required transfer fields');
      return;
    }
    try {
      setSubmitting(true);
      await API.post('/transfers/company', {
        assetId: selectedAssetId,
        destinationCompany,
        reason: transferReason,
      });
      toast.success('Inter-company transfer initiated');
      setModalOpen(false);
      setSelectedAssetId('');
      setTransferReason('');
      fetchTransfers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to initiate transfer');
    } finally {
      setSubmitting(false);
    }
  };

  const handleManagerAction = async (id, action) => {
    try {
      await API.patch(`/transfers/company/${id}/manager`, {
        action,
        comment: `Manager decision: ${action}`,
      });
      toast.success(`Transfer ${action}d by Manager`);
      fetchTransfers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    }
  };

  const handleHRAction = async (id, action) => {
    try {
      await API.patch(`/transfers/company/${id}/hr`, {
        action,
        comment: `HR decision: ${action}`,
      });
      toast.success(action === 'complete' ? 'Transfer completed! New Asset Tag generated' : 'Transfer rejected by HR');
      fetchTransfers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    }
  };

  const getStatusBadge = (status) => {
    const map = {
      pending_manager: { label: 'Pending Manager Approval', color: 'bg-amber-100 text-amber-800' },
      manager_rejected: { label: 'Manager Rejected', color: 'bg-red-100 text-red-700' },
      pending_hr: { label: 'Pending HR Processing', color: 'bg-pink-100 text-pink-800 font-semibold' },
      hr_rejected: { label: 'HR Rejected', color: 'bg-red-100 text-red-700' },
      completed: { label: 'Completed (Tag Re-issued)', color: 'bg-emerald-100 text-emerald-800 font-bold' },
    };
    const b = map[status] || { label: status, color: 'bg-slate-100 text-slate-700' };
    return <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${b.color}`}>{b.label}</span>;
  };

  const selectedAsset = assets.find((a) => a.id === selectedAssetId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center text-2xl font-bold">
            <FiRepeat />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Inter-Company Asset Transfer</h1>
            <p className="text-xs text-slate-500">
              Move assets between legal entities with Manager $\to$ HR sign-off. Re-issues new Asset ID and Tag upon completion.
            </p>
          </div>
        </div>

        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors"
        >
          <FiPlus /> New Company Transfer
        </button>
      </div>

      {/* Table */}
      {loading ? (
        <div className="py-12 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : transfers.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
          <FiRepeat className="mx-auto text-4xl text-slate-300 mb-2" />
          <p className="text-sm font-semibold text-slate-700">No inter-company transfers found</p>
          <p className="text-xs text-slate-400 mt-1">Move company assets across entities like KNPL, KNPL-BLR, KNPL-HYD.</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase">
                <tr>
                  <th className="py-3 px-4">Transfer # & Asset</th>
                  <th className="py-3 px-4">Origin $\to$ Destination</th>
                  <th className="py-3 px-4">Reason & Initiator</th>
                  <th className="py-3 px-4">New Asset Tag</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transfers.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{t.transferNumber}</div>
                      <div className="font-semibold text-indigo-600">{t.asset?.name}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{t.asset?.assetCode}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 font-bold">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">{t.sourceCompany}</span>
                        <FiArrowRight className="text-slate-400" />
                        <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800">{t.destinationCompany}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-800 font-medium">{t.reason}</div>
                      <div className="text-[11px] text-slate-400">By: {t.requestedBy?.name}</div>
                    </td>
                    <td className="py-3 px-4">
                      {t.newTagNumber ? (
                        <span className="font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-1 rounded border border-emerald-200">
                          {t.newTagNumber}
                        </span>
                      ) : (
                        <span className="text-slate-400 italic">Issued on completion</span>
                      )}
                    </td>
                    <td className="py-3 px-4">{getStatusBadge(t.status)}</td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      {/* Manager Gate */}
                      {['ADMIN', 'MANAGER'].includes(user?.role) && t.status === 'pending_manager' && (
                        <>
                          <button
                            onClick={() => handleManagerAction(t.id, 'approve')}
                            className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold text-xs"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleManagerAction(t.id, 'reject')}
                            className="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-semibold text-xs"
                          >
                            Reject
                          </button>
                        </>
                      )}

                      {/* HR Gate */}
                      {['ADMIN', 'HR'].includes(user?.role) && t.status === 'pending_hr' && (
                        <>
                          <button
                            onClick={() => handleHRAction(t.id, 'complete')}
                            className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold text-xs"
                          >
                            Re-Key & Complete
                          </button>
                          <button
                            onClick={() => handleHRAction(t.id, 'reject')}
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

      {/* New Transfer Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-200 text-xs">
            <div className="border-b border-slate-100 pb-2 flex justify-between items-center">
              <h3 className="font-bold text-slate-900 text-base">New Inter-Company Transfer</h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 text-xl font-bold">
                &times;
              </button>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Select Asset to Transfer</label>
              <select
                value={selectedAssetId}
                onChange={(e) => setSelectedAssetId(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
              >
                <option value="">-- Choose Asset --</option>
                {assets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.assetCode} - {a.name} (Entity: {a.company})
                  </option>
                ))}
              </select>
            </div>

            {selectedAsset && (
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                <p className="font-bold text-slate-900">{selectedAsset.name}</p>
                <p className="text-slate-500">Current Entity: <strong>{selectedAsset.company}</strong></p>
              </div>
            )}

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Destination Legal Entity</label>
              <select
                value={destinationCompany}
                onChange={(e) => setDestinationCompany(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
              >
                <option value="KNPL">KNPL (KN Prime Limited - HQ)</option>
                <option value="KNPL-BLR">KNPL-BLR (KN Tech Bangalore)</option>
                <option value="KNPL-HYD">KNPL-HYD (KN Solutions Hyderabad)</option>
              </select>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Reason for Transfer *</label>
              <textarea
                value={transferReason}
                onChange={(e) => setTransferReason(e.target.value)}
                rows="3"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
                placeholder="e.g. Relocating equipment to Hyderabad center to support engineering sprint..."
              />
            </div>

            <div className="p-2.5 bg-indigo-50 text-indigo-800 border border-indigo-200 rounded-xl text-[11px]">
              ℹ️ <strong>Auto Re-Tagging:</strong> On final HR approval, this asset will automatically be re-assigned a new Company-coded Asset ID and Tag.
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setModalOpen(false)}
                className="px-3 py-2 border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleCreate}
                disabled={submitting}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold shadow-sm"
              >
                {submitting ? 'Submitting...' : 'Submit Transfer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
