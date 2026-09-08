import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { fetchAssets, deleteAsset } from '../features/assets/assetSlice';
import { fetchCategories } from '../features/categories/categorySlice';
import { fetchLocations } from '../features/locations/locationSlice';
import PageHeader from '../components/common/PageHeader';
import Spinner from '../components/common/Spinner';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { SkeletonTable } from '../components/common/Skeleton';
import {
  FiBox,
  FiPlus,
  FiEdit,
  FiTrash2,
  FiEye,
  FiDownload,
  FiSearch,
  FiChevronLeft,
  FiChevronRight,
  FiTool,
  FiRepeat,
  FiPrinter,
  FiMaximize2,
  FiTag,
  FiCopy,
  FiCheck,
  FiSidebar,
} from 'react-icons/fi';
import AssetQuickDrawer from '../components/assets/AssetQuickDrawer';
import { formatCurrency, formatDate, downloadCSV } from '../utils/helpers';
import { STATUS_COLORS } from '../utils/constants';
import { assetStatusOptions } from '../utils/options';
import { useDebounce } from '../hooks/useDebounce';
import toast from 'react-hot-toast';

const SAVED_FILTERS = [
  { id: 'all', label: 'All Assets' },
  { id: 'available', label: 'Available Assets' },
  { id: 'assigned', label: 'Assigned Assets' },
  { id: 'reserved', label: 'Reserved Assets' },
  { id: 'under_repair', label: 'Under Repair' },
  { id: 'lost', label: 'Lost Assets' },
  { id: 'disposed', label: 'Disposed Assets' },
  { id: 'recently_purchased', label: 'Recently Purchased' },
  { id: 'expiring_warranty', label: 'Expiring Warranty' },
  { id: 'my_assets', label: 'My Assets' },
];

