import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { fetchAssetById, deleteAsset, clearSelected } from '../features/assets/assetSlice';
import { createMaintenance } from '../features/maintenance/maintenanceSlice';
import Modal from '../components/common/Modal';
import PageHeader from '../components/common/PageHeader';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { SkeletonCard } from '../components/common/Skeleton';
import { formatCurrency, formatDate, formatDateTime } from '../utils/helpers';
import { STATUS_COLORS } from '../utils/constants';
import toast from 'react-hot-toast';
import {
  FiArrowLeft,
  FiEdit,
  FiTrash2,
  FiBox,
  FiTool,
  FiMapPin,
  FiUser,
  FiTag,
  FiCalendar,
  FiShield,
  FiMaximize2,
  FiPrinter,
  FiRepeat,
  FiUserCheck,
  FiCpu,
  FiHardDrive,
  FiActivity,
} from 'react-icons/fi';

export default function AssetDetail() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { selectedAsset, loading } = useSelector((state) => state.assets);
  const { user } = useSelector((state) => state.auth);

  const [showMaintenance, setShowMaintenance] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [maintenanceData, setMaintenanceData] = useState({
    assetId: id,
    description: '',
    cost: '',
    performedAt: new Date().toISOString().slice(0, 10),
  });

  const canEdit = ['ADMIN', 'MANAGER', 'IT'].includes(user?.role);
  const canDelete = user?.role === 'ADMIN';

  useEffect(() => {
    dispatch(fetchAssetById(id));
    return () => {
      dispatch(clearSelected());
    };
  }, [dispatch, id]);

  const handleDelete = async () => {
    setDeleting(true);
    const result = await dispatch(deleteAsset(id));
    setDeleting(false);
    setShowDelete(false);
    if (deleteAsset.fulfilled.match(result)) {
      toast.success('Asset deleted');
      navigate('/assets');
    } else {
      toast.error(result.payload || 'Failed to delete');
    }
  };

  const handleMaintenance = async (e) => {
    e.preventDefault();
    if (!maintenanceData.description) {
      toast.error('Please provide a description');
      return;
    }
    const result = await dispatch(createMaintenance(maintenanceData));
    if (createMaintenance.fulfilled.match(result)) {
      toast.success('Maintenance record added');
      setShowMaintenance(false);
      dispatch(fetchAssetById(id));
    } else {
      toast.error(result.payload || 'Failed to add maintenance');
    }
  };

  if (loading || !selectedAsset) {
    return (
      <div className="max-w-6xl space-y-6">
        <SkeletonCard lines={4} />
      </div>
    );
  }

  const detailItems = [
    { icon: FiTag, label: 'Asset Code', value: selectedAsset.assetCode || '—' },
    { icon: FiTag, label: 'Asset Tag (Physical)', value: selectedAsset.tagNumber || '—' },
    { icon: FiBox, label: 'Category & Sub', value: `${selectedAsset.category?.name || 'General'}${selectedAsset.subcategory ? ` (${selectedAsset.subcategory})` : ''}` },
    { icon: FiShield, label: 'Corporate Entity', value: selectedAsset.company || 'KNPL' },
    {
      icon: FiMapPin,
      label: 'Location / Branch',
      value: [selectedAsset.branch, selectedAsset.department, selectedAsset.location?.name].filter(Boolean).join(' · ') || '—',
    },
    { icon: FiUser, label: 'Current Assignee', value: selectedAsset.assignedTo || 'Unassigned / In Storage Pool' },
    { icon: FiCalendar, label: 'Purchase Date', value: formatDate(selectedAsset.purchaseDate) },
    { icon: FiCalendar, label: 'Warranty End Date', value: formatDate(selectedAsset.warrantyEnd) },
  ];

  const currentDepreciation = Math.max(
    0,
    Number(selectedAsset.purchasePrice || 0) - Number(selectedAsset.currentValue || 0)
  );
  const depreciationPercent =
    selectedAsset.purchasePrice > 0 ? ((currentDepreciation / selectedAsset.purchasePrice) * 100).toFixed(1) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={selectedAsset.name}
        subtitle={
          <div className="flex items-center gap-2 mt-1">
            <span className={`badge ${STATUS_COLORS[selectedAsset.status] || 'bg-slate-100 text-slate-600'}`}>
              <span className="w-1.5 h-1.5 rounded-full bg-current opacity-60 mr-1" />
              {selectedAsset.status.replace(/_/g, ' ')}
            </span>
            <span className="text-xs text-slate-400 font-mono">Condition: {selectedAsset.condition}</span>
          </div>
        }
        actions={
          <>
            <Link to="/assets" className="btn-secondary">
              <FiArrowLeft className="text-base" /> Back to Register
            </Link>
            <button
              onClick={() => setQrModalOpen(true)}
              className="btn-secondary flex items-center gap-1.5"
              title="Print QR Tag"
            >
              <FiMaximize2 /> View QR Tag
            </button>
            {canEdit && (
              <Link to={`/assets/${id}/edit`} className="btn-secondary">
                <FiEdit className="text-base" /> Edit Asset
              </Link>
            )}
            {canDelete && (
              <button onClick={() => setShowDelete(true)} className="btn-danger">
                <FiTrash2 className="text-base" /> Delete
              </button>
            )}
          </>
        }
      />

      {/* Lifecycle Action Bar */}
      <div className="bg-slate-900 text-white p-4 rounded-2xl shadow-md flex flex-wrap items-center justify-between gap-3 text-xs">
        <span className="font-semibold text-slate-300 uppercase tracking-wider text-[10px]">
          Lifecycle Actions for this Asset:
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/repairs"
            className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-semibold flex items-center gap-1.5 transition-colors"
          >
            <FiTool /> Raise Repair
          </Link>
          <Link
            to="/transfers/user"
            className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg font-semibold flex items-center gap-1.5 transition-colors"
          >
            <FiUserCheck /> Handover to User
          </Link>
          <Link
            to="/transfers/company"
            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold flex items-center gap-1.5 transition-colors"
          >
            <FiRepeat /> Inter-Company Move
          </Link>
          <Link
            to="/disposals"
            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-semibold flex items-center gap-1.5 transition-colors"
          >
            <FiTrash2 /> Retire / Dispose
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Image & Financial Summary */}
        <div className="lg:col-span-1 space-y-6">
          <div className="card overflow-hidden group">
            <div className="aspect-square bg-slate-50 flex items-center justify-center p-6">
              {selectedAsset.imageUrl ? (
                <img
                  src={selectedAsset.imageUrl}
                  alt={selectedAsset.name}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-center">
                  <FiBox className="text-6xl text-slate-300 mx-auto" />
                  <p className="text-xs text-slate-400 mt-2">No photo uploaded</p>
                </div>
              )}
            </div>
          </div>

          <div className="card p-6 space-y-4">
            <h3 className="font-bold text-slate-800 text-sm">Commercial & Valuation</h3>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Purchase Cost</span>
                <span className="font-bold text-slate-900">
                  {selectedAsset.currency || 'INR'} {formatCurrency(selectedAsset.purchasePrice)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Current Book Value</span>
                <span className="font-bold text-emerald-600">{formatCurrency(selectedAsset.currentValue)}</span>
              </div>
              <div className="border-t border-slate-100 pt-3">
                <div className="flex justify-between items-center mb-1.5">
                  <span className="text-slate-500">Depreciation</span>
                  <span className="font-bold text-rose-600">-{formatCurrency(currentDepreciation)}</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-rose-500 rounded-full"
                    style={{ width: `${Math.min(depreciationPercent, 100)}%` }}
                  />
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  {depreciationPercent}% depreciated from initial capitalization
                </p>
              </div>
              {selectedAsset.vendor && (
                <div className="flex justify-between items-center pt-2 border-t border-slate-100">
                  <span className="text-slate-500">Vendor</span>
                  <span className="font-medium text-slate-700 truncate max-w-[150px]">{selectedAsset.vendor}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Columns: Master Info, IT Configuration, History */}
        <div className="lg:col-span-2 space-y-6">
          <div className="card p-6">
            <h3 className="font-bold text-slate-800 text-sm mb-4">Identification & Master Record</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              {detailItems.map((item) => (
                <div key={item.label} className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0">
                    <item.icon className="text-sm" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">{item.label}</p>
                    <p className="text-xs font-semibold text-slate-800 mt-0.5 break-words">{item.value}</p>
                  </div>
                </div>
              ))}
            </div>

            {selectedAsset.description && (
              <div className="mt-4 pt-4 border-t border-slate-100 text-xs">
                <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold mb-1">Remarks / Notes</p>
                <p className="text-slate-700 leading-relaxed bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                  {selectedAsset.description}
                </p>
              </div>
            )}
          </div>

          {/* IT Configuration Specs */}
          {(selectedAsset.processor || selectedAsset.ram || selectedAsset.storage || selectedAsset.os || selectedAsset.macAddress) && (
            <div className="card p-6 space-y-3 text-xs">
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <FiCpu className="text-indigo-600" /> Technical Configuration (IT Specs)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {selectedAsset.processor && (
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">Processor</span>
                    <span className="font-bold text-slate-800">{selectedAsset.processor}</span>
                  </div>
                )}
                {selectedAsset.ram && (
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">RAM Memory</span>
                    <span className="font-bold text-slate-800">{selectedAsset.ram}</span>
                  </div>
                )}
                {selectedAsset.storage && (
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">Storage</span>
                    <span className="font-bold text-slate-800">{selectedAsset.storage}</span>
                  </div>
                )}
                {selectedAsset.os && (
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">Operating System</span>
                    <span className="font-bold text-slate-800">{selectedAsset.os}</span>
                  </div>
                )}
                {selectedAsset.hostname && (
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">Hostname</span>
                    <span className="font-mono font-bold text-slate-800">{selectedAsset.hostname}</span>
                  </div>
                )}
                {selectedAsset.macAddress && (
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">MAC Address</span>
                    <span className="font-mono font-bold text-slate-800">{selectedAsset.macAddress}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Maintenance Logs */}
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-slate-800 text-sm">Maintenance & Service Logs</h3>
                <p className="text-xs text-slate-400">{selectedAsset.maintenance?.length || 0} service events recorded</p>
              </div>
              {canEdit && (
                <button onClick={() => setShowMaintenance(true)} className="btn-secondary !py-1.5 !px-3 text-xs">
                  <FiTool /> Log Service
                </button>
              )}
            </div>

            {selectedAsset.maintenance?.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-semibold uppercase">
                    <tr>
                      <th className="px-6 py-3">Date</th>
                      <th className="px-6 py-3">Description</th>
                      <th className="px-6 py-3">Performed By</th>
                      <th className="px-6 py-3 text-right">Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedAsset.maintenance.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50/70">
                        <td className="px-6 py-3 text-slate-500">{formatDate(m.performedAt)}</td>
                        <td className="px-6 py-3 font-medium text-slate-800">{m.description}</td>
                        <td className="px-6 py-3 text-slate-500">{m.performedBy || 'Technician'}</td>
                        <td className="px-6 py-3 text-right font-bold text-slate-900">
                          ₹{Number(m.cost || 0).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="p-6 text-center text-xs text-slate-400">No maintenance events recorded for this asset.</p>
            )}
          </div>
        </div>
      </div>

      {/* QR Modal */}
      {qrModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4 border border-slate-200 text-center text-xs">
            <div className="border-b border-slate-100 pb-2 flex justify-between items-center">
              <h3 className="font-bold text-slate-900 text-sm">Asset Scannable QR Tag</h3>
              <button onClick={() => setQrModalOpen(false)} className="text-slate-400 text-xl font-bold">
                &times;
              </button>
            </div>

            <div className="p-4 border-2 border-dashed border-slate-300 rounded-2xl bg-slate-50 space-y-3">
              <div className="bg-slate-900 text-white p-2 rounded-xl">
                <p className="font-black tracking-widest text-[11px] uppercase">{selectedAsset.company || 'KN PRIME LIMITED'}</p>
                <p className="text-[9px] text-slate-300">ENTERPRISE PROPERTY</p>
              </div>

              <div className="flex justify-center my-2">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(
                    `${window.location.origin}/asset-view/${selectedAsset.assetCode}`
                  )}`}
                  alt="Asset QR"
                  className="w-36 h-36 border border-slate-200 p-1.5 bg-white rounded-xl shadow-sm"
                />
              </div>

              <div className="font-mono space-y-0.5">
                <p className="font-black text-sm text-slate-900">{selectedAsset.assetCode}</p>
                <p className="text-[10px] text-slate-600 font-bold">{selectedAsset.tagNumber}</p>
              </div>
            </div>

            <div className="flex justify-between items-center pt-2">
              <a
                href={`/asset-view/${selectedAsset.assetCode}`}
                target="_blank"
                rel="noreferrer"
                className="text-indigo-600 font-semibold text-xs hover:underline"
              >
                Open Audit View $\to$
              </a>
              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-semibold flex items-center gap-1.5"
              >
                <FiPrinter /> Print Physical Tag
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Maintenance Modal */}
      <Modal
        isOpen={showMaintenance}
        onClose={() => setShowMaintenance(false)}
        title="Add Maintenance Record"
      >
        <form onSubmit={handleMaintenance} className="space-y-4">
          <div>
            <label className="label">Description *</label>
            <textarea
              value={maintenanceData.description}
              onChange={(e) => setMaintenanceData({ ...maintenanceData, description: e.target.value })}
              className="input"
              rows={3}
              placeholder="Describe work performed..."
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Cost</label>
              <input
                type="number"
                value={maintenanceData.cost}
                onChange={(e) => setMaintenanceData({ ...maintenanceData, cost: e.target.value })}
                className="input"
                placeholder="0.00"
              />
            </div>
            <div>
              <label className="label">Date</label>
              <input
                type="date"
                value={maintenanceData.performedAt}
                onChange={(e) => setMaintenanceData({ ...maintenanceData, performedAt: e.target.value })}
                className="input"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <button type="button" onClick={() => setShowMaintenance(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save Record
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={showDelete}
        onClose={() => setShowDelete(false)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete asset?"
        message={`Are you sure you want to permanently delete "${selectedAsset.name}"?`}
      />
    </div>
  );
}
