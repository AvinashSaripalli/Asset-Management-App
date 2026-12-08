import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  fetchAllMaintenance,
  deleteMaintenance,
  createMaintenance,
} from '../features/maintenance/maintenanceSlice';
import { fetchAssets } from '../features/assets/assetSlice';
import PageHeader from '../components/common/PageHeader';
import Modal from '../components/common/Modal';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { SkeletonTable } from '../components/common/Skeleton';
import { FiTool, FiTrash2, FiPlus, FiCalendar } from 'react-icons/fi';
import { formatCurrency, formatDate } from '../utils/helpers';
import toast from 'react-hot-toast';

export default function MaintenancePage() {
  const dispatch = useDispatch();
  const { records, loading } = useSelector((state) => state.maintenance);
  const { assets } = useSelector((state) => state.assets);
  const { user } = useSelector((state) => state.auth);

  const [showModal, setShowModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [formData, setFormData] = useState({
    assetId: '',
    description: '',
    cost: '',
    performedAt: new Date().toISOString().slice(0, 10),
  });

  const canDelete = user?.role === 'ADMIN';

  useEffect(() => {
    dispatch(fetchAllMaintenance());
    dispatch(fetchAssets({ limit: 1000 }));
  }, [dispatch]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.assetId || !formData.description) {
      toast.error('Please select an asset and provide description');
      return;
    }
    const result = await dispatch(createMaintenance(formData));
    if (createMaintenance.fulfilled.match(result)) {
      toast.success('Maintenance record added');
      setShowModal(false);
      setFormData({ assetId: '', description: '', cost: '', performedAt: new Date().toISOString().slice(0, 10) });
      dispatch(fetchAllMaintenance());
    } else {
      toast.error(result.payload || 'Failed to add record');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const result = await dispatch(deleteMaintenance(deleteTarget));
    setDeleting(false);
    setDeleteTarget(null);
    if (deleteMaintenance.fulfilled.match(result)) {
      toast.success('Record deleted');
    } else {
      toast.error(result.payload || 'Failed to delete');
    }
  };

  return (
    <div>
      <PageHeader
        title="Maintenance"
        subtitle="Track all maintenance activities on your assets"
        actions={
          <button onClick={() => setShowModal(true)} className="btn-primary">
            <FiPlus className="text-base" /> Add Record
          </button>
        }
      />

      <div className="card overflow-hidden">
        {loading ? (
          <SkeletonTable rows={5} columns={4} />
        ) : records.length === 0 ? (
          <EmptyState
            icon={FiTool}
            title="No maintenance records"
            message="Add maintenance records to track repairs and servicing"
            action={
              <button onClick={() => setShowModal(true)} className="btn-primary">
                <FiPlus className="text-base" /> Add Record
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50 text-left text-[11px] text-slate-500 uppercase tracking-wider">
                  <th className="px-6 py-3.5 font-semibold">Asset</th>
                  <th className="px-6 py-3.5 font-semibold">Description</th>
                  <th className="px-6 py-3.5 font-semibold">Cost</th>
                  <th className="px-6 py-3.5 font-semibold">By</th>
                  <th className="px-6 py-3.5 font-semibold">Date</th>
                  {canDelete && <th className="px-6 py-3.5 font-semibold text-right">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <tr key={record.id} className="border-t border-slate-50 hover:bg-slate-50/60 transition-colors">
                    <td className="px-6 py-4">
                      <Link to={`/assets/${record.assetId}`} className="flex items-center gap-3 group">
                        <div className="w-9 h-9 rounded-lg bg-amber-50 flex items-center justify-center group-hover:bg-amber-100 transition-colors">
                          <FiTool className="text-amber-500" />
                        </div>
                        <div>
                          <span className="font-medium text-slate-800 group-hover:text-indigo-600 transition-colors">
                            {record.asset?.name || 'View Asset'}
                          </span>
                          {record.asset?.tagNumber && (
                            <span className="block text-xs text-slate-400 font-mono">{record.asset.tagNumber}</span>
                          )}
                        </div>
                      </Link>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600 max-w-xs">{record.description}</td>
                    <td className="px-6 py-4 text-sm font-semibold text-slate-800">
                      {formatCurrency(record.cost)}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-500">{record.user?.name || '—'}</td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-1.5 text-sm text-slate-600">
                        <FiCalendar className="text-slate-400 text-sm" />
                        {formatDate(record.performedAt)}
                      </span>
                    </td>
                    {canDelete && (
                      <td className="px-6 py-4">
                        <div className="flex justify-end">
                          <button
                            onClick={() => setDeleteTarget(record.id)}
                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Delete"
                          >
                            <FiTrash2 />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Add Maintenance Record">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Asset *</label>
            <div className="relative">
              <FiTool className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <select
                value={formData.assetId}
                onChange={(e) => setFormData({ ...formData, assetId: e.target.value })}
                className="input pl-10"
                required
              >
                <option value="">Select asset</option>
                {assets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} {a.tagNumber ? `(${a.tagNumber})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="label">Description *</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="input"
              rows="3"
              placeholder="Describe the maintenance performed..."
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Cost</label>
              <input
                type="number"
                value={formData.cost}
                onChange={(e) => setFormData({ ...formData, cost: e.target.value })}
                className="input"
                placeholder="0.00"
                step="0.01"
                min="0"
              />
            </div>
            <div>
              <label className="label">Date</label>
              <input
                type="date"
                value={formData.performedAt}
                onChange={(e) => setFormData({ ...formData, performedAt: e.target.value })}
                className="input"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Add Record</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete record?"
        message="This maintenance record will be permanently removed."
      />
    </div>
  );
}
