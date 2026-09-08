import { FiPrinter } from 'react-icons/fi';

export default function QRCodeModal({ asset, onClose }) {
  if (!asset) return null;

  const auditUrl = `/asset-view/${asset.assetCode}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4 border border-slate-200 text-center text-xs">
        <div className="border-b border-slate-100 pb-2 flex justify-between items-center">
          <h3 className="font-bold text-slate-900 text-sm">Asset Scannable QR Tag</h3>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 text-xl font-bold focus:outline-none"
            aria-label="Close"
          >
            &times;
          </button>
        </div>

        {/* Printable Tag Preview */}
        <div className="p-4 border-2 border-dashed border-slate-300 rounded-2xl bg-slate-50 space-y-3">
          <div className="bg-slate-900 text-white p-2 rounded-xl">
            <p className="font-black tracking-widest text-[11px] uppercase">{asset.company || 'KN PRIME LIMITED'}</p>
            <p className="text-[9px] text-slate-300">ENTERPRISE FIXED ASSET PROPERTY</p>
          </div>

          <div className="flex justify-center my-2">
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(
                `${window.location.origin}${auditUrl}`
              )}`}
              alt="Asset QR"
              className="w-36 h-36 border border-slate-200 p-1.5 bg-white rounded-xl shadow-sm"
            />
          </div>

          <div className="font-mono space-y-0.5">
            <p className="font-black text-sm text-slate-900">{asset.assetCode}</p>
            <p className="text-[10px] text-slate-600 font-bold">{asset.tagNumber}</p>
            {asset.name && <p className="text-[10px] text-slate-500 truncate">{asset.name}</p>}
          </div>
        </div>

        <div className="flex justify-between items-center pt-2">
          <a
            href={auditUrl}
            target="_blank"
            rel="noreferrer"
            className="text-indigo-600 font-semibold text-xs hover:underline"
          >
            Open Audit View →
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
  );
}