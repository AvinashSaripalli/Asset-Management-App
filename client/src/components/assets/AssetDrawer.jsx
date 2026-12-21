import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import QRCode from 'qrcode';
import { Alert, Button, Divider, Drawer, Flex, Grid, Input, Modal, Select, Skeleton, Tag, Typography } from 'antd';
import {
  Pencil,
  UserPlus,
  CornerDownLeft,
  Printer,
  Clock,
  Wrench,
  MapPin,
  Trash2,
  CheckCircle,
} from 'lucide-react';
import api from '../../services/api';
import StatusChip from '../ui/StatusChip';
import SignaturePad from '../common/SignaturePad';
import StickerStudioDialog from './StickerStudioDialog';
import AssetFormDialog from './AssetFormDialog';
import { useMoney } from '../../hooks/useMoney';

const CONDITIONS = ['NEW', 'GOOD', 'FAIR', 'DAMAGED'];

function Panel({ title, tone = 'default', children }) {
  const toneStyle =
    tone === 'danger'
      ? { background: '#FEF2F2', border: '1px solid #FECACA' }
      : { background: '#F8FAFC', border: '1px solid #E2E8F0' };
  return (
    <div style={{ padding: 16, borderRadius: 8, ...toneStyle }}>
      <Typography.Text strong style={{ display: 'block', marginBottom: 12 }}>{title}</Typography.Text>
      {children}
    </div>
  );
}

function printDeliveryReceipt(asset, custodyEvent) {
  const win = window.open('', '_blank', 'width=720,height=800');
  if (!win) return;
  win.document.write(`
    <html><head><title>Delivery Note ${custodyEvent.receiptNumber}</title>
    <style>body{font-family:Inter,Arial,sans-serif;padding:32px;color:#0F172A}
    .box{border:1px solid #CBD5E1;border-radius:8px;padding:16px;margin:16px 0}
    h1{margin:0;font-size:20px}.muted{color:#64748B;font-size:12px}
    table{width:100%;border-collapse:collapse;margin-top:12px}td{padding:8px;border-bottom:1px solid #E2E8F0;font-size:13px}
    .sig{margin-top:24px;border-top:1px dashed #CBD5E1;padding-top:16px;display:flex;justify-content:space-between;align-items:flex-end}
    </style></head><body>
    <h1>ASSET HANDOVER DELIVERY NOTE</h1>
    <div class="muted">Receipt: ${custodyEvent.receiptNumber} · Date: ${new Date(custodyEvent.createdAt).toLocaleString('en-IN')}</div>
    <div class="box">
      <table>
        <tr><td><strong>Asset Code</strong></td><td>${asset.assetCode}</td></tr>
        <tr><td><strong>Equipment</strong></td><td>${asset.name} (${[asset.brand, asset.model].filter(Boolean).join(' ')})</td></tr>
        <tr><td><strong>Serial Number</strong></td><td>${asset.serialNumber || '—'}</td></tr>
        <tr><td><strong>Issued To</strong></td><td>${asset.assignedTo?.name || 'Employee'} (${asset.assignedTo?.department || 'Staff'})</td></tr>
        <tr><td><strong>Handover Condition</strong></td><td>${custodyEvent.condition}</td></tr>
        <tr><td><strong>Remarks</strong></td><td>${custodyEvent.notes || '—'}</td></tr>
      </table>
      <div class="sig">
        <div><div class="muted">Issued By IT/Ops</div><strong>Authorized Signatory</strong></div>
        <div>${custodyEvent.signatureData ? `<img src="${custodyEvent.signatureData}" style="height:60px"/>` : '<div style="height:40px"></div>'}<div class="muted">Recipient Signature</div></div>
      </div>
    </div>
    </body></html>
  `);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 300);
}

