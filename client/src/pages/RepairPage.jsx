import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import {
  FiTool,
  FiPlus,
  FiCheckCircle,
  FiXCircle,
  FiAlertTriangle,
  FiClock,
  FiDollarSign,
  FiArrowRight,
  FiCheck,
  FiLayers,
} from 'react-icons/fi';
import API from '../services/api';
import toast from 'react-hot-toast';
import Spinner from '../components/common/Spinner';

export default function RepairPage() {
  const { user } = useSelector((state) => state.auth);
  const [repairs, setRepairs] = useState([]);
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('all');

  // Wizard state
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [issueDescription, setIssueDescription] = useState('');
  const [estimatedCost, setEstimatedCost] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [vendor, setVendor] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Action modal
  const [actionModalOpen, setActionModalOpen] = useState(false);
  const [currentRepair, setCurrentRepair] = useState(null);
  const [actionType, setActionType] = useState(''); // 'manager' | 'accounts' | 'it'
  const [decision, setDecision] = useState(''); // 'approve' | 'reject' | 'start' | 'complete' | 'unrepairable'
  const [actionComment, setActionComment] = useState('');
  const [actualCostInput, setActualCostInput] = useState('');

  const fetchRepairs = async () => {
    try {
      setLoading(true);
      const res = await API.get('/repairs');
      setRepairs(res.data.data || []);
    } catch (err) {
      toast.error('Failed to load repair requests');
    } finally {
      setLoading(false);
    }
  };

  const fetchAssetsForRepair = async () => {
    try {
      const res = await API.get('/assets?limit=100');
      // Assets that can be repaired: non-disposed
      setAssets((res.data.assets || []).filter((a) => a.status !== 'DISPOSED'));
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchRepairs();
    fetchAssetsForRepair();
  }, []);

  const handleCreateRepair = async () => {
    if (!selectedAssetId || !issueDescription) {
      toast.error('Please select an asset and describe the issue');
      return;
    }
    try {
      setSubmitting(true);
      await API.post('/repairs', {
        assetId: selectedAssetId,
        issueDescription,
        estimatedCost: estimatedCost ? parseFloat(estimatedCost) : 0,
        priority,
        vendor,
      });
      toast.success('Repair request submitted to Manager for review');
      setWizardOpen(false);
      setWizardStep(1);
      setSelectedAssetId('');
      setIssueDescription('');
      setEstimatedCost('');
      fetchRepairs();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create repair ticket');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExecuteAction = async () => {
    if (!currentRepair) return;
    try {
      if (actionType === 'manager') {
        await API.patch(`/repairs/${currentRepair.id}/manager`, {
          action: decision,
          comment: actionComment,
        });
        toast.success(`Manager ${decision}d repair ticket`);
      } else if (actionType === 'accounts') {
        await API.patch(`/repairs/${currentRepair.id}/accounts`, {
          action: decision,
          comment: actionComment,
          approvedCost: actualCostInput,
        });
        toast.success(`Accounts ${decision}d repair cost`);
      } else if (actionType === 'it') {
        await API.patch(`/repairs/${currentRepair.id}/it`, {
          action: decision,
          comment: actionComment,
          notes: actionComment,
          finalCost: actualCostInput,
        });
        toast.success(`IT processed repair: ${decision}`);
      }
      setActionModalOpen(false);
      fetchRepairs();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    }
  };

  const filteredRepairs = repairs.filter((r) => {
    if (filterStatus === 'all') return true;
    return r.status === filterStatus;
  });

  const getStatusBadge = (status) => {
    const map = {
      pending_manager: { label: 'Pending Manager', color: 'bg-amber-100 text-amber-800' },
      manager_rejected: { label: 'Manager Rejected', color: 'bg-red-100 text-red-700' },
      pending_accounts: { label: 'Pending Accounts', color: 'bg-purple-100 text-purple-800' },
      accounts_rejected: { label: 'Accounts Rejected', color: 'bg-red-100 text-red-700' },
      pending_it: { label: 'Pending IT Action', color: 'bg-sky-100 text-sky-800' },
      in_progress: { label: 'Repair In Progress', color: 'bg-blue-100 text-blue-800 font-semibold' },
      completed: { label: 'Completed (Back in Service)', color: 'bg-emerald-100 text-emerald-800 font-bold' },
      unrepairable: { label: 'Unrepairable (Auto-Disposed)', color: 'bg-rose-100 text-rose-800 font-bold' },
      it_rejected: { label: 'IT Rejected', color: 'bg-slate-100 text-slate-700' },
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
          <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center text-2xl font-bold">
            <FiTool />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Repair Workflow Engine</h1>
            <p className="text-xs text-slate-500">
              Structured 3-step intake followed by Manager $\to$ Accounts $\to$ IT approval pipeline
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            setWizardStep(1);
            setWizardOpen(true);
          }}
          className="flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors"
        >
          <FiPlus /> New Repair Request (3-Step Wizard)
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        {[
          { id: 'all', label: 'All Tickets' },
          { id: 'pending_manager', label: 'Pending Manager' },
          { id: 'pending_accounts', label: 'Pending Accounts' },
          { id: 'in_progress', label: 'In Progress' },
          { id: 'completed', label: 'Completed' },
          { id: 'unrepairable', label: 'Unrepairable / Disposed' },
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

      {/* Repairs Table */}
      {loading ? (
        <div className="py-12 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : filteredRepairs.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
          <FiTool className="mx-auto text-4xl text-slate-300 mb-2" />
          <p className="text-sm font-semibold text-slate-700">No repair tickets in this view</p>
          <p className="text-xs text-slate-400 mt-1">Raise a repair request for any faulty or damaged equipment.</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase">
                <tr>
                  <th className="py-3 px-4">Ticket & Asset</th>
                  <th className="py-3 px-4">Issue & Priority</th>
                  <th className="py-3 px-4">Cost & Vendor</th>
                  <th className="py-3 px-4">Stage & Status</th>
                  <th className="py-3 px-4 text-right">Approvals / Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRepairs.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{r.ticketNumber}</div>
                      <div className="font-semibold text-indigo-600">{r.asset?.name}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {r.asset?.assetCode} • {r.asset?.tagNumber}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-800 line-clamp-2 max-w-xs">{r.issueDescription}</div>
                      <span
                        className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                          r.priority === 'URGENT' || r.priority === 'HIGH'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        Priority: {r.priority}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">
                        ₹{Number(r.actualCost || r.estimatedCost || 0).toLocaleString()}
                      </div>
                      <div className="text-[11px] text-slate-500">{r.vendor || 'Authorized Service'}</div>
                    </td>
                    <td className="py-3 px-4">{getStatusBadge(r.status)}</td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      {/* Manager Gate */}
                      {['ADMIN', 'MANAGER'].includes(user?.role) && r.status === 'pending_manager' && (
                        <>
                          <button
                            onClick={() => {
                              setCurrentRepair(r);
                              setActionType('manager');
                              setDecision('approve');
                              setActionModalOpen(true);
                            }}
                            className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold text-xs"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => {
                              setCurrentRepair(r);
                              setActionType('manager');
                              setDecision('reject');
                              setActionModalOpen(true);
                            }}
                            className="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-semibold text-xs"
                          >
                            Reject
                          </button>
                        </>
                      )}

                      {/* Accounts Cost Gate */}
                      {['ADMIN', 'ACCOUNTS'].includes(user?.role) && r.status === 'pending_accounts' && (
                        <>
                          <button
                            onClick={() => {
                              setCurrentRepair(r);
                              setActionType('accounts');
                              setDecision('approve');
                              setActualCostInput(r.estimatedCost || '');
                              setActionModalOpen(true);
                            }}
                            className="px-2.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-semibold text-xs"
                          >
                            Approve Cost
                          </button>
                          <button
                            onClick={() => {
                              setCurrentRepair(r);
                              setActionType('accounts');
                              setDecision('reject');
                              setActionModalOpen(true);
                            }}
                            className="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-semibold text-xs"
                          >
                            Reject
                          </button>
                        </>
                      )}

                      {/* IT Technician Gate */}
                      {['ADMIN', 'IT'].includes(user?.role) && ['pending_it', 'in_progress'].includes(r.status) && (
                        <>
                          {r.status === 'pending_it' && (
                            <button
                              onClick={() => {
                                setCurrentRepair(r);
                                setActionType('it');
                                setDecision('start');
                                setActionModalOpen(true);
                              }}
                              className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold text-xs"
                            >
                              Start Repair
                            </button>
                          )}
                          {r.status === 'in_progress' && (
                            <>
                              <button
                                onClick={() => {
                                  setCurrentRepair(r);
                                  setActionType('it');
                                  setDecision('complete');
                                  setActualCostInput(r.actualCost || r.estimatedCost || '');
                                  setActionModalOpen(true);
                                }}
                                className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold text-xs"
                              >
                                Mark Completed
                              </button>
                              <button
                                onClick={() => {
                                  setCurrentRepair(r);
                                  setActionType('it');
                                  setDecision('unrepairable');
                                  setActionModalOpen(true);
                                }}
                                className="px-2.5 py-1.5 bg-rose-700 hover:bg-rose-800 text-white rounded-lg font-semibold text-xs"
                                title="Declares unrepairable and auto-disposes asset"
                              >
                                Declare Unrepairable
                              </button>
                            </>
                          )}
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
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-5 border border-slate-200">
            {/* Header & Steps Indicator */}
            <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-base">New Repair Request Wizard</h3>
                <p className="text-xs text-slate-400">Step {wizardStep} of 3</p>
              </div>
              <button
                onClick={() => setWizardOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold"
              >
                &times;
              </button>
            </div>

            {/* Stepper dots */}
            <div className="flex items-center gap-2">
              {[
                { step: 1, label: '1. Select Asset' },
                { step: 2, label: '2. Issue & Cost' },
                { step: 3, label: '3. Review & Submit' },
              ].map((s) => (
                <div
                  key={s.step}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-center text-xs font-semibold border ${
                    wizardStep === s.step
                      ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                      : wizardStep > s.step
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-slate-50 text-slate-400 border-slate-200'
                  }`}
                >
                  {s.label}
                </div>
              ))}
            </div>

            {/* Step 1 */}
            {wizardStep === 1 && (
              <div className="space-y-3 text-xs">
                <label className="font-semibold text-slate-700 block">Select Faulty Asset to Repair</label>
                <select
                  value={selectedAssetId}
                  onChange={(e) => setSelectedAssetId(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-500 bg-white"
                >
                  <option value="">-- Choose Asset from Register --</option>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.assetCode} - {a.name} ({a.company} • {a.status})
                    </option>
                  ))}
                </select>

                {selectedAsset && (
                  <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl space-y-1">
                    <p className="font-bold text-amber-900">{selectedAsset.name}</p>
                    <p className="text-amber-800">
                      Brand/Model: {selectedAsset.brand} {selectedAsset.model} • Serial: {selectedAsset.serialNumber || 'N/A'}
                    </p>
                    <p className="text-amber-800">
                      Current Assignee: {selectedAsset.assignedTo || 'In Storage'} • Condition: {selectedAsset.condition}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Step 2 */}
            {wizardStep === 2 && (
              <div className="space-y-3 text-xs">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Issue Description *</label>
                  <textarea
                    value={issueDescription}
                    onChange={(e) => setIssueDescription(e.target.value)}
                    rows="3"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-500"
                    placeholder="Describe symptoms, faulty components, hardware error codes..."
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Estimated Cost (₹)</label>
                    <input
                      type="number"
                      value={estimatedCost}
                      onChange={(e) => setEstimatedCost(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-500"
                      placeholder="e.g. 8500"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Priority</label>
                    <select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-500"
                    >
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="URGENT">Urgent</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Repair Vendor / Service Center</label>
                  <input
                    type="text"
                    value={vendor}
                    onChange={(e) => setVendor(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-500"
                    placeholder="e.g. Dell Authorized Service Center"
                  />
                </div>
              </div>
            )}

            {/* Step 3 */}
            {wizardStep === 3 && (
              <div className="space-y-3 text-xs">
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Asset:</span>
                    <span className="font-bold text-slate-900">{selectedAsset?.name} ({selectedAsset?.assetCode})</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Estimated Cost:</span>
                    <span className="font-bold text-slate-900">₹{Number(estimatedCost || 0).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Priority:</span>
                    <span className="font-bold text-amber-700">{priority}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Vendor:</span>
                    <span className="font-bold text-slate-900">{vendor || 'OEM Service'}</span>
                  </div>
                  <div className="pt-2 border-t border-slate-200">
                    <span className="text-slate-500 block mb-1">Issue Details:</span>
                    <p className="text-slate-800 bg-white p-2 rounded-lg border border-slate-100">{issueDescription}</p>
                  </div>
                </div>
                <div className="p-2.5 bg-blue-50 text-blue-800 border border-blue-200 rounded-xl text-[11px]">
                  📌 <strong>Workflow Chain:</strong> Manager Approval $\to$ Accounts Cost Review $\to$ IT Repair Execution.
                </div>
              </div>
            )}

            {/* Wizard Navigation Buttons */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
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
                    if (wizardStep === 2 && !issueDescription) {
                      toast.error('Please enter the issue description');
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
                  onClick={handleCreateRepair}
                  disabled={submitting}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold flex items-center gap-1.5 shadow-md shadow-amber-600/25"
                >
                  <FiCheck /> {submitting ? 'Submitting...' : 'Confirm & Submit Ticket'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Action Dialog Modal */}
      {actionModalOpen && currentRepair && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-200 text-xs">
            <div className="border-b border-slate-100 pb-2">
              <h3 className="font-bold text-slate-900 text-base">
                Confirm {actionType.toUpperCase()} Decision: <span className="text-indigo-600">{decision.toUpperCase()}</span>
              </h3>
              <p className="text-slate-400">Ticket: {currentRepair.ticketNumber}</p>
            </div>

            {decision === 'unrepairable' && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl">
                ⚠️ <strong>Warning:</strong> Declaring this unit unrepairable will automatically transition asset status to{' '}
                <strong>DISPOSED</strong> and condition to <strong>DAMAGED</strong>.
              </div>
            )}

            {actionType === 'accounts' && decision === 'approve' && (
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Approved Repair Cost (₹)</label>
                <input
                  type="number"
                  value={actualCostInput}
                  onChange={(e) => setActualCostInput(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            )}

            {actionType === 'it' && decision === 'complete' && (
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Final Invoiced Cost (₹)</label>
                <input
                  type="number"
                  value={actualCostInput}
                  onChange={(e) => setActualCostInput(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            )}

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Remarks / Justification</label>
              <textarea
                value={actionComment}
                onChange={(e) => setActionComment(e.target.value)}
                rows="2"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
                placeholder="Enter sign-off comments..."
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setActionModalOpen(false)}
                className="px-3 py-2 border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleExecuteAction}
                className={`px-4 py-2 text-white rounded-xl font-semibold shadow-sm ${
                  decision === 'reject' || decision === 'unrepairable'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                Confirm Decision
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
