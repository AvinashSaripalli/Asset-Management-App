import { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { Button, Checkbox, Col, Flex, Modal, Row, Segmented, Tag, Typography } from 'antd';
import { Printer, Download } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

function Ellipsis({ children, style }) {
  return (
    <div style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', ...style }}>
      {children}
    </div>
  );
}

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
    <Modal
      open={open}
      onCancel={onClose}
      width={640}
      title={
        <Flex justify="space-between" align="center">
          <span>QR Label Studio</span>
          <Tag bordered>{`${assets.length} ${assets.length === 1 ? 'Asset' : 'Assets'}`}</Tag>
        </Flex>
      }
      footer={
        <Flex justify="space-between" align="center" gap={8} wrap="wrap" style={{ paddingTop: 4 }}>
          {!isBatch ? (
            <Button icon={<Download size={15} />} onClick={handleDownloadPng}>Save QR PNG</Button>
          ) : (
            <span />
          )}
          <Flex gap={8}>
            <Button onClick={onClose}>Cancel</Button>
            <Button type="primary" icon={<Printer size={15} />} onClick={handlePrint}>
              Print {assets.length} Label{assets.length > 1 ? 's' : ''}
            </Button>
          </Flex>
        </Flex>
      }
    >
      <Flex vertical gap={20} style={{ marginTop: 8 }}>
        <div>
          <Typography.Text type="secondary" strong style={{ display: 'block', fontSize: 12, marginBottom: 8 }}>
            LABEL FORMAT
          </Typography.Text>
          <Segmented
            block
            value={profile}
            onChange={setProfile}
            options={[
              { value: 'thermal_50x25', label: 'Thermal (50×25mm)' },
              { value: 'badge_70x35', label: 'Badge (70×35mm)' },
              { value: 'a4_24up', label: 'A4 Sheet (24-Up)' },
            ]}
          />
        </div>

        <div
          style={{
            padding: 16,
            background: '#F8FAFC',
            borderRadius: 8,
            border: '1px solid #E2E8F0',
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          {profile === 'a4_24up' && isBatch ? (
            <Row gutter={[12, 12]} style={{ width: '100%' }}>
              {assets.slice(0, 4).map((a) => (
                <Col xs={24} sm={12} key={a.id}>
                  <Flex
                    align="center"
                    gap={8}
                    style={{ background: '#FFFFFF', border: '1px dashed #94A3B8', borderRadius: 6, padding: 8 }}
                  >
                    {qrMap[a.assetCode] && <img src={qrMap[a.assetCode]} alt="QR" style={{ width: 52, height: 52, flexShrink: 0 }} />}
                    <div style={{ minWidth: 0 }}>
                      <Typography.Text style={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: 800, fontSize: 12, display: 'block' }}>
                        {a.assetCode}
                      </Typography.Text>
                      <Ellipsis style={{ fontSize: 12, fontWeight: 600 }}>{a.name}</Ellipsis>
                      {showSerial && a.serialNumber && (
                        <Ellipsis style={{ fontSize: 10, color: '#64748B' }}>{a.serialNumber}</Ellipsis>
                      )}
                    </div>
                  </Flex>
                </Col>
              ))}
            </Row>
          ) : (
            <Flex
              align="center"
              gap={12}
              style={{
                background: '#FFFFFF',
                border: '2px solid #0F172A',
                borderRadius: 8,
                padding: 12,
                width: profile === 'badge_70x35' ? 320 : 260,
              }}
            >
              {qrMap[primary.assetCode] && (
                <img src={qrMap[primary.assetCode]} alt="QR" style={{ width: 76, height: 76, flexShrink: 0 }} />
              )}
              <div style={{ minWidth: 0 }}>
                {showSecurityText && (
                  <Typography.Text style={{ fontSize: 9, fontWeight: 800, color: '#64748B', display: 'block' }}>
                    {orgName}
                  </Typography.Text>
                )}
                <Typography.Text style={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: 800, fontSize: 15, display: 'block' }}>
                  {primary.assetCode}
                </Typography.Text>
                <Ellipsis style={{ fontSize: 12, fontWeight: 600 }}>{primary.name}</Ellipsis>
                {showSerial && primary.serialNumber && (
                  <Ellipsis style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#64748B' }}>
                    S/N: {primary.serialNumber}
                  </Ellipsis>
                )}
              </div>
            </Flex>
          )}
        </div>

        <Flex gap={16} wrap="wrap">
          <Checkbox checked={showSerial} onChange={(e) => setShowSerial(e.target.checked)}>
            <Typography.Text>Include Serial No.</Typography.Text>
          </Checkbox>
          <Checkbox checked={showSecurityText} onChange={(e) => setShowSecurityText(e.target.checked)}>
            <Typography.Text>Property Text</Typography.Text>
          </Checkbox>
        </Flex>
      </Flex>
    </Modal>
  );
}
