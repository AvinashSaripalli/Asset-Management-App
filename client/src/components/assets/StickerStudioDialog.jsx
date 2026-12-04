import { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Box,
  Typography,
  Button,
  ToggleButtonGroup,
  ToggleButton,
  FormControlLabel,
  Checkbox,
  Chip,
  Stack,
} from '@mui/material';
import { Printer, Download } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function StickerStudioDialog({ open, assets = [], onClose }) {
  const { activeOrg } = useAuth();
  const orgName = (activeOrg?.name || 'ASSET PROPERTY').toUpperCase();
  const isBatch = assets.length > 1;
  const [profile, setProfile] = useState(isBatch ? 'a4_24up' : 'thermal_50x25');
  const [showSerial, setShowSerial] = useState(true);
  const [showSecurityText, setShowSecurityText] = useState(true);
  const [qrMap, setQrMap] = useState({});

  useEffect(() => {
    setProfile(assets.length > 1 ? 'a4_24up' : 'thermal_50x25');
  }, [assets.length]);

  useEffect(() => {
    if (!open || assets.length === 0) return;
    let active = true;
    Promise.all(
      assets.map(async (a) => {
        const url = `${window.location.origin}/assets?inspect=${a.id}`;
        const dataUrl = await QRCode.toDataURL(url, { width: 260, margin: 1, errorCorrectionLevel: 'H' });
        return [a.assetCode, dataUrl];
      })
    ).then((entries) => {
      if (active) setQrMap(Object.fromEntries(entries));
    });
    return () => {
      active = false;
    };
  }, [open, assets]);

  const primary = assets[0];
  if (!open || !primary) return null;

  const handleDownloadPng = () => {
    const src = qrMap[primary.assetCode];
    if (!src) return;
    const link = document.createElement('a');
    link.href = src;
    link.download = `QR_${primary.assetCode}.png`;
    link.click();
  };

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=850,height=750');
    if (!win) return;

    const styles =
      profile === 'a4_24up'
        ? `@page{size:A4;margin:8mm 6mm}
           .grid{display:grid;grid-template-columns:repeat(3,64mm);grid-auto-rows:33.8mm;gap:2mm 3mm;justify-content:center}
           .tag{border:0.8px dashed #94A3B8;border-radius:2mm;padding:2mm;display:flex;align-items:center;gap:2.5mm}
           .qr{width:23mm;height:23mm;flex-shrink:0}.code{font:900 10pt monospace}.meta{font-size:6.5pt;color:#334155}`
        : profile === 'badge_70x35'
          ? `@page{size:70mm 35mm;margin:0}
             .tag{width:70mm;height:35mm;padding:2.5mm;box-sizing:border-box;border:1.5px solid #0F172A;display:flex;flex-direction:column;justify-content:space-between;page-break-after:always}
             .hdr{background:#0F172A;color:#fff;font:800 6.5pt sans-serif;padding:1mm 2mm;border-radius:1mm;display:flex;justify-content:space-between}
             .body{display:flex;align-items:center;gap:3mm}.qr{width:21mm;height:21mm}.code{font:900 11pt monospace}.meta{font-size:6.5pt;color:#334155}`
          : `@page{size:50mm 25mm;margin:0}
             .tag{width:50mm;height:25mm;padding:2mm;box-sizing:border-box;display:flex;align-items:center;gap:2.5mm;page-break-after:always}
             .qr{width:19mm;height:19mm}.code{font:900 10.5pt monospace}.meta{font-size:6pt;color:#334155}`;

    const itemsMarkup =
      profile === 'badge_70x35'
        ? assets
            .map(
              (a) => `
          <div class="tag">
            <div class="hdr"><span>${orgName}</span>${showSecurityText ? '<span>DO NOT REMOVE</span>' : ''}</div>
            <div class="body">
              <img class="qr" src="${qrMap[a.assetCode] || ''}" />
              <div>
                <div class="code">${a.assetCode}</div>
                <div class="meta"><strong>${a.name}</strong></div>
                ${showSerial && a.serialNumber ? `<div class="meta">S/N: ${a.serialNumber}</div>` : ''}
              </div>
            </div>
          </div>`
            )
            .join('')
        : `<div class="${profile === 'a4_24up' ? 'grid' : ''}">
            ${assets
              .map(
                (a) => `
              <div class="tag">
                <img class="qr" src="${qrMap[a.assetCode] || ''}" />
                <div style="min-width:0">
                  <div class="code">${a.assetCode}</div>
                  <div class="meta">${a.name}</div>
                  ${showSerial && a.serialNumber ? `<div class="meta">S/N: ${a.serialNumber}</div>` : ''}
                  ${showSecurityText ? `<div class="meta" style="font-weight:700;margin-top:1mm">${orgName}</div>` : ''}
                </div>
              </div>`
              )
              .join('')}
          </div>`;

    win.document.write(`
      <html><head><title>Print Asset Tags</title><style>*{box-sizing:border-box}body{margin:0;font-family:Inter,Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}${styles}</style></head>
      <body>${itemsMarkup}<script>window.onload=()=>{window.print();setTimeout(()=>window.close(),350)}</script></body></html>
    `);
    win.document.close();
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 700, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span>QR Label Studio</span>
        <Chip size="small" label={`${assets.length} ${assets.length === 1 ? 'Asset' : 'Assets'}`} variant="outlined" />
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2.5}>
          <Box>
            <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', display: 'block', mb: 1 }}>
              LABEL FORMAT
            </Typography>
            <ToggleButtonGroup
              value={profile}
              exclusive
              size="small"
              fullWidth
              onChange={(_e, val) => val && setProfile(val)}
            >
              <ToggleButton value="thermal_50x25">Thermal (50×25mm)</ToggleButton>
              <ToggleButton value="badge_70x35">Badge (70×35mm)</ToggleButton>
              <ToggleButton value="a4_24up">A4 Sheet (24-Up)</ToggleButton>
            </ToggleButtonGroup>
          </Box>

          <Box
            sx={{
              p: 2.5,
              bgcolor: '#F8FAFC',
              borderRadius: 2,
              border: '1px solid #E2E8F0',
              display: 'flex',
              justifyContent: 'center',
            }}
          >
            {profile === 'a4_24up' && isBatch ? (
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5, width: '100%' }}>
                {assets.slice(0, 4).map((a) => (
                  <Box
                    key={a.id}
                    sx={{
                      bgcolor: '#FFFFFF',
                      border: '1px dashed #94A3B8',
                      borderRadius: 1.5,
                      p: 1,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1,
                    }}
                  >
                    {qrMap[a.assetCode] && <Box component="img" src={qrMap[a.assetCode]} alt="QR" sx={{ width: 52, height: 52 }} />}
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: 800, fontSize: 12 }}>
                        {a.assetCode}
                      </Typography>
                      <Typography variant="caption" noWrap sx={{ display: 'block', fontWeight: 600 }}>
                        {a.name}
                      </Typography>
                      {showSerial && a.serialNumber && (
                        <Typography variant="caption" noWrap sx={{ fontSize: 10, color: 'text.secondary', display: 'block' }}>
                          {a.serialNumber}
                        </Typography>
                      )}
                    </Box>
                  </Box>
                ))}
              </Box>
            ) : (
              <Box
                sx={{
                  bgcolor: '#FFFFFF',
                  border: '2px solid #0F172A',
                  borderRadius: 2,
                  p: 1.5,
                  width: profile === 'badge_70x35' ? 320 : 260,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.5,
                }}
              >
                {qrMap[primary.assetCode] && (
                  <Box component="img" src={qrMap[primary.assetCode]} alt="QR" sx={{ width: 76, height: 76 }} />
                )}
                <Box sx={{ minWidth: 0 }}>
                  {showSecurityText && (
                    <Typography variant="caption" noWrap sx={{ fontSize: 9, fontWeight: 800, color: 'text.secondary', display: 'block' }}>
                      {orgName}
                    </Typography>
                  )}
                  <Typography sx={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: 800, fontSize: 15 }}>
                    {primary.assetCode}
                  </Typography>
                  <Typography variant="caption" noWrap sx={{ display: 'block', color: 'text.primary', fontWeight: 600 }}>
                    {primary.name}
                  </Typography>
                  {showSerial && primary.serialNumber && (
                    <Typography variant="caption" noWrap sx={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: 'text.secondary', display: 'block' }}>
                      S/N: {primary.serialNumber}
                    </Typography>
                  )}
                </Box>
              </Box>
            )}
          </Box>

          <Stack direction="row" spacing={2}>
            <FormControlLabel
              control={<Checkbox checked={showSerial} onChange={(e) => setShowSerial(e.target.checked)} size="small" />}
              label={<Typography variant="body2">Include Serial No.</Typography>}
            />
            <FormControlLabel
              control={<Checkbox checked={showSecurityText} onChange={(e) => setShowSecurityText(e.target.checked)} size="small" />}
              label={<Typography variant="body2">Property Text</Typography>}
            />
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2, justifyContent: 'space-between' }}>
        {!isBatch ? (
          <Button variant="outlined" startIcon={<Download size={15} />} onClick={handleDownloadPng}>
            Save QR PNG
          </Button>
        ) : (
          <Box />
        )}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outlined" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="contained" startIcon={<Printer size={15} />} onClick={handlePrint}>
            Print {assets.length} Label{assets.length > 1 ? 's' : ''}
          </Button>
        </Box>
      </DialogActions>
    </Dialog>
  );
}
