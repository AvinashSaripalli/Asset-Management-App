import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import {
  FiTrash2,
  FiPlus,
  FiCheckCircle,
  FiXCircle,
  FiDollarSign,
  FiArrowRight,
  FiAlertTriangle,
} from 'react-icons/fi';
import API from '../services/api';
import toast from 'react-hot-toast';
import Spinner from '../components/common/Spinner';

export default function DisposalPage() {
  const { user } = useSelector((state) => state.auth);
  const [disposals, setDisposals] = useState([]);
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);

  // Wizard state
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [method, setMethod] = useState('SCRAP');
  const [reason, setReason] = useState('');
  const [remarks, setRemarks] = useState('');
  const [estimatedSalvageValue, setEstimatedSalvageValue] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchDisposals = async () => {
    try {
      setLoading(true);
      const res = await API.get('/disposals');
      setDisposals(res.data.data || []);
    } catch (err) {
      toast.error('Failed to load disposals');
    } finally {
      setLoading(false);
    }
  };

  const fetchEligibleAssets = async () => {
    try {
      const res = await API.get('/assets?limit=100');
      // Assets that can be disposed: non-disposed
      setAssets((res.data.assets || []).filter((a) => a.status !== 'DISPOSED'));
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchDisposals();
    fetchEligibleAssets();
  }, []);

  const handleCreateDisposal = async () => {
    if (!selectedAssetId || !reason) {
      toast.error('Asset and reason are required');
      return;
    }
    try {
      setSubmitting(true);
      await API.post('/disposals', {
        assetId: selectedAssetId,
        method,
        reason,
        remarks,
        estimatedSalvageValue: estimatedSalvageValue ? parseFloat(estimatedSalvageValue) : 0,
      });
      toast.success('Disposal ticket submitted to Manager for approval');
      setWizardOpen(false);
      setWizardStep(1);
      setSelectedAssetId('');
      setReason('');
      fetchDisposals();
      fetchEligibleAssets();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit disposal');
    } finally {
      setSubmitting(false);
    }
  };

  const handleManagerAction = async (id, action) => {
    try {
      await API.patch(`/disposals/${id}/manager`, {
        action,
        comment: `Manager decision: ${action}`,
      });
      toast.success(`Disposal ${action}d by Manager`);
      fetchDisposals();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    }
  };

  const handleITAction = async (id, action) => {
    try {
      await API.patch(`/disposals/${id}/it`, {
        action,
        comment: `IT processed disposal (${action})`,
      });
      toast.success(action === 'complete' ? 'Asset retired and marked Disposed' : 'Disposal rejected by IT');
      fetchDisposals();
      fetchEligibleAssets();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    }
  };

  const getStatusBadge = (status) => {
    const map = {
      pending_manager: { label: 'Pending Manager Approval', color: 'bg-amber-100 text-amber-800' },
      manager_rejected: { label: 'Manager Rejected', color: 'bg-red-100 text-red-700' },
      it_processing: { label: 'Pending IT Processing', color: 'bg-sky-100 text-sky-800' },
      it_rejected: { label: 'IT Rejected', color: 'bg-red-100 text-red-700' },
      completed: { label: 'Disposed / Retired', color: 'bg-slate-200 text-slate-800 font-bold' },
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
          <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-xl flex items-center justify-center text-2xl font-bold">
            <FiTrash2 />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Fixed Asset Disposal Register</h1>
            <p className="text-xs text-slate-500">
              Retire assets via Scrap, Sale, Donation or Write-off with Manager $\to$ IT dual sign-off.
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            setWizardStep(1);
            setWizardOpen(true);
          }}
          className="flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors"
        >
          <FiPlus /> New Disposal (3-Step Wizard)
        </button>
      </div>

      {/* Table */}
      {loading ? (
        <div className="py-12 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : disposals.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
          <FiTrash2 className="mx-auto text-4xl text-slate-300 mb-2" />
          <p className="text-sm font-semibold text-slate-700">No disposal records found</p>
          <p className="text-xs text-slate-400 mt-1">Decommission obsolete or damaged equipment through this compliant workflow.</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase">
                <tr>
                  <th className="py-3 px-4">Disposal ID & Asset</th>
                  <th className="py-3 px-4">Method & Salvage Value</th>
                  <th className="py-3 px-4">Reason & Initiator</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {disposals.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{d.disposalNumber}</div>
                      <div className="font-semibold text-indigo-600">{d.asset?.name}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{d.asset?.assetCode}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded font-bold uppercase text-[10px] bg-slate-100 text-slate-800">
                        {d.method}
                      </span>
                      <div className="text-[11px] text-slate-600 mt-0.5">
                        Salvage: ₹{Number(d.actualSalvageValue || d.estimatedSalvageValue || 0).toLocaleString()}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-800 font-medium">{d.reason}</div>
                      <div className="text-[11px] text-slate-400">By: {d.requestedBy?.name}</div>
                    </td>
                    <td className="py-3 px-4">{getStatusBadge(d.status)}</td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      {['ADMIN', 'MANAGER'].includes(user?.role) && d.status === 'pending_manager' && (
                        <>
                          <button
                            onClick={() => handleManagerAction(d.id, 'approve')}
                            className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold text-xs"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleManagerAction(d.id, 'reject')}
                            className="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-semibold text-xs"
                          >
                            Reject
                          </button>
                        </>
                      )}

                      {['ADMIN', 'IT'].includes(user?.role) && d.status === 'it_processing' && (
                        <>
                          <button
                            onClick={() => handleITAction(d.id, 'complete')}
                            className="px-2.5 py-1.5 bg-rose-700 hover:bg-rose-800 text-white rounded-lg font-semibold text-xs"
                          >
                            Retire Asset (Scrap/Sell)
                          </button>
                          <button
                            onClick={() => handleITAction(d.id, 'reject')}
                            className="px-2.5 py-1.5 bg-slate-600 hover:bg-slate-700 text-white rounded-lg font-semibold text-xs"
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

      {/* 3-Step Wizard Modal */}
      {wizardOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4 border border-slate-200 text-xs">
            <div className="border-b border-slate-100 pb-2 flex justify-between items-center">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Asset Disposal Wizard</h3>
                <p className="text-slate-400">Step {wizardStep} of 3</p>
              </div>
              <button onClick={() => setWizardOpen(false)} className="text-slate-400 text-xl font-bold">
                &times;
              </button>
            </div>

            {/* Step 1: Select Asset */}
            {wizardStep === 1 && (
              <div className="space-y-3">
                <label className="font-semibold text-slate-700 block">Select Asset to Retire / Scrap</label>
                <select
                  value={selectedAssetId}
                  onChange={(e) => setSelectedAssetId(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-rose-500 bg-white"
                >
                  <option value="">-- Choose Asset from Register --</option>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.assetCode} - {a.name} ({a.company} • Cost: ₹{Number(a.purchasePrice || 0).toLocaleString()})
                    </option>
                  ))}
                </select>

                {selectedAsset && (
                  <div className="p-3 bg-rose-50/70 border border-rose-200 rounded-xl space-y-1">
                    <p className="font-bold text-rose-900">{selectedAsset.name}</p>
                    <p className="text-rose-800">
                      Tag: {selectedAsset.tagNumber} • Status: {selectedAsset.status} • Condition: {selectedAsset.condition}
                    </p>
                    <p className="text-rose-800 font-semibold">
                      Book Purchase Price: ₹{Number(selectedAsset.purchasePrice || 0).toLocaleString()}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Step 2: Method & Reason */}
            {wizardStep === 2 && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Disposal Method</label>
                    <select
                      value={method}
                      onChange={(e) => setMethod(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-rose-500 bg-white"
                    >
                      <option value="SCRAP">Scrap / E-Waste Recycle</option>
                      <option value="SALE">Sale / Buyback</option>
                      <option value="DONATION">Charity / Donation</option>
                      <option value="WRITE_OFF">Write-off / Total Loss</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Estimated Salvage (₹)</label>
                    <input
                      type="number"
                      value={estimatedSalvageValue}
                      onChange={(e) => setEstimatedSalvageValue(e.target.value)}
                      placeholder="e.g. 2500"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-rose-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Reason for Disposal *</label>
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    rows="2"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-rose-500"
                    placeholder="e.g. Beyond economical repair, obsolete technology, battery explosion..."
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">IT Sanitization / Remarks</label>
                  <input
                    type="text"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="e.g. Hard drive degaussed and shredded..."
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              </div>
            )}

            {/* Step 3: Review */}
            {wizardStep === 3 && (
              <div className="space-y-3">
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Asset to Retire:</span>
                    <span className="font-bold text-slate-900">{selectedAsset?.name} ({selectedAsset?.assetCode})</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Method:</span>
                    <span className="font-bold text-rose-700">{method}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Salvage Value:</span>
                    <span className="font-bold text-slate-900">₹{Number(estimatedSalvageValue || 0).toLocaleString()}</span>
                  </div>
                  <div className="pt-2 border-t border-slate-200">
                    <span className="text-slate-500 block mb-1">Reason:</span>
                    <p className="text-slate-800 bg-white p-2 rounded-lg border border-slate-100">{reason}</p>
                  </div>
                </div>
                <div className="p-2.5 bg-rose-50 text-rose-800 border border-rose-200 rounded-xl text-[11px]">
                  ⚠️ <strong>Notice:</strong> This asset will be permanently marked as DISPOSED upon final IT completion.
                </div>
              </div>
            )}

            {/* Wizard Buttons */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              {wizardStep > 1 ? (
                <button
                  onClick={() => setWizardStep(wizardStep - 1)}
                  className="px-3 py-2 border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 font-medium"
                >
                  Back
                </button>
              ) : <div />}

              {wizardStep < 3 ? (
                <button
                  onClick={() => {
                    if (wizardStep === 1 && !selectedAssetId) {
                      toast.error('Please select an asset');
                      return;
                    }
                    if (wizardStep === 2 && !reason) {
                      toast.error('Please enter the disposal reason');
                      return;
                    }
                    setWizardStep(wizardStep + 1);
                  }}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-semibold flex items-center gap-1.5"
                >
                  Continue <FiArrowRight />
                </button>
              ) : (
                <button
                  onClick={handleCreateDisposal}
                  disabled={submitting}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold flex items-center gap-1.5 shadow-md shadow-rose-600/25"
                >
                  <FiTrash2 /> {submitting ? 'Submitting...' : 'Submit Disposal Ticket'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
