import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  fetchApprovalQueue,
  processRequestAction,
} from '../features/requests/requestSlice';
import API from '../services/api';
import PageHeader from '../components/common/PageHeader';
import EmptyState from '../components/common/EmptyState';
import RequestStatusBadge from '../components/requests/RequestStatusBadge';
import RequestDetailModal from '../components/requests/RequestDetailModal';
import { SkeletonTable } from '../components/common/Skeleton';
import {
  FiCheckCircle,
  FiUser,
  FiClock,
  FiTool,
  FiCornerDownLeft,
  FiRepeat,
  FiTrash2,
  FiCheck,
  FiX,
  FiBox,
} from 'react-icons/fi';
import { formatDate } from '../utils/helpers';
import toast from 'react-hot-toast';

export default function Approvals() {
  const dispatch = useDispatch();
  const { approvals, loading, actionLoading } = useSelector((state) => state.requests);
  const { user } = useSelector((state) => state.auth);

  const [activeTab, setActiveTab] = useState('requests');
  const [selected, setSelected] = useState(null);
  const [availableAssets, setAvailableAssets] = useState([]);

  // Multi-module pending approval lists
  const [repairs, setRepairs] = useState([]);
  const [returns, setReturns] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [disposals, setDisposals] = useState([]);
  const [loadingOther, setLoadingOther] = useState(false);

  const loadAllApprovals = async () => {
    dispatch(fetchApprovalQueue());
    setLoadingOther(true);
    try {
      const [repRes, retRes, trfRes, dspRes] = await Promise.all([
        API.get('/repairs'),
        API.get('/returns'),
        API.get('/transfers/company'),
        API.get('/disposals'),
      ]);

      // Filter each lifecycle by what requires approval based on user role
      const isMgr = ['ADMIN', 'MANAGER'].includes(user?.role);
      const isAcct = ['ADMIN', 'ACCOUNTS'].includes(user?.role);
      const isIt = ['ADMIN', 'IT'].includes(user?.role);
      const isHr = ['ADMIN', 'HR'].includes(user?.role);

      setRepairs(
        (repRes.data.data || []).filter((r) => {
          if (isMgr && r.status === 'pending_manager') return true;
          if (isAcct && r.status === 'pending_accounts') return true;
          if (isIt && ['pending_it', 'in_progress'].includes(r.status)) return true;
          return false;
        })
      );

      setReturns(
        (retRes.data.data || []).filter((r) => {
          if (isIt && r.status === 'pending_it') return true;
          if (isHr && r.status === 'pending_hr') return true;
          return false;
        })
      );

      setTransfers(
        (trfRes.data.data || []).filter((t) => {
          if (isMgr && t.status === 'pending_manager') return true;
          if (isHr && t.status === 'pending_hr') return true;
          return false;
        })
      );

      setDisposals(
        (dspRes.data.data || []).filter((d) => {
          if (isMgr && d.status === 'pending_manager') return true;
          if (isIt && d.status === 'it_processing') return true;
          return false;
        })
      );
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingOther(false);
    }
  };

  useEffect(() => {
    loadAllApprovals();
  }, [dispatch, user]);

  const loadAssets = async () => {
    try {
      const res = await API.get('/assets?status=AVAILABLE&limit=500');
      setAvailableAssets(res.data.assets || []);
    } catch {
      setAvailableAssets([]);
    }
  };

  const openRequest = (r) => {
    setSelected(r);
    if (['it_checking', 'pending_assignment', 'return_to_it'].includes(r.status)) {
      loadAssets();
    }
  };

  const handleAction = async (action, payload) => {
    if (!selected) return;
    const result = await dispatch(processRequestAction({ id: selected.id, action, payload }));
    if (processRequestAction.fulfilled.match(result)) {
      toast.success('Request updated');
      setSelected(null);
      loadAllApprovals();
    } else {
      toast.error(result.payload || 'Action failed');
    }
  };

  // Direct quick actions for lifecycle items
  const quickActionRepair = async (id, stage, decision) => {
    try {
      if (stage === 'manager') {
        await API.patch(`/repairs/${id}/manager`, { action: decision, comment: `Approved via Approvals Center` });
      } else if (stage === 'accounts') {
        await API.patch(`/repairs/${id}/accounts`, { action: decision, comment: `Approved via Approvals Center` });
      }
      toast.success(`Repair ticket ${decision}d`);
      loadAllApprovals();
    } catch (err) {
      toast.error('Action failed');
    }
  };

  const quickActionTransfer = async (id, stage, decision) => {
    try {
      if (stage === 'manager') {
        await API.patch(`/transfers/company/${id}/manager`, { action: decision, comment: `Manager approval` });
      } else if (stage === 'hr') {
        await API.patch(`/transfers/company/${id}/hr`, { action: decision, comment: `HR processed` });
      }
      toast.success(`Transfer ${decision}d`);
      loadAllApprovals();
    } catch (err) {
      toast.error('Action failed');
    }
  };

  const quickActionDisposal = async (id, stage, decision) => {
    try {
      if (stage === 'manager') {
        await API.patch(`/disposals/${id}/manager`, { action: decision, comment: `Manager disposal approval` });
      } else if (stage === 'it') {
        await API.patch(`/disposals/${id}/it`, { action: decision, comment: `IT retired asset` });
      }
      toast.success(`Disposal ${decision}d`);
      loadAllApprovals();
    } catch (err) {
      toast.error('Action failed');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Approvals Center (${user?.role})`}
        subtitle="Role-aware sign-off hub across all 6 fixed asset approval state machines"
      />

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        <button
          onClick={() => setActiveTab('requests')}
          className={`px-3.5 py-2 rounded-xl font-semibold flex items-center gap-1.5 transition-all ${
            activeTab === 'requests'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <FiBox /> Asset Requests ({approvals.length})
        </button>

        <button
          onClick={() => setActiveTab('repairs')}
          className={`px-3.5 py-2 rounded-xl font-semibold flex items-center gap-1.5 transition-all ${
            activeTab === 'repairs'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <FiTool /> Repairs ({repairs.length})
        </button>

        <button
          onClick={() => setActiveTab('returns')}
          className={`px-3.5 py-2 rounded-xl font-semibold flex items-center gap-1.5 transition-all ${
            activeTab === 'returns'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <FiCornerDownLeft /> Returns ({returns.length})
        </button>

        <button
          onClick={() => setActiveTab('transfers')}
          className={`px-3.5 py-2 rounded-xl font-semibold flex items-center gap-1.5 transition-all ${
            activeTab === 'transfers'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <FiRepeat /> Inter-Company ({transfers.length})
        </button>

        <button
          onClick={() => setActiveTab('disposals')}
          className={`px-3.5 py-2 rounded-xl font-semibold flex items-center gap-1.5 transition-all ${
            activeTab === 'disposals'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <FiTrash2 /> Disposals ({disposals.length})
        </button>
      </div>

      {/* Tab Content */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        {activeTab === 'requests' && (
          <div>
            {loading ? (
              <SkeletonTable rows={5} columns={5} />
            ) : approvals.length === 0 ? (
              <EmptyState
                icon={FiCheckCircle}
                title="All caught up!"
                message="No asset requests currently pending your role's sign-off."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase">
                    <tr>
                      <th className="px-6 py-3.5">Request Type</th>
                      <th className="px-6 py-3.5">Category</th>
                      <th className="px-6 py-3.5">Assigned Target</th>
                      <th className="px-6 py-3.5">Stage</th>
                      <th className="px-6 py-3.5">Created</th>
                      <th className="px-6 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {approvals.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-6 py-4">
                          <p className="font-bold text-slate-900">{r.requestTypeLabel || r.requestType}</p>
                          <p className="text-[11px] text-slate-400 font-medium">{r.company}</p>
                        </td>
                        <td className="px-6 py-4 font-semibold text-slate-700">{r.categoryName || '—'}</td>
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                            <FiUser className="text-slate-400" />
                            {r.assignedEmployee?.name || r.requester?.name || '—'}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <RequestStatusBadge status={r.status} />
                        </td>
                        <td className="px-6 py-4 text-slate-500">
                          <span className="inline-flex items-center gap-1.5">
                            <FiClock className="text-slate-400" /> {formatDate(r.createdAt)}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            onClick={() => openRequest(r)}
                            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold text-xs shadow-sm"
                          >
                            Review & Act
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Repairs Queue */}
        {activeTab === 'repairs' && (
          <div className="overflow-x-auto">
            {repairs.length === 0 ? (
              <EmptyState icon={FiCheckCircle} title="No repairs pending" message="No repair tickets require your approval right now." />
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase">
                  <tr>
                    <th className="px-6 py-3.5">Ticket</th>
                    <th className="px-6 py-3.5">Asset</th>
                    <th className="px-6 py-3.5">Issue</th>
                    <th className="px-6 py-3.5">Estimated Cost</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5 text-right">Fast Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {repairs.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4 font-mono font-bold text-slate-900">{r.ticketNumber}</td>
                      <td className="px-6 py-4 font-semibold text-slate-900">{r.asset?.name}</td>
                      <td className="px-6 py-4 text-slate-600 max-w-xs truncate">{r.issueDescription}</td>
                      <td className="px-6 py-4 font-bold text-slate-900">₹{Number(r.estimatedCost || 0).toLocaleString()}</td>
                      <td className="px-6 py-4">
                        <span className="px-2 py-0.5 rounded font-semibold text-[10px] bg-amber-100 text-amber-800">
                          {r.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right space-x-1.5 whitespace-nowrap">
                        {r.status === 'pending_manager' && (
                          <>
                            <button
                              onClick={() => quickActionRepair(r.id, 'manager', 'approve')}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-semibold"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => quickActionRepair(r.id, 'manager', 'reject')}
                              className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded font-semibold"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {r.status === 'pending_accounts' && (
                          <>
                            <button
                              onClick={() => quickActionRepair(r.id, 'accounts', 'approve')}
                              className="px-2.5 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded font-semibold"
                            >
                              Approve Cost
                            </button>
                            <button
                              onClick={() => quickActionRepair(r.id, 'accounts', 'reject')}
                              className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded font-semibold"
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
            )}
          </div>
        )}

        {/* Returns Queue */}
        {activeTab === 'returns' && (
          <div className="overflow-x-auto">
            {returns.length === 0 ? (
              <EmptyState icon={FiCheckCircle} title="No returns pending" message="No asset returns currently awaiting your inspection or sign-off." />
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase">
                  <tr>
                    <th className="px-6 py-3.5">Return #</th>
                    <th className="px-6 py-3.5">Employee</th>
                    <th className="px-6 py-3.5">Reason</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {returns.map((ret) => (
                    <tr key={ret.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4 font-mono font-bold text-slate-900">{ret.returnNumber}</td>
                      <td className="px-6 py-4 font-semibold text-slate-900">{ret.employee?.name}</td>
                      <td className="px-6 py-4 text-slate-600">{ret.reason}</td>
                      <td className="px-6 py-4">
                        <span className="px-2 py-0.5 rounded font-semibold text-[10px] bg-pink-100 text-pink-800">
                          {ret.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <a
                          href="/returns"
                          className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-semibold"
                        >
                          Go to Inspection Form
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Transfers Queue */}
        {activeTab === 'transfers' && (
          <div className="overflow-x-auto">
            {transfers.length === 0 ? (
              <EmptyState icon={FiCheckCircle} title="No transfers pending" message="No inter-company asset transfers require your approval." />
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase">
                  <tr>
                    <th className="px-6 py-3.5">Transfer #</th>
                    <th className="px-6 py-3.5">Asset</th>
                    <th className="px-6 py-3.5">Origin $\to$ Destination</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5 text-right">Fast Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transfers.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4 font-mono font-bold text-slate-900">{t.transferNumber}</td>
                      <td className="px-6 py-4 font-semibold text-slate-900">{t.asset?.name}</td>
                      <td className="px-6 py-4 font-bold text-indigo-700">{t.sourceCompany} $\to$ {t.destinationCompany}</td>
                      <td className="px-6 py-4">
                        <span className="px-2 py-0.5 rounded font-semibold text-[10px] bg-amber-100 text-amber-800">
                          {t.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right space-x-1.5 whitespace-nowrap">
                        {t.status === 'pending_manager' && (
                          <>
                            <button
                              onClick={() => quickActionTransfer(t.id, 'manager', 'approve')}
                              className="px-2.5 py-1 bg-emerald-600 text-white rounded font-semibold"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => quickActionTransfer(t.id, 'manager', 'reject')}
                              className="px-2.5 py-1 bg-rose-600 text-white rounded font-semibold"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {t.status === 'pending_hr' && (
                          <button
                            onClick={() => quickActionTransfer(t.id, 'hr', 'complete')}
                            className="px-2.5 py-1 bg-indigo-600 text-white rounded font-semibold"
                          >
                            Re-Key & Complete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Disposals Queue */}
        {activeTab === 'disposals' && (
          <div className="overflow-x-auto">
            {disposals.length === 0 ? (
              <EmptyState icon={FiCheckCircle} title="No disposals pending" message="No asset retirements pending sign-off." />
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase">
                  <tr>
                    <th className="px-6 py-3.5">Disposal #</th>
                    <th className="px-6 py-3.5">Asset</th>
                    <th className="px-6 py-3.5">Method & Reason</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5 text-right">Fast Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {disposals.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4 font-mono font-bold text-slate-900">{d.disposalNumber}</td>
                      <td className="px-6 py-4 font-semibold text-slate-900">{d.asset?.name}</td>
                      <td className="px-6 py-4 text-slate-600">{d.method} - {d.reason}</td>
                      <td className="px-6 py-4">
                        <span className="px-2 py-0.5 rounded font-semibold text-[10px] bg-amber-100 text-amber-800">
                          {d.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right space-x-1.5 whitespace-nowrap">
                        {d.status === 'pending_manager' && (
                          <>
                            <button
                              onClick={() => quickActionDisposal(d.id, 'manager', 'approve')}
                              className="px-2.5 py-1 bg-emerald-600 text-white rounded font-semibold"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => quickActionDisposal(d.id, 'manager', 'reject')}
                              className="px-2.5 py-1 bg-rose-600 text-white rounded font-semibold"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {d.status === 'it_processing' && (
                          <button
                            onClick={() => quickActionDisposal(d.id, 'it', 'complete')}
                            className="px-2.5 py-1 bg-rose-700 text-white rounded font-semibold"
                          >
                            Retire Asset
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {selected && (
        <RequestDetailModal
          request={selected}
          user={user}
          availableAssets={availableAssets}
          onAction={handleAction}
          actionLoading={actionLoading}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