export default function AssetDrawer({ assetId, onClose, onNotify }) {
  const queryClient = useQueryClient();
  const { format } = useMoney();
  const screens = Grid.useBreakpoint();
  const [mode, setMode] = useState('view');
  const [disposalConfirmOpen, setDisposalConfirmOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [qrUrl, setQrUrl] = useState('');
  const [stickerOpen, setStickerOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const [targetUserId, setTargetUserId] = useState('');
  const [condition, setCondition] = useState('GOOD');
  const [notes, setNotes] = useState('');
  const [signatureData, setSignatureData] = useState('');
  const [destLocationId, setDestLocationId] = useState('');
  const [repairForm, setRepairForm] = useState({ vendor: '', issueDescription: '', priority: 'MEDIUM', estimatedCost: 0 });
  const [activeRepair, setActiveRepair] = useState(null);
  const [completeForm, setCompleteForm] = useState({ actualCost: 0, condition: 'GOOD', outcome: 'COMPLETED', resolutionNotes: '' });
  const [disposeForm, setDisposeForm] = useState({ method: 'SCRAP', salvageValue: 0, notes: '' });

  const { data: asset, isLoading } = useQuery({
    queryKey: ['asset', assetId],
    queryFn: async () => (await api.get(`/assets/${assetId}`)).data.asset,
    enabled: Boolean(assetId),
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: async () => (await api.get('/users')).data.users,
    enabled: mode === 'issue',
  });

  const { data: locations = [] } = useQuery({
    queryKey: ['locations'],
    queryFn: async () => (await api.get('/locations')).data.locations,
    enabled: mode === 'transfer' || mode === 'return',
  });

  useEffect(() => {
    setMode('view');
    setErrorMsg('');
    setNotes('');
    setSignatureData('');
    setTargetUserId('');
    setDestLocationId('');
  }, [assetId]);

  useEffect(() => {
    if (!asset?.assetCode) return setQrUrl('');
    QRCode.toDataURL(`${window.location.origin}/assets?inspect=${asset.id}`, { width: 160, margin: 1 })
      .then(setQrUrl)
      .catch(() => setQrUrl(''));
  }, [asset]);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['assets'] });
    queryClient.invalidateQueries({ queryKey: ['asset', assetId] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['users'] });
    queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
  };

  const handleErr = (err) => setErrorMsg(err.response?.data?.message || 'Action failed');

  const issueMutation = useMutation({
    mutationFn: (p) => api.post(`/assets/${assetId}/issue`, p),
    onSuccess: (res) => {
      refresh();
      setMode('view');
      onNotify?.(`Issued ${res.data.asset.assetCode}`);
      if (res.data.custodyEvent?.signatureData) {
        printDeliveryReceipt(res.data.asset, res.data.custodyEvent);
      }
    },
    onError: handleErr,
  });

  const returnMutation = useMutation({
    mutationFn: (p) => api.post(`/assets/${assetId}/return`, p),
    onSuccess: (res) => {
      refresh();
      setMode('view');
      onNotify?.(
        res.data.pendingApproval
          ? `Return approval requested for ${res.data.asset.assetCode}`
          : `Returned ${res.data.asset.assetCode} to stock`
      );
    },
    onError: handleErr,
  });

  const transferMutation = useMutation({
    mutationFn: (p) => api.post(`/assets/${assetId}/transfer`, p),
    onSuccess: () => {
      refresh();
      setMode('view');
      onNotify?.(`Location updated for ${asset.assetCode}`);
    },
    onError: handleErr,
  });

  const repairMutation = useMutation({
    mutationFn: (p) => api.post(`/assets/${assetId}/repairs`, p),
    onSuccess: (res) => {
      refresh();
      setMode('view');
      setRepairForm({ vendor: '', issueDescription: '', priority: 'MEDIUM', estimatedCost: 0 });
      onNotify?.(
        res.data.pendingApproval
          ? `Repair approval requested for ${asset.assetCode}`
          : `Repair ticket logged for ${asset.assetCode}`
      );
    },
    onError: handleErr,
  });

  const completeRepairMutation = useMutation({
    mutationFn: ({ repairId, payload }) => api.post(`/assets/${assetId}/repairs/${repairId}/complete`, payload),
    onSuccess: () => {
      refresh();
      setMode('view');
      onNotify?.(`Repair closed for ${asset.assetCode}`);
    },
    onError: handleErr,
  });

  const disposeMutation = useMutation({
    mutationFn: (p) => api.post(`/assets/${assetId}/dispose`, p),
    onSuccess: () => {
      refresh();
      setMode('view');
      onNotify?.(`Updated status for ${asset.assetCode}`);
    },
    onError: handleErr,
  });

  const openRepair = asset?.repairs?.find((r) => r.status === 'OPEN' || r.status === 'IN_PROGRESS');
  const activeUsers = users.filter((u) => u.status === 'ACTIVE');
  const safeUserValue = activeUsers.some((u) => u.id === targetUserId) ? targetUserId : '';
  const safeLocValue = locations.some((l) => l.id === destLocationId) ? destLocationId : '';
  const isTerminal = asset?.status === 'DISPOSED' || asset?.status === 'LOST';

  return (
    <>
      <Drawer
        open={Boolean(assetId)}
        onClose={onClose}
        width={screens.sm ? 490 : '100%'}
        title={
          <div style={{ minWidth: 0 }}>
            <Typography.Text style={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: 700, color: '#4F46E5', fontSize: 12, display: 'block' }}>
              {asset?.assetCode || 'LOADING...'}
            </Typography.Text>
            <Typography.Text strong style={{ fontSize: 16, display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {asset?.name || 'Asset Details'}
            </Typography.Text>
          </div>
        }
        extra={
          asset ? (
            <Button type="text" icon={<Pencil size={16} />} onClick={() => setEditOpen(true)} title="Edit Master Data" />
          ) : null
        }
        styles={{ body: { padding: 20 } }}
      >
        {isLoading || !asset ? (
          <Flex vertical gap={16}>
            <Skeleton.Button active block style={{ height: 40 }} />
            <Skeleton.Button active block style={{ height: 90 }} />
            <Skeleton.Button active block style={{ height: 160 }} />
          </Flex>
        ) : (
          <Flex vertical gap={18}>
            <Flex align="center" justify="space-between" gap={8} wrap="wrap">
              <Flex gap={8}>
                <StatusChip status={asset.status} />
                <Tag bordered>{`Condition: ${asset.condition}`}</Tag>
              </Flex>
              <Button size="small" icon={<Printer size={14} />} onClick={() => setStickerOpen(true)}>
                QR Tag
              </Button>
            </Flex>

            {isTerminal && (
              <Alert
                type={asset.status === 'LOST' ? 'error' : 'info'}
                showIcon
                message={
                  <span>
                    Marked as <strong>{asset.disposalMethod || asset.status}</strong>
                    {asset.disposalNotes ? `: ${asset.disposalNotes}` : ''}
                  </span>
                }
              />
            )}

            {errorMsg && <Alert type="error" showIcon message={errorMsg} />}

            {mode === 'view' && !isTerminal && (
              <Flex vertical gap={8}>
                <Flex gap={8}>
                  {asset.status === 'AVAILABLE' && (
                    <Button
                      type="primary"
                      block
                      icon={<UserPlus size={15} />}
                      onClick={() => {
                        setErrorMsg('');
                        setCondition(asset.condition);
                        setMode('issue');
                      }}
                    >
                      Issue
                    </Button>
                  )}
                  {asset.status === 'ASSIGNED' && (
                    <Button
                      type="primary"
                      block
                      icon={<CornerDownLeft size={15} />}
                      onClick={() => {
                        setErrorMsg('');
                        setCondition(asset.condition);
                        setMode('return');
                      }}
                    >
                      Return
                    </Button>
                  )}
                  {openRepair && (
                    <Button
                      type="primary"
                      block
                      style={{ background: '#059669' }}
                      icon={<CheckCircle size={15} />}
                      onClick={() => {
                        setErrorMsg('');
                        setActiveRepair(openRepair);
                        setCompleteForm({
                          actualCost: openRepair.estimatedCost || 0,
                          condition: 'GOOD',
                          outcome: 'COMPLETED',
                          resolutionNotes: '',
                        });
                        setMode('completeRepair');
                      }}
                    >
                      Complete Repair
                    </Button>
                  )}
                </Flex>

                <Flex gap={8}>
                  <Button
                    size="small"
                    block
                    icon={<MapPin size={14} />}
                    onClick={() => {
                      setErrorMsg('');
                      setDestLocationId(asset.locationId || '');
                      setMode('transfer');
                    }}
                  >
                    Move Location
                  </Button>
                  {asset.status !== 'UNDER_REPAIR' && (
                    <Button
                      size="small"
                      block
                      icon={<Wrench size={14} />}
                      onClick={() => {
                        setErrorMsg('');
                        setMode('repair');
                      }}
                    >
                      Log Repair
                    </Button>
                  )}
                  <Button
                    size="small"
                    block
                    danger
                    icon={<Trash2 size={14} />}
                    onClick={() => setDisposalConfirmOpen(true)}
                  >
                    Retire / Lost
                  </Button>
                </Flex>
              </Flex>
            )}

            <Modal
              open={disposalConfirmOpen}
              title="Confirm Disposal"
              okText="Yes"
              cancelText="No"
              onOk={() => {
                setMode('dispose');
                setDisposalConfirmOpen(false);
              }}
              onCancel={() => setDisposalConfirmOpen(false)}
            >
              <p>Mark asset as RETIRED / LOST?</p>
              <p style={{ color: '#64748B' }}>This will change the status and remove it from active circulation.</p>
            </Modal>

            {mode === 'issue' && (
              <Panel title="Issue Equipment & Sign Delivery Note">
                <Flex vertical gap={12}>
                  <Select
                    value={safeUserValue}
                    onChange={setTargetUserId}
                    placeholder="Recipient Employee"
                    style={{ width: '100%' }}
                    options={activeUsers.map((u) => ({ value: u.id, label: `${u.name} (${u.department || u.role})` }))}
                  />
                  <Select
                    value={condition}
                    onChange={setCondition}
                    style={{ width: '100%' }}
                    options={CONDITIONS.map((c) => ({ value: c, label: c }))}
                  />
                  <Input placeholder="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
                  <SignaturePad onChange={setSignatureData} />
                  <Flex gap={8}>
                    <Button block onClick={() => setMode('view')}>Cancel</Button>
                    <Button
                      type="primary"
                      block
                      disabled={issueMutation.isPending || !safeUserValue}
                      loading={issueMutation.isPending}
                      onClick={() => issueMutation.mutate({ userId: safeUserValue, condition, notes, signatureData })}
                    >
                      {issueMutation.isPending ? 'Issuing...' : signatureData ? 'Issue & Print Receipt' : 'Confirm Issue'}
                    </Button>
                  </Flex>
                </Flex>
              </Panel>
            )}

            {mode === 'return' && (
              <Panel title="Return Equipment to Stock">
                <Flex vertical gap={12}>
                  <Select
                    value={condition}
                    onChange={setCondition}
                    style={{ width: '100%' }}
                    options={CONDITIONS.map((c) => ({ value: c, label: c }))}
                  />
                  <Select
                    value={safeLocValue}
                    onChange={setDestLocationId}
                    style={{ width: '100%' }}
                    options={[
                      { value: '', label: 'Keep Current Location' },
                      ...locations.map((l) => ({ value: l.id, label: l.name })),
                    ]}
                  />
                  <Input placeholder="Inspection Remarks" value={notes} onChange={(e) => setNotes(e.target.value)} />
                  <Flex gap={8}>
                    <Button block onClick={() => setMode('view')}>Cancel</Button>
                    <Button
                      type="primary"
                      block
                      disabled={returnMutation.isPending || !condition}
                      loading={returnMutation.isPending}
                      onClick={() => returnMutation.mutate({ condition, locationId: safeLocValue || null, notes })}
                    >
                      Confirm Return
                    </Button>
                  </Flex>
                </Flex>
              </Panel>
            )}

            {mode === 'transfer' && (
              <Panel title="Transfer Site / Floor Location">
                <Flex vertical gap={12}>
                  <Select
                    value={safeLocValue}
                    onChange={setDestLocationId}
                    placeholder="Destination Location"
                    style={{ width: '100%' }}
                    options={locations.map((l) => ({ value: l.id, label: `${l.name} (${l.city || l.code})` }))}
                  />
                  <Input placeholder="Transfer Reason" value={notes} onChange={(e) => setNotes(e.target.value)} />
                  <Flex gap={8}>
                    <Button block onClick={() => setMode('view')}>Cancel</Button>
                    <Button
                      type="primary"
                      block
                      disabled={transferMutation.isPending || !safeLocValue}
                      loading={transferMutation.isPending}
                      onClick={() => transferMutation.mutate({ locationId: safeLocValue, notes })}
                    >
                      Confirm Move
                    </Button>
                  </Flex>
                </Flex>
              </Panel>
            )}

            {mode === 'repair' && (
              <Panel title="Send Equipment for Repair">
                <Flex vertical gap={12}>
                  <Input
                    placeholder="Issue / Fault Description"
                    value={repairForm.issueDescription}
                    onChange={(e) => setRepairForm({ ...repairForm, issueDescription: e.target.value })}
                  />
                  <Input
                    placeholder="Service Vendor"
                    value={repairForm.vendor}
                    onChange={(e) => setRepairForm({ ...repairForm, vendor: e.target.value })}
                  />
                  <Flex gap={12}>
                    <Select
                      value={repairForm.priority}
                      onChange={(v) => setRepairForm({ ...repairForm, priority: v })}
                      style={{ flex: 1 }}
                      options={['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((p) => ({ value: p, label: p }))}
                    />
                    <Input
                      type="number"
                      placeholder="Est. Cost"
                      value={repairForm.estimatedCost}
                      onChange={(e) => setRepairForm({ ...repairForm, estimatedCost: e.target.value })}
                      style={{ flex: 1 }}
                    />
                  </Flex>
                  <Flex gap={8}>
                    <Button block onClick={() => setMode('view')}>Cancel</Button>
                    <Button
                      type="primary"
                      block
                      disabled={repairMutation.isPending || !repairForm.issueDescription}
                      loading={repairMutation.isPending}
                      onClick={() => repairMutation.mutate(repairForm)}
                    >
                      Open Repair Ticket
                    </Button>
                  </Flex>
                </Flex>
              </Panel>
            )}

            {mode === 'completeRepair' && activeRepair && (
              <Panel title="Close Repair Ticket">
                <Flex vertical gap={12}>
                  <Select
                    value={completeForm.outcome}
                    onChange={(v) => setCompleteForm({ ...completeForm, outcome: v })}
                    style={{ width: '100%' }}
                    options={[
                      { value: 'COMPLETED', label: 'Repaired & Working' },
                      { value: 'UNREPAIRABLE', label: 'Unrepairable (Write-off)' },
                    ]}
                  />
                  <Flex gap={12}>
                    <Input
                      type="number"
                      placeholder="Final Cost"
                      value={completeForm.actualCost}
                      onChange={(e) => setCompleteForm({ ...completeForm, actualCost: e.target.value })}
                      style={{ flex: 1 }}
                    />
                    <Select
                      value={completeForm.condition}
                      onChange={(v) => setCompleteForm({ ...completeForm, condition: v })}
                      style={{ flex: 1 }}
                      options={CONDITIONS.map((c) => ({ value: c, label: c }))}
                    />
                  </Flex>
                  <Input
                    placeholder="Resolution Notes"
                    value={completeForm.resolutionNotes}
                    onChange={(e) => setCompleteForm({ ...completeForm, resolutionNotes: e.target.value })}
                  />
                  <Flex gap={8}>
                    <Button block onClick={() => setMode('view')}>Cancel</Button>
                    <Button
                      type="primary"
                      block
                      style={{ background: '#059669' }}
                      disabled={completeRepairMutation.isPending}
                      loading={completeRepairMutation.isPending}
                      onClick={() => completeRepairMutation.mutate({ repairId: activeRepair.id, payload: completeForm })}
                    >
                      Save & Close
                    </Button>
                  </Flex>
                </Flex>
              </Panel>
            )}

            {mode === 'dispose' && (
              <Panel title="Retire / Dispose / Mark Lost" tone="danger">
                <Flex vertical gap={12}>
                  <Select
                    value={disposeForm.method}
                    onChange={(v) => setDisposeForm({ ...disposeForm, method: v })}
                    style={{ width: '100%' }}
                    options={[
                      { value: 'SCRAP', label: 'Scrap' },
                      { value: 'E_WASTE', label: 'Certified E-Waste' },
                      { value: 'SOLD', label: 'Sold / Auctioned' },
                      { value: 'DONATED', label: 'Donated' },
                      { value: 'LOST', label: 'Reported Lost / Missing' },
                    ]}
                  />
                  <Input
                    type="number"
                    placeholder="Salvage / Recovery Value"
                    value={disposeForm.salvageValue}
                    onChange={(e) => setDisposeForm({ ...disposeForm, salvageValue: e.target.value })}
                  />
                  <Input
                    placeholder="Reason / Certificate Ref"
                    value={disposeForm.notes}
                    onChange={(e) => setDisposeForm({ ...disposeForm, notes: e.target.value })}
                  />
                  <Flex gap={8}>
                    <Button block onClick={() => setMode('view')}>Cancel</Button>
                    <Button
                      danger
                      type="primary"
                      block
                      disabled={!disposeForm.notes || disposeMutation.isPending}
                      loading={disposeMutation.isPending}
                      onClick={() => disposeMutation.mutate(disposeForm)}
                    >
                      Confirm
                    </Button>
                  </Flex>
                </Flex>
              </Panel>
            )}

            <Divider style={{ margin: 0 }} />

            <Flex gap={8}>
              {[
                { label: 'Purchase Cost', value: format(asset.purchasePrice) },
                { label: `Book Value (${asset.category?.depreciationMethod || '-'})`, value: format(asset.computedBookValue) },
                { label: 'Total TCO', value: format(asset.tco) },
              ].map((item) => (
                <div key={item.label} style={{ flex: 1, minWidth: 0, padding: 10, borderRadius: 8, background: '#F8FAFC' }}>
                  <Typography.Text type="secondary" style={{ display: 'block', fontSize: 11 }}>{item.label}</Typography.Text>
                  <Typography.Text strong style={{ display: 'block', fontSize: 13 }}>{item.value}</Typography.Text>
                </div>
              ))}
            </Flex>

            <Flex gap={16} align="center">
              {qrUrl && (
                <img src={qrUrl} alt="QR" style={{ width: 80, height: 80, borderRadius: 8, border: '1px solid #E2E8F0', padding: 2, flexShrink: 0 }} />
              )}
              <Flex vertical gap={4} style={{ flex: 1, minWidth: 0 }}>
                {[
                  ['Holder', asset.assignedTo ? asset.assignedTo.name : 'In Stock Pool'],
                  ['Category', asset.category?.name || '-'],
                  ['Model', [asset.enterpriseModel?.manufacturer, asset.enterpriseModel?.name || asset.model, asset.enterpriseModel?.modelNumber].filter(Boolean).join(' ') || '-'],
                  ['Location', asset.location?.name || '-'],
                  ['Serial', asset.serialNumber || '-'],
                  ['Vendor', asset.vendor || '-'],
                ].map(([label, value]) => (
                  <Typography.Text key={label} style={{ fontSize: 13, display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    <strong>{label}:</strong> {value}
                  </Typography.Text>
                ))}
              </Flex>
            </Flex>

            {(asset.repairs || []).length > 0 && (
              <>
                <Divider style={{ margin: 0 }} />
                <div>
                  <Flex align="center" gap={6} style={{ marginBottom: 8 }}>
                    <Wrench size={14} />
                    <Typography.Text strong style={{ fontSize: 13 }}>
                      Repair History ({asset.repairs.length} · Spend {format(asset.totalRepairSpend)})
                    </Typography.Text>
                  </Flex>
                  <Flex vertical gap={8}>
                    {asset.repairs.map((r) => (
                      <div key={r.id} style={{ padding: 10, borderRadius: 8, border: '1px solid #E2E8F0', background: '#FFFFFF' }}>
                        <Flex justify="space-between">
                          <Typography.Text strong style={{ fontSize: 12 }}>{r.status} · {r.priority}</Typography.Text>
                          <Typography.Text type="secondary" style={{ fontSize: 12 }}>{format(r.actualCost || r.estimatedCost)}</Typography.Text>
                        </Flex>
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>{r.issueDescription}</Typography.Text>
                      </div>
                    ))}
                  </Flex>
                </div>
              </>
            )}

            <Divider style={{ margin: 0 }} />

            <div>
              <Flex align="center" gap={6} style={{ marginBottom: 10 }}>
                <Clock size={14} />
                <Typography.Text strong style={{ fontSize: 13 }}>Chain of Custody Timeline</Typography.Text>
              </Flex>
              {(asset.custodyEvents || []).length === 0 ? (
                <Typography.Text type="secondary" style={{ fontSize: 13 }}>No custody transfers recorded yet.</Typography.Text>
              ) : (
                <Flex vertical gap={8}>
                  {asset.custodyEvents.map((ev) => (
                    <div key={ev.id} style={{ padding: 10, borderRadius: 8, border: '1px solid #F1F5F9', background: '#FAFAFA' }}>
                      <Flex justify="space-between">
                        <Typography.Text strong style={{ fontSize: 12 }}>
                          {ev.eventType} {ev.user ? `· ${ev.user.name}` : ''}
                        </Typography.Text>
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          {new Date(ev.createdAt).toLocaleDateString('en-IN')}
                        </Typography.Text>
                      </Flex>
                      <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12, marginTop: 2 }}>
                        {ev.notes || ev.receiptNumber} · By {ev.performedBy?.name}
                      </Typography.Text>
                      {ev.eventType === 'ISSUED' && (
                        <Button type="link" size="small" style={{ padding: 0, marginTop: 4, fontSize: 11 }} onClick={() => printDeliveryReceipt(asset, ev)}>
                          Print Delivery Note
                        </Button>
                      )}
                    </div>
                  ))}
                </Flex>
              )}
            </div>
          </Flex>
        )}
      </Drawer>

      {asset && <StickerStudioDialog open={stickerOpen} assets={[asset]} onClose={() => setStickerOpen(false)} />}
      {asset && <AssetFormDialog open={editOpen} asset={asset} onClose={() => setEditOpen(false)} onSaved={onNotify} />}
    </>
  );
}