export default function AssetList() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { assets, pagination, loading } = useSelector((state) => state.assets);
  const { categories } = useSelector((state) => state.categories);
  const { locations } = useSelector((state) => state.locations);
  const { user } = useSelector((state) => state.auth);

  const [savedFilter, setSavedFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [applied, setApplied] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [qrModalAsset, setQrModalAsset] = useState(null);
  const [quickDrawerAsset, setQuickDrawerAsset] = useState(null);
  const [copiedCode, setCopiedCode] = useState(null);

  const copyCode = (code, e) => {
    e.stopPropagation();
    e.preventDefault();
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    toast.success(`Copied ${code} to clipboard`);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const debouncedSearch = useDebounce(search, 300);
  const canEdit = ['ADMIN', 'MANAGER', 'IT'].includes(user?.role);
  const canDelete = user?.role === 'ADMIN';

  useEffect(() => {
    setApplied({
      search: debouncedSearch,
      categoryId,
      locationId,
      status,
      view: savedFilter !== 'all' ? savedFilter : undefined,
      page,
      limit: 10,
    });
  }, [debouncedSearch, categoryId, locationId, status, savedFilter, page]);

  useEffect(() => {
    dispatch(fetchAssets(applied));
  }, [dispatch, applied]);

  useEffect(() => {
    dispatch(fetchCategories());
    dispatch(fetchLocations());
  }, [dispatch]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const result = await dispatch(deleteAsset(deleteTarget.id));
    setDeleting(false);
    setDeleteTarget(null);
    if (deleteAsset.fulfilled.match(result)) {
      toast.success('Asset deleted');
    } else {
      toast.error(result.payload || 'Failed to delete');
    }
  };

  const handleExport = async () => {
    try {
      const response = await dispatch(fetchAssets({ limit: 1000 }));
      const data = response.payload?.assets || response.payload?.data || [];
      const headers = [
        'Asset Code',
        'Tag Number',
        'Name',
        'Company',
        'Category',
        'Brand',
        'Model',
        'Serial Number',
        'Status',
        'Condition',
        'Purchase Cost',
        'Assigned To',
      ];
      const rows = data.map((a) => [
        a.assetCode || '',
        a.tagNumber || '',
        a.name,
        a.company || 'KNPL',
        a.category?.name || '',
        a.brand || '',
        a.model || '',
        a.serialNumber || '',
        a.status,
        a.condition,
        a.purchasePrice,
        a.assignedTo || '',
      ]);
      downloadCSV(headers, rows, `kn-assets-${new Date().toISOString().split('T')[0]}`);
      toast.success('Asset Register Exported');
    } catch (error) {
      toast.error('Failed to export assets');
    }
  };

  const resetFilters = () => {
    setSavedFilter('all');
    setSearch('');
    setCategoryId('');
    setLocationId('');
    setStatus('');
    setPage(1);
  };

  const activeFilters = [search, categoryId, locationId, status, savedFilter !== 'all' ? savedFilter : '']
    .filter(Boolean).length;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Master Asset Register"
        subtitle={`${pagination.total} fixed assets tracked across corporate entities`}
        actions={
          <>
            <button onClick={handleExport} className="btn-secondary">
              <FiDownload className="text-base" /> Export Register
            </button>
            {canEdit && (
              <Link to="/assets/new" className="btn-primary">
                <FiPlus className="text-base" /> Register New Asset
              </Link>
            )}
          </>
        }
      />

      {/* 10 Saved Filter Shortcuts */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
        {SAVED_FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => {
              setSavedFilter(f.id);
              setStatus('');
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-xl font-medium whitespace-nowrap transition-all ${
              savedFilter === f.id
                ? 'bg-slate-900 text-white shadow-sm font-semibold'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Code, Tag, Serial, Name..."
              className="input pl-10"
            />
          </div>
          <div>
            <select
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setPage(1);
              }}
              className="input"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <select
              value={locationId}
              onChange={(e) => {
                setLocationId(e.target.value);
                setPage(1);
              }}
              className="input"
            >
              <option value="">All Locations</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setSavedFilter('all');
                setPage(1);
              }}
              className="input"
            >
              <option value="">All Statuses</option>
              {assetStatusOptions.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        {activeFilters > 0 && (
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-xs">
            <span className="text-slate-500">{activeFilters} filter{activeFilters > 1 ? 's' : ''} applied</span>
            <button onClick={resetFilters} className="font-semibold text-indigo-600 hover:underline">
              Clear all filters
            </button>
          </div>
        )}
      </div>

      {/* Asset Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <SkeletonTable rows={6} columns={6} />
        ) : assets.length === 0 ? (
          <EmptyState
            icon={FiBox}
            title="No assets found"
            message="Try adjusting your search criteria or register a new asset."
            action={
              canEdit && (
                <Link to="/assets/new" className="btn-primary">
                  <FiPlus className="text-base" /> Register New Asset
                </Link>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                  <th className="px-5 py-3.5">Asset & Code</th>
                  <th className="px-5 py-3.5">Category & Entity</th>
                  <th className="px-5 py-3.5">Assignee / Location</th>
                  <th className="px-5 py-3.5">Cost / Value</th>
                  <th className="px-5 py-3.5">Status & Condition</th>
                  <th className="px-5 py-3.5 text-right">Lifecycle Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assets.map((asset) => (
                  <tr key={asset.id} className="hover:bg-slate-50/70 transition-colors group">
                    <td className="px-5 py-3.5">
                      <Link to={`/assets/${asset.id}`} className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center flex-shrink-0 text-slate-500 group-hover:text-indigo-600 font-bold">
                          <FiBox />
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                            {asset.name}
                          </p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-[11px] text-slate-600 font-mono font-semibold">
                              {asset.assetCode}
                            </span>
                            <button
                              onClick={(e) => copyCode(asset.assetCode, e)}
                              className="text-slate-400 hover:text-indigo-600 p-0.5 rounded transition-colors"
                              title="Copy Asset Code"
                            >
                              {copiedCode === asset.assetCode ? (
                                <FiCheck className="text-emerald-600 text-xs" />
                              ) : (
                                <FiCopy className="text-[10px]" />
                              )}
                            </button>
                            <span className="text-[11px] text-slate-400 font-mono">
                              • {asset.brand} {asset.model}
                            </span>
                          </div>
                        </div>
                      </Link>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="font-semibold text-slate-800">{asset.category?.name || 'General'}</span>
                      <p className="text-[10px] text-slate-400 font-mono uppercase">{asset.company || 'KNPL'}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-800">{asset.assignedTo || 'In Storage Pool'}</p>
                      <p className="text-[11px] text-slate-400">{asset.location?.name || asset.department || '—'}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-slate-900">
                        {asset.currency || 'INR'} {Number(asset.purchasePrice || 0).toLocaleString()}
                      </p>
                      <p className="text-[10px] text-slate-400">Current: ₹{Number(asset.currentValue || 0).toLocaleString()}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={`badge ${STATUS_COLORS[asset.status] || 'bg-slate-100 text-slate-600'}`}>
                        <span className="w-1.5 h-1.5 rounded-full bg-current opacity-60 mr-1" />
                        {asset.status.replace(/_/g, ' ')}
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">Condition: {asset.condition}</span>
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-1 whitespace-nowrap">
                      {/* Quick Preview Drawer Button */}
                      <button
                        onClick={() => setQuickDrawerAsset(asset)}
                        className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                        title="Open Quick Preview Drawer"
                      >
                        <FiSidebar />
                      </button>

                      {/* QR Tag Modal Button */}
                      <button
                        onClick={() => setQrModalAsset(asset)}
                        className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                        title="View & Print Scannable QR Tag"
                      >
                        <FiMaximize2 />
                      </button>

                      <Link
                        to={`/assets/${asset.id}`}
                        className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                        title="View Asset Details"
                      >
                        <FiEye />
                      </Link>

                      {canEdit && (
                        <Link
                          to={`/assets/${asset.id}/edit`}
                          className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                          title="Edit Master Data"
                        >
                          <FiEdit />
                        </Link>
                      )}

                      {canDelete && (
                        <button
                          onClick={() => setDeleteTarget(asset)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Delete"
                        >
                          <FiTrash2 />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4 text-xs">
          <p className="text-slate-500">
            Showing page <span className="font-semibold text-slate-700">{pagination.page}</span> of{' '}
            <span className="font-semibold text-slate-700">{pagination.totalPages}</span> ·{' '}
            {pagination.total} assets total
          </p>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              className="btn-secondary !px-2.5 !py-1.5 disabled:opacity-40"
              aria-label="Previous page"
            >
              <FiChevronLeft />
            </button>
            <span className="px-3 py-1.5 font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl">
              {pagination.page} / {pagination.totalPages}
            </span>
            <button
              onClick={() => setPage(Math.min(pagination.totalPages, page + 1))}
              disabled={page === pagination.totalPages}
              className="btn-secondary !px-2.5 !py-1.5 disabled:opacity-40"
              aria-label="Next page"
            >
              <FiChevronRight />
            </button>
          </div>
        </div>
      )}

      {/* QR Code Inspection Modal */}
      {qrModalAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4 border border-slate-200 text-center text-xs">
            <div className="border-b border-slate-100 pb-2 flex justify-between items-center">
              <h3 className="font-bold text-slate-900 text-sm">Physical Asset Tag (QR)</h3>
              <button onClick={() => setQrModalAsset(null)} className="text-slate-400 text-xl font-bold">
                &times;
              </button>
            </div>

            {/* Printable Tag Preview */}
            <div className="p-4 border-2 border-dashed border-slate-300 rounded-2xl bg-slate-50 space-y-3">
              <div className="bg-slate-900 text-white p-2 rounded-xl">
                <p className="font-black tracking-widest text-[11px] uppercase">{qrModalAsset.company || 'KN PRIME LIMITED'}</p>
                <p className="text-[9px] text-slate-300">ENTERPRISE FIXED ASSET PROPERTY</p>
              </div>

              <div className="flex justify-center my-2">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(
                    `${window.location.origin}/asset-view/${qrModalAsset.assetCode}`
                  )}`}
                  alt="Asset QR"
                  className="w-36 h-36 border border-slate-200 p-1.5 bg-white rounded-xl shadow-sm"
                />
              </div>

              <div className="font-mono space-y-0.5">
                <p className="font-black text-sm text-slate-900">{qrModalAsset.assetCode}</p>
                <p className="text-[10px] text-slate-600 font-bold">{qrModalAsset.tagNumber}</p>
                <p className="text-[10px] text-slate-500 truncate">{qrModalAsset.name}</p>
              </div>
            </div>

            <div className="flex justify-between items-center pt-2">
              <a
                href={`/asset-view/${qrModalAsset.assetCode}`}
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

      {/* Quick Preview Slide-Over Drawer */}
      <AssetQuickDrawer
        asset={quickDrawerAsset}
        isOpen={Boolean(quickDrawerAsset)}
        onClose={() => setQuickDrawerAsset(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete asset?"
        message={`This will permanently delete "${deleteTarget?.name}" and all its records.`}
      />
    </div>
  );
}
