import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import {
  FiUserCheck,
  FiArrowRight,
  FiBox,
  FiUser,
  FiCheckCircle,
} from 'react-icons/fi';
import API from '../services/api';
import toast from 'react-hot-toast';
import Spinner from '../components/common/Spinner';

export default function UserTransferPage() {
  const { user } = useSelector((state) => state.auth);
  const [assets, setAssets] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [targetEmployeeId, setTargetEmployeeId] = useState('');
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [assetsRes, usersRes] = await Promise.all([
        API.get('/assets?limit=100'),
        API.get('/users/directory'),
      ]);
      setAssets((assetsRes.data.data || []).filter((a) => a.status !== 'DISPOSED'));
      setUsers(usersRes.data.data || []);
    } catch (err) {
      toast.error('Failed to load assets and employees');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleExecuteTransfer = async (e) => {
    e.preventDefault();
    if (!selectedAssetId || !targetEmployeeId) {
      toast.error('Please select both an asset and target recipient employee');
      return;
    }

    try {
      setSubmitting(true);
      const res = await API.post('/transfers/user-to-user', {
        assetId: selectedAssetId,
        targetEmployeeId,
        remarks,
      });
      toast.success(res.data.message || 'Asset successfully reassigned');
      setSelectedAssetId('');
      setTargetEmployeeId('');
      setRemarks('');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Transfer failed');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedAsset = assets.find((a) => a.id === selectedAssetId);
  const selectedRecipient = users.find((u) => u.id === targetEmployeeId);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
        <div className="w-12 h-12 bg-sky-50 text-sky-600 rounded-xl flex items-center justify-center text-2xl font-bold">
          <FiUserCheck />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Direct Asset Handover (User-to-User)</h1>
          <p className="text-xs text-slate-500">
            Authorized IT fast-lane to reassign physical custody of an active or available asset to another employee.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : (
        <form onSubmit={handleExecuteTransfer} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            {/* Step 1: Asset to Reassign */}
            <div className="space-y-3 p-4 bg-slate-50 border border-slate-200 rounded-xl">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                <FiBox className="text-indigo-600" /> 1. Select Asset
              </h3>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Company Asset *</label>
                <select
                  value={selectedAssetId}
                  onChange={(e) => setSelectedAssetId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
                  required
                >
                  <option value="">-- Choose Asset from Register --</option>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.assetCode} - {a.name} ({a.company} • {a.status})
                    </option>
                  ))}
                </select>
              </div>

              {selectedAsset ? (
                <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-1">
                  <p className="font-bold text-slate-900">{selectedAsset.name}</p>
                  <p className="text-slate-500">Tag: {selectedAsset.tagNumber || 'N/A'}</p>
                  <p className="text-slate-500">
                    Current Holder:{' '}
                    <span className="font-semibold text-indigo-700">
                      {selectedAsset.assignedTo || 'Unassigned / Available'}
                    </span>
                  </p>
                  <p className="text-slate-500">Status: {selectedAsset.status} • Condition: {selectedAsset.condition}</p>
                </div>
              ) : (
                <p className="text-slate-400 italic">Select an asset to view current holder</p>
              )}
            </div>

            {/* Step 2: Target Recipient */}
            <div className="space-y-3 p-4 bg-slate-50 border border-slate-200 rounded-xl">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                <FiUser className="text-sky-600" /> 2. New Recipient Employee
              </h3>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Target Employee *</label>
                <select
                  value={targetEmployeeId}
                  onChange={(e) => setTargetEmployeeId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-500 bg-white"
                  required
                >
                  <option value="">-- Choose Employee --</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.department || 'General'} • {u.role})
                    </option>
                  ))}
                </select>
              </div>

              {selectedRecipient ? (
                <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-1">
                  <p className="font-bold text-slate-900">{selectedRecipient.name}</p>
                  <p className="text-slate-500">Email: {selectedRecipient.email}</p>
                  <p className="text-slate-500">Department: {selectedRecipient.department || 'Staff'}</p>
                  <p className="text-slate-500">Designation: {selectedRecipient.designation || 'Specialist'}</p>
                </div>
              ) : (
                <p className="text-slate-400 italic">Select employee to receive this asset</p>
              )}
            </div>
          </div>

          {/* Remarks */}
          <div className="text-xs">
            <label className="font-semibold text-slate-700 block mb-1">Transfer Remarks / Custody Reason</label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Desk swap, temporary assignment for project sprint, direct IT handover..."
              className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Visual Handover Banner */}
          {selectedAsset && selectedRecipient && (
            <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-xl flex items-center justify-between text-xs">
              <div className="text-center">
                <span className="text-slate-500 block text-[10px] uppercase">Current Custody</span>
                <span className="font-bold text-slate-800">{selectedAsset.assignedTo || 'IT Inventory Pool'}</span>
              </div>
              <FiArrowRight className="text-indigo-600 text-xl font-bold" />
              <div className="text-center">
                <span className="text-slate-500 block text-[10px] uppercase">New Custody</span>
                <span className="font-bold text-indigo-700">{selectedRecipient.name}</span>
              </div>
            </div>
          )}

          {/* Submit */}
          <div className="flex justify-end pt-3 border-t border-slate-100">
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-bold text-xs shadow-md shadow-sky-600/25 flex items-center gap-2"
            >
              <FiCheckCircle /> {submitting ? 'Executing Transfer...' : 'Confirm Custody Handover'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
