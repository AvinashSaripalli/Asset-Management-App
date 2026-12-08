import { useState } from 'react';
import { FiPrinter, FiCopy, FiCheck, FiExternalLink } from 'react-icons/fi';
import toast from 'react-hot-toast';

export default function QRCodeModal({ asset, onClose }) {
  const [copied, setCopied] = useState(false);
  if (!asset) return null;

  const auditUrl = `/asset-view/${asset.assetCode}`;
  const fullUrl = `${window.location.origin}${auditUrl}`;
  const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(fullUrl)}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(fullUrl);
    setCopied(true);
    toast.success('Public asset audit link copied!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrintTag = () => {
    const printWindow = window.open('', '_blank', 'width=420,height=520');
    if (!printWindow) {
      window.print();
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Asset Tag - ${asset.assetCode}</title>
        <style>
          @page { size: 70mm 50mm; margin: 0; }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            margin: 0;
            padding: 8px;
            display: flex;
            align-items: center;
            justify-content: center;
            height: 100vh;
            background: #fff;
            box-sizing: border-box;
          }
          .tag {
            width: 100%;
            max-width: 260px;
            border: 2px solid #000;
            border-radius: 8px;
            padding: 8px;
            text-align: center;
          }
          .header {
            background: #000;
            color: #fff;
            padding: 4px;
            border-radius: 4px;
            font-size: 10px;
            font-weight: 900;
            letter-spacing: 1px;
            text-transform: uppercase;
          }
          .sub { font-size: 8px; opacity: 0.8; margin-top: 1px; }
          .qr { margin: 8px auto; width: 110px; height: 110px; display: block; }
          .code { font-size: 13px; font-weight: 900; font-family: monospace; }
          .tag-no { font-size: 10px; font-weight: 700; color: #333; font-family: monospace; }
          .name { font-size: 9px; color: #555; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        </style>
      </head>
      <body>
        <div class="tag">
          <div class="header">
            ${asset.company || 'KN PRIME LIMITED'}
            <div class="sub">PROPERTY OF ENTERPRISE</div>
          </div>
          <img class="qr" src="${qrImgUrl}" alt="QR" />
          <div class="code">${asset.assetCode}</div>
          <div class="tag-no">${asset.tagNumber || ''}</div>
          <div class="name">${asset.name || ''}</div>
        </div>
        <script>
          window.onload = function() {
            window.print();
            setTimeout(function() { window.close(); }, 500);
          };
        </script>
      </body>
      </html>
    `);
    printWindow.document.close();
  };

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
              src={qrImgUrl}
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

        <div className="flex items-center justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={handleCopy}
            className="px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl font-medium flex items-center gap-1.5 transition-colors"
          >
            {copied ? <FiCheck className="text-emerald-600" /> : <FiCopy />}
            {copied ? 'Copied' : 'Copy Link'}
          </button>

          <a
            href={auditUrl}
            target="_blank"
            rel="noreferrer"
            className="p-2 border border-slate-200 hover:bg-slate-50 text-indigo-600 rounded-xl font-semibold flex items-center gap-1 transition-colors"
            title="Open in new tab"
          >
            <FiExternalLink />
          </a>

          <button
            onClick={handlePrintTag}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <FiPrinter /> Print Sticker Tag
          </button>
        </div>
      </div>
    </div>
  );
}