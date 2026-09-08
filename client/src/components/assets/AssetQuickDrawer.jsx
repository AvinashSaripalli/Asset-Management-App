import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiX,
  FiBox,
  FiExternalLink,
  FiTool,
  FiRepeat,
  FiPrinter,
  FiCopy,
  FiCheck,
  FiShield,
  FiClock,
  FiDollarSign,
  FiMapPin,
  FiUser,
  FiCpu,
  FiHardDrive,
  FiCalendar,
  FiTag,
} from 'react-icons/fi';
import { formatCurrency, formatDate } from '../../utils/helpers';
import { STATUS_COLORS } from '../../utils/constants';
import toast from 'react-hot-toast';

export default function AssetQuickDrawer({ asset, isOpen, onClose }) {
  const navigate = useNavigate();
  const [copiedKey, setCopiedKey] = useState(null);

  if (!isOpen || !asset) return null;

  const copyToClipboard = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast.success(`Copied ${key} to clipboard`);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Calculate warranty metrics
  let warrantyDaysLeft = null;
  let warrantyProgress = 0;
  if (asset.warrantyStart && asset.warrantyEnd) {
    const start = new Date(asset.warrantyStart).getTime();
    const end = new Date(asset.warrantyEnd).getTime();
    const now = Date.now();
    const totalDuration = end - start;
    const elapsed = now - start;

    if (totalDuration > 0) {
      warrantyProgress = Math.min(100, Math.max(0, Math.round((elapsed / totalDuration) * 100)));
      warrantyDaysLeft = Math.round((end - now) / (1000 * 60 * 60 * 24));
    }
  }

  const statusColor = STATUS_COLORS[asset.status] || '#94a3b8';

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm transition-opacity animate-fade-in"
        onClick={onClose}
      />

      {/* Drawer Panel */}
      <div className="relative w-full max-w-xl bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 z-10 flex flex-col overflow-hidden animate-slide-in-right">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200/80 dark:border-indigo-800/80 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-bold">
              <FiBox className="text-lg" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded border border-indigo-200 dark:border-indigo-800/60">
                  {asset.assetCode}
                </span>
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold text-white uppercase tracking-wider"
                  style={{ backgroundColor: statusColor }}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  {asset.status?.replace('_', ' ')}
                </span>
              </div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white mt-1 leading-tight truncate max-w-sm">
                {asset.name}
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            <FiX className="text-lg" />
          </button>
        </div>

        {/* Action Quick Bar */}
        <div className="px-6 py-2.5 bg-slate-100/70 dark:bg-slate-950/60 border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-2 overflow-x-auto">
          <button
            onClick={() => {
              onClose();
              navigate(`/assets/${asset.id}`);
            }}
            className="btn btn-secondary !py-1.5 !px-3 !text-xs whitespace-nowrap"
          >
            <FiExternalLink /> Full Details
          </button>
          <button
            onClick={() => {
              onClose();
              navigate(`/repairs?assetId=${asset.id}`);
            }}
            className="btn btn-secondary !py-1.5 !px-3 !text-xs whitespace-nowrap text-rose-600 dark:text-rose-400"
          >
            <FiTool /> Raise Repair
          </button>
          <button
            onClick={() => {
              onClose();
              navigate(`/transfers/company?assetId=${asset.id}`);
            }}
            className="btn btn-secondary !py-1.5 !px-3 !text-xs whitespace-nowrap text-indigo-600 dark:text-indigo-400"
          >
            <FiRepeat /> Transfer
          </button>
          <button
            onClick={() => {
              window.open(`/asset-view/${asset.assetCode}`, '_blank');
            }}
            className="btn btn-secondary !py-1.5 !px-3 !text-xs whitespace-nowrap"
          >
            <FiPrinter /> QR Tag
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-thin scrollbar-thumb-slate-200">
          {/* Quick Identifiers Strip */}
          <div className="grid grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-xl border border-slate-200/70 dark:border-slate-700/60 text-xs">
            <div>
              <p className="text-[10px] text-slate-400 uppercase font-semibold">Tag Number</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                  {asset.tagNumber || 'N/A'}
                </span>
                {asset.tagNumber && (
                  <button
                    onClick={() => copyToClipboard(asset.tagNumber, 'Tag')}
                    className="text-slate-400 hover:text-indigo-600 p-0.5"
                    title="Copy Tag"
                  >
                    {copiedKey === 'Tag' ? <FiCheck className="text-emerald-600" /> : <FiCopy className="text-[11px]" />}
                  </button>
                )}
              </div>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 uppercase font-semibold">Serial Number</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="font-mono font-medium text-slate-800 dark:text-slate-200 truncate">
                  {asset.serialNumber || 'N/A'}
                </span>
                {asset.serialNumber && (
                  <button
                    onClick={() => copyToClipboard(asset.serialNumber, 'Serial')}
                    className="text-slate-400 hover:text-indigo-600 p-0.5"
                    title="Copy Serial"
                  >
                    {copiedKey === 'Serial' ? <FiCheck className="text-emerald-600" /> : <FiCopy className="text-[11px]" />}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Current Custodian */}
          <div className="border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 bg-white dark:bg-slate-900 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <FiUser className="text-indigo-600" />
                <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Current Custodian
                </span>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {asset.company || 'KNPL'}
              </span>
            </div>

            {asset.assignedTo ? (
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm shadow-sm">
                  {asset.assignedTo.charAt(0)}
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{asset.assignedTo}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {asset.department || 'General'} • {asset.location?.name || asset.branch || 'Headquarters'}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">No custodian assigned (Asset in IT storage / inventory)</p>
            )}
          </div>

          {/* Hardware & System Specifications */}
          <div className="border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 bg-white dark:bg-slate-900 shadow-sm space-y-3">
            <div className="flex items-center gap-2 mb-1">
              <FiCpu className="text-indigo-600" />
              <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                System Specifications
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                <p className="text-[10px] text-slate-400 uppercase font-semibold">Make & Model</p>
                <p className="font-semibold text-slate-800 dark:text-slate-200">{asset.brand} {asset.model}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                <p className="text-[10px] text-slate-400 uppercase font-semibold">Category</p>
                <p className="font-semibold text-slate-800 dark:text-slate-200">{asset.category?.name || 'General'}</p>
              </div>
              {asset.processor && (
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                  <p className="text-[10px] text-slate-400 uppercase font-semibold">Processor</p>
                  <p className="font-semibold text-slate-800 dark:text-slate-200">{asset.processor}</p>
                </div>
              )}
              {asset.ram && (
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                  <p className="text-[10px] text-slate-400 uppercase font-semibold">RAM Memory</p>
                  <p className="font-semibold text-slate-800 dark:text-slate-200">{asset.ram}</p>
                </div>
              )}
              {asset.storage && (
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                  <p className="text-[10px] text-slate-400 uppercase font-semibold">Storage Capacity</p>
                  <p className="font-semibold text-slate-800 dark:text-slate-200">{asset.storage}</p>
                </div>
              )}
              {asset.os && (
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                  <p className="text-[10px] text-slate-400 uppercase font-semibold">Operating System</p>
                  <p className="font-semibold text-slate-800 dark:text-slate-200">{asset.os}</p>
                </div>
              )}
            </div>
          </div>

          {/* Warranty Progress Card */}
          <div className="border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 bg-white dark:bg-slate-900 shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FiShield className="text-indigo-600" />
                <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Warranty Status
                </span>
              </div>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                  warrantyDaysLeft > 0
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                    : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
                }`}
              >
                {warrantyDaysLeft > 0 ? `${warrantyDaysLeft} Days Left` : 'Expired'}
              </span>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  warrantyProgress > 85 ? 'bg-rose-500' : warrantyProgress > 60 ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${warrantyProgress}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
              <span>Start: {formatDate(asset.warrantyStart)}</span>
              <span>End: {formatDate(asset.warrantyEnd)}</span>
            </div>
          </div>

          {/* Financials & Commercials */}
          <div className="border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 bg-white dark:bg-slate-900 shadow-sm space-y-3">
            <div className="flex items-center gap-2 mb-1">
              <FiDollarSign className="text-indigo-600" />
              <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Financials & Valuation
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                <p className="text-[10px] text-slate-400 uppercase font-semibold">Purchase Price</p>
                <p className="font-bold text-slate-900 dark:text-white text-sm">
                  {formatCurrency(asset.purchasePrice || 0, asset.currency)}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                <p className="text-[10px] text-slate-400 uppercase font-semibold">Book / Current Value</p>
                <p className="font-bold text-indigo-600 dark:text-indigo-400 text-sm">
                  {formatCurrency(asset.currentValue || asset.purchasePrice || 0, asset.currency)}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                <p className="text-[10px] text-slate-400 uppercase font-semibold">PO Number</p>
                <p className="font-semibold text-slate-700 dark:text-slate-300 font-mono">
                  {asset.poNumber || 'N/A'}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                <p className="text-[10px] text-slate-400 uppercase font-semibold">Vendor</p>
                <p className="font-semibold text-slate-700 dark:text-slate-300 truncate">
                  {asset.vendor || 'Enterprise Direct'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Drawer Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 flex items-center justify-between text-xs">
          <span className="text-slate-400">Created {formatDate(asset.createdAt)}</span>
          <button
            onClick={() => {
              onClose();
              navigate(`/assets/${asset.id}`);
            }}
            className="btn-primary !py-2 !px-4 !text-xs font-semibold"
          >
            Open Full Asset Record <FiExternalLink />
          </button>
        </div>
      </div>
    </div>
  );
}
