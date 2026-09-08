import prisma from '../config/db.js';

const esc = (v) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const statusColors = {
  AVAILABLE: '#059669',
  RESERVED: '#D97706',
  ASSIGNED: '#2563EB',
  UNDER_REPAIR: '#DC2626',
  RETURNED: '#0D9488',
  LOST: '#DC2626',
  DISPOSED: '#78716C',
};

export const publicAssetView = async (req, res) => {
  try {
    const code = String(req.params.code || '').trim();
    if (!code) {
      return res.status(404).send('Asset not found');
    }

    const asset = await prisma.asset.findUnique({
      where: { assetCode: code },
      include: {
        category: { select: { name: true } },
        assignments: {
          where: { isCurrent: true },
          orderBy: { assignedDate: 'desc' },
          take: 1,
        },
      },
    });

    if (!asset) {
      return res.status(404).send('Asset not found');
    }

    const color = statusColors[asset.status] || '#666';
    const location = [asset.branch, asset.department, asset.storageLocation]
      .filter(Boolean)
      .join(', ');
    const current = asset.assignments[0];

    const row = (label, value) =>
      `<div class="row"><div class="lb">${esc(label)}</div><div class="val">${esc(value)}</div></div>`;

    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(asset.name)}</title>
<style>
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
body{background:#f2f4f8;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,Roboto,sans-serif;color:#1f2d3d;font-size:14px;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:20px}
.card{background:#fff;border-radius:18px;border:1px solid #eef1f5;box-shadow:0 6px 24px rgba(0,0,0,.06);max-width:420px;width:100%;overflow:hidden}
.top{background:linear-gradient(135deg,#1d4ed8,#4f7dda);color:#fff;padding:28px 24px;text-align:center}
.top h1{font-size:18px;font-weight:650;letter-spacing:-.01em}
.top .code{font-size:12px;opacity:.85;margin-top:4px;font-family:"SF Mono",Monaco,Consolas,monospace}
.top img{display:block;margin:0 auto 12px;border-radius:8px}
.body{padding:20px}
.row{display:flex;padding:9px 0;border-bottom:1px solid #f0f3f7;font-size:13px;gap:12px}
.row:last-child{border-bottom:none}
.row .lb{width:104px;color:#8a97a8;flex-shrink:0;font-size:12px}
.row .val{color:#1f2d3d;font-weight:500;word-break:break-word}
.pill{display:inline-flex;align-items:center;padding:3px 12px;border-radius:20px;color:#fff;font-size:12px;font-weight:600}
.section{border-top:2px solid #eef1f5;margin-top:10px;padding:14px 0 0}
.section h3{font-size:13px;font-weight:600;color:#1f2d3d;margin-bottom:4px}
.foot{text-align:center;padding:14px;color:#b0b8c4;font-size:11px;border-top:1px solid #f0f3f7}
</style>
</head>
<body>
  <div class="card">
    <div class="top">
      <h1>${esc(asset.name)}</h1>
      <div class="code">${esc(asset.assetCode)}</div>
    </div>
    <div class="body">
      ${row('Status', '')}<div class="row" style="border:none"><div class="lb">Status</div><div class="val"><span class="pill" style="background:${color}">${esc(asset.status.replace(/_/g, ' ').toLowerCase())}</span></div></div>
      ${row('Tag', asset.tagNumber || '--')}
      ${row('Category', asset.category?.name || '--')}
      ${row('Brand', asset.brand || '--')}
      ${row('Model', asset.model || '--')}
      ${row('Serial No', asset.serialNumber || '--')}
      ${row('Condition', (asset.condition || '--').toLowerCase())}
      ${row('Location', location || '--')}
      ${row('Purchase Date', asset.purchaseDate ? new Date(asset.purchaseDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '--')}
      ${row('Warranty Till', asset.warrantyEnd ? new Date(asset.warrantyEnd).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '--')}
      ${
        current
          ? `<div class="section">
              <h3>Current Assignment</h3>
              ${row('Assigned To', current.assigneeName || '--')}
              ${row('Date', current.assignedDate ? new Date(current.assignedDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '--')}
              ${row('Department', current.department || '--')}
            </div>`
          : ''
      }
    </div>
    <div class="foot">AssetFlow · Verify asset tag before use</div>
  </div>
</body>
</html>`;

    res.send(html);
  } catch (error) {
    res.status(500).send('Something went wrong');
  }
};