import { useState, useEffect } from 'react';
import Modal from '../common/Modal';
import RequestStatusBadge from './RequestStatusBadge';
import RequestHistoryTimeline from './RequestHistoryTimeline';
import Spinner from '../common/Spinner';
import { FiUser, FiBriefcase, FiBox, FiTag, FiMessageSquare } from 'react-icons/fi';

export default function RequestDetailModal({ request, user, onAction, actionLoading, onClose, assets = [] }) {
  const [comment, setComment] = useState('');
  const [paComment, setPaComment] = useState('');
  const [poNumber, setPoNumber] = useState('');
  const [vendor, setVendor] = useState('');
  const [purchaseCost, setPurchaseCost] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [selectedAssetId, setSelectedAssetId] = useState('');

  useEffect(() => {
    setComment('');
    setPaComment('');
    setPoNumber('');
    setVendor('');
    setPurchaseCost('');
    setCurrency('INR');
    setSelectedAssetId(request?.reservedAsset?.id || '');
  }, [request?.id]);

  if (!request) return null;

  const status = request.status;
  const role = user?.role;
  const isProductRole = (r) => role === 'ADMIN' || role === r;

  const run = (action, payload = {}) => {
    onAction(action, { ...payload, comment: comment || paComment || undefined, assetId: selectedAssetId || payload.assetId });
  };

  const actions = [];

  const showAssetPicker =
    ['it_checking', 'pending_assignment', 'return_to_it'].includes(status) && isProductRole('IT');

  if (status === 'pending_hr' && isProductRole('HR')) {
    actions.push(
      <button key="verify" onClick={() => run('hr_verify')} className="btn-success">Verify & Forward to IT</button>,
      <button key="reject" onClick={() => run('hr_reject')} className="btn-danger">Reject</button>
    );
  }

  if (status === 'it_checking' && isProductRole('IT')) {
    actions.push(
      <button
        key="available"
        onClick={() => run('it_available', { assetId: selectedAssetId || request.reservedAsset?.id })}
        className="btn-primary"
        disabled={!selectedAssetId && !request.reservedAsset?.id}
        title={!selectedAssetId && !request.reservedAsset?.id ? 'Select an asset to reserve' : ''}
      >
        Reserve Asset
      </button>,
      <button key="notavail" onClick={() => run('it_not_available')} className="btn-secondary">Convert to Procurement</button>
    );
  }

  if (['reserve_manager_pending', 'procurement_manager_pending'].includes(status) && isProductRole('MANAGER')) {
    actions.push(
      <button key="approve" onClick={() => run('manager_approve')} className="btn-success">Approve</button>,
      <button key="reject" onClick={() => run('manager_reject')} className="btn-danger">Reject</button>
    );
  }

  if (status === 'final_manager_pending' && isProductRole('MANAGER')) {
    actions.push(
      <button key="fapprove" onClick={() => run('manager_final_approve')} className="btn-success">Approve & Send to Employee</button>,
      <button key="fback" onClick={() => run('manager_return_to_it')} className="btn-secondary">Send Back to IT</button>
    );
  }

  if (['pending_assignment', 'return_to_it'].includes(status) && isProductRole('IT')) {
    actions.push(
      <button
        key="assign"
        onClick={() => run('it_assign', { assetId: selectedAssetId || request.reservedAsset?.id })}
        className="btn-primary"
        disabled={!selectedAssetId && !request.reservedAsset?.id}
        title={!selectedAssetId && !request.reservedAsset?.id ? 'No asset selected' : ''}
      >
        Assign Asset
      </button>
    );
  }

  if (status === 'employee_pending' && (user?.id === request.assignedEmployeeId || user?.id === request.requesterId)) {
    actions.push(
      <button key="accept" onClick={() => run('employee_accept')} className="btn-success">Accept Asset</button>,
      <button key="decline" onClick={() => run('employee_decline')} className="btn-danger">Decline</button>
    );
  }

  if (status === 'accounts_pending' && isProductRole('ACCOUNTS')) {
    actions.push(
      <button
        key="checklist"
        onClick={() => run('accounts_complete_checklist', {
          poNumber,
          vendor,
          purchaseCost: purchaseCost === '' ? undefined : Number(purchaseCost),
          currency,
        })}
        className="btn-primary"
        disabled={!poNumber}
        title={!poNumber ? 'PO number required' : ''}
      >
        Complete Checklist & Forward to IT
      </button>
    );
  }

  if (status === 'asset_registration' && isProductRole('IT')) {
    actions.push(
      <button key="register" onClick={() => run('mark_registered')} className="btn-primary">Register Asset</button>
    );
  }

  return (
    <Modal isOpen onClose={onClose} title="Request Details" size="lg">
      <div className="space-y-6">
        {/* Summary */}
        <div className="grid grid-cols-2 gap-4">
          <InfoItem icon={FiBriefcase} label="Company" value={request.company || '—'} />
          <InfoItem icon={FiTag} label="Category" value={request.categoryName || '—'} />
          <InfoItem icon={FiBox} label="Type" value={request.requestTypeLabel || request.requestType} />
          <InfoItem icon={FiUser} label="Requested By" value={request.requester?.name || '—'} />
          <InfoItem
            icon={FiUser}
            label="Employee"
            value={request.assignedEmployee?.name || request.requester?.name || '—'}
          />
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">Status</p>
            <RequestStatusBadge status={status} />
          </div>
        </div>

        {request.reservedAsset && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">Reserved Asset</p>
            <p className="font-medium text-slate-800">{request.reservedAsset.name}</p>
            <p className="text-xs text-slate-500 font-mono">
              {request.reservedAsset.assetCode} · {request.reservedAsset.tagNumber}
            </p>
          </div>
        )}

        {showAssetPicker && (
          <div>
            <label className="label">
              Select Asset <span className="text-xs text-slate-400">(AVAILABLE)</span>
            </label>
            <select
              value={selectedAssetId || ''}
              onChange={(e) => setSelectedAssetId(e.target.value)}
              className="input"
            >
              <option value="">— Select an available asset —</option>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.assetCode}) {a.tagNumber ? ` · ${a.tagNumber}` : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        {request.requesterComment && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-4">
            <p className="text-xs font-semibold text-amber-600 uppercase tracking-wide mb-1">Justification</p>
            <p className="text-sm text-slate-700">{request.requesterComment}</p>
          </div>
        )}

        {/* Comment input for approvers */}
        {(['hr_verify', 'hr_reject', 'manager_approve', 'manager_reject', 'manager_final_approve', 'manager_return_to_it', 'it_not_available'].find(
          (a) => statusAware(a, status)
        )) ? (
          <div>
            <label className="label">Comment</label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="input"
              rows="2"
              placeholder="Add an optional comment"
            />
          </div>
        ) : null}

        {/* Accounts checklist form */}
        {status === 'accounts_pending' && isProductRole('ACCOUNTS') ? (
          <div className="rounded-xl bg-violet-50 border border-violet-200 p-4 space-y-3">
            <p className="text-xs font-semibold text-violet-600 uppercase tracking-wide">Procurement & PO Details</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">PO Number</label>
                <input value={poNumber} onChange={(e) => setPoNumber(e.target.value)} className="input" placeholder="PO-001" />
              </div>
              <div>
                <label className="label">Vendor</label>
                <input value={vendor} onChange={(e) => setVendor(e.target.value)} className="input" />
              </div>
              <div>
                <label className="label">Purchase Cost</label>
                <input type="number" value={purchaseCost} onChange={(e) => setPurchaseCost(e.target.value)} className="input" />
              </div>
              <div>
                <label className="label">Currency</label>
                <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="input">
                  <option value="INR">INR</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                </select>
              </div>
            </div>
            <div>
              <label className="label">Accounts Comment</label>
              <input value={paComment} onChange={(e) => setPaComment(e.target.value)} className="input" placeholder="Notes" />
            </div>
          </div>
        ) : null}

        {/* Timeline */}
        <div>
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">History</p>
          <RequestHistoryTimeline history={request.history} />
        </div>

        {/* Actions */}
        {actions.length > 0 && (
          <div className="flex flex-wrap justify-end gap-3 pt-4 border-t border-slate-100">
            {actionLoading ? (
              <Spinner />
            ) : (
              actions.map((a) => a)
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

function statusAware(action, status) {
  const map = {
    hr_verify: status === 'pending_hr',
    hr_reject: status === 'pending_hr',
    manager_approve: ['reserve_manager_pending', 'procurement_manager_pending'].includes(status),
    manager_reject: ['reserve_manager_pending', 'procurement_manager_pending', 'final_manager_pending', 'payment_approval_pending'].includes(status),
    manager_final_approve: status === 'final_manager_pending',
    manager_return_to_it: status === 'final_manager_pending',
    it_not_available: status === 'it_checking',
  };
  return !!map[action];
}

function InfoItem({ icon: Icon, label, value }) {
  return (
    <div>
      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1 flex items-center gap-1">
        <Icon className="text-slate-400" /> {label}
      </p>
      <p className="text-sm font-medium text-slate-700">{value}</p>
    </div>
  );
}
