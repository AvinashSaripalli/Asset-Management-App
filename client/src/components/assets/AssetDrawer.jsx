import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import QRCode from 'qrcode';
import {
  Drawer,
  Box,
  Typography,
  IconButton,
  Button,
  Divider,
  TextField,
  MenuItem,
  Alert,
  Stack,
  Chip,
  Paper,
  Skeleton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import {
  X,
  UserPlus,
  CornerDownLeft,
  Printer,
  Clock,
  Wrench,
  MapPin,
  Trash2,
  Pencil,
  CheckCircle,
} from 'lucide-react';
import api from '../../services/api';
import StatusChip from '../common/StatusChip';
import SignaturePad from '../common/SignaturePad';
import StickerStudioDialog from './StickerStudioDialog';
import AssetFormDialog from './AssetFormDialog';
import { useMoney } from '../../hooks/useMoney';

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
      <Drawer anchor="right" open={Boolean(assetId)} onClose={onClose} PaperProps={{ sx: { width: { xs: '100%', sm: 490 } } }}>
        <Box sx={{ p: 2.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #E2E8F0' }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="caption" sx={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: 700, color: 'secondary.main' }}>
              {asset?.assetCode || 'LOADING...'}
            </Typography>
            <Typography variant="h6" noWrap>
              {asset?.name || 'Asset Details'}
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 0.5 }}>
            {asset && (
              <IconButton size="small" onClick={() => setEditOpen(true)} title="Edit Master Data">
                <Pencil size={16} />
              </IconButton>
            )}
            <IconButton onClick={onClose} size="small">
              <X size={18} />
            </IconButton>
          </Box>
        </Box>

        {isLoading || !asset ? (
          <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Skeleton variant="rounded" height={40} />
            <Skeleton variant="rounded" height={90} />
            <Skeleton variant="rounded" height={160} />
          </Box>
        ) : (
          <Box sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2.25, overflowY: 'auto' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <StatusChip status={asset.status} />
                <Chip size="small" variant="outlined" label={`Condition: ${asset.condition}`} />
              </Box>
              <Button size="small" variant="outlined" startIcon={<Printer size={14} />} onClick={() => setStickerOpen(true)}>
                QR Tag
              </Button>
            </Box>

            {isTerminal && (
              <Alert severity={asset.status === 'LOST' ? 'error' : 'info'}>
                Marked as <strong>{asset.disposalMethod || asset.status}</strong>
                {asset.disposalNotes ? `: ${asset.disposalNotes}` : ''}
              </Alert>
            )}

            {errorMsg && <Alert severity="error">{errorMsg}</Alert>}

            {/* Lifecycle Action Bar */}
            {mode === 'view' && !isTerminal && (
              <Stack spacing={1}>
                <Stack direction="row" spacing={1}>
                  {asset.status === 'AVAILABLE' && (
                    <Button
                      variant="contained"
                      fullWidth
                      startIcon={<UserPlus size={15} />}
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
                      variant="contained"
                      color="secondary"
                      fullWidth
                      startIcon={<CornerDownLeft size={15} />}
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
                      variant="contained"
                      color="success"
                      fullWidth
                      startIcon={<CheckCircle size={15} />}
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
                </Stack>

                <Stack direction="row" spacing={1}>
                  <Button
                    size="small"
                    variant="outlined"
                    fullWidth
                    startIcon={<MapPin size={14} />}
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
                      variant="outlined"
                      fullWidth
                      startIcon={<Wrench size={14} />}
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
                    variant="outlined"
                    color="error"
                    fullWidth
                    startIcon={<Trash2 size={14} />}
                    onClick={() => setDisposalConfirmOpen(true)}
                  >
                    Retire / Lost
                  </Button>
                  {disposalConfirmOpen && (
                    <Dialog
                      open={disposalConfirmOpen}
                      onClose={() => setDisposalConfirmOpen(false)}
                      fullWidth
                      maxWidth="sm"
                    >
                      <DialogTitle>Confirm Disposal</DialogTitle>
                      <DialogContent>
                        <p>Mark asset as RETIRED / LOST?</p>
                        <p>This will change the status and remove it from active circulation.</p>
                      </DialogContent>
                      <DialogActions>
                        <Button onClick={() => { setMode('dispose'); setDisposalConfirmOpen(false); }}>Yes</Button>
                        <Button onClick={() => setDisposalConfirmOpen(false)}>No</Button>
                      </DialogActions>
                    </Dialog>
                  )}
                </Stack>
              </Stack>
            )}

            {/* Inline Flows */}
            {mode === 'issue' && (
              <Paper sx={{ p: 2, bgcolor: '#F8FAFC' }}>
                <Typography variant="subtitle2" sx={{ mb: 1.5 }}>
                  Issue Equipment & Sign Delivery Note
                </Typography>
                <Stack spacing={1.5}>
                  <TextField select label="Recipient Employee" value={safeUserValue} onChange={(e) => setTargetUserId(e.target.value)} fullWidth>
                    {activeUsers.map((u) => (
                      <MenuItem key={u.id} value={u.id}>
                        {u.name} ({u.department || u.role})
                      </MenuItem>
                    ))}
                  </TextField>
                  <TextField select label="Handover Condition" value={condition} onChange={(e) => setCondition(e.target.value)} fullWidth>
                    {['NEW', 'GOOD', 'FAIR', 'DAMAGED'].map((c) => (
                      <MenuItem key={c} value={c}>
                        {c}
                      </MenuItem>
                    ))}
                  </TextField>
                  <TextField label="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} fullWidth />
                  <SignaturePad onChange={setSignatureData} />
                  <Stack direction="row" spacing={1}>
                    <Button variant="outlined" fullWidth onClick={() => setMode('view')}>
                      Cancel
                    </Button>
                  <Button
                    variant="contained"
                    fullWidth
                    disabled={issueMutation.isPending || !safeUserValue}
                    onClick={() => issueMutation.mutate({ userId: safeUserValue, condition, notes, signatureData })}
                  >
                    {issueMutation.isPending ? 'Issuing...' : signatureData ? 'Issue & Print Receipt' : 'Confirm Issue'}
                  </Button>
                  </Stack>
                </Stack>
              </Paper>
            )}

            {mode === 'return' && (
              <Paper sx={{ p: 2, bgcolor: '#F8FAFC' }}>
                <Typography variant="subtitle2" sx={{ mb: 1.5 }}>
                  Return Equipment to Stock
                </Typography>
                <Stack spacing={1.5}>
                  <TextField select label="Inspected Condition" value={condition} onChange={(e) => setCondition(e.target.value)} fullWidth>
                    {['NEW', 'GOOD', 'FAIR', 'DAMAGED'].map((c) => (
                      <MenuItem key={c} value={c}>
                        {c}
                      </MenuItem>
                    ))}
                  </TextField>
                  <TextField select label="Restock Location" value={safeLocValue} onChange={(e) => setDestLocationId(e.target.value)} fullWidth>
                    <MenuItem value="">Keep Current Location</MenuItem>
                    {locations.map((l) => (
                      <MenuItem key={l.id} value={l.id}>
                        {l.name}
                      </MenuItem>
                    ))}
                  </TextField>
                  <TextField label="Inspection Remarks" value={notes} onChange={(e) => setNotes(e.target.value)} fullWidth />
                  <Stack direction="row" spacing={1}>
                    <Button variant="outlined" fullWidth onClick={() => setMode('view')}>
                      Cancel
                    </Button>
                    <Button
                      variant="contained"
                      fullWidth
                      disabled={returnMutation.isPending || !condition}
                      onClick={() => returnMutation.mutate({ condition, locationId: safeLocValue || null, notes })}
                    >
                      Confirm Return
                    </Button>
                  </Stack>
                </Stack>
              </Paper>
            )}

            {mode === 'transfer' && (
              <Paper sx={{ p: 2, bgcolor: '#F8FAFC' }}>
                <Typography variant="subtitle2" sx={{ mb: 1.5 }}>
                  Transfer Site / Floor Location
                </Typography>
                <Stack spacing={1.5}>
                  <TextField select label="Destination Location" value={safeLocValue} onChange={(e) => setDestLocationId(e.target.value)} fullWidth>
                    {locations.map((l) => (
                      <MenuItem key={l.id} value={l.id}>
                        {l.name} ({l.city || l.code})
                      </MenuItem>
                    ))}
                  </TextField>
                  <TextField label="Transfer Reason" value={notes} onChange={(e) => setNotes(e.target.value)} fullWidth />
                  <Stack direction="row" spacing={1}>
                    <Button variant="outlined" fullWidth onClick={() => setMode('view')}>
                      Cancel
                    </Button>
                    <Button
                      variant="contained"
                      fullWidth
                      disabled={transferMutation.isPending || !safeLocValue}
                      onClick={() => transferMutation.mutate({ locationId: safeLocValue, notes })}
                    >
                      Confirm Move
                    </Button>
                  </Stack>
                </Stack>
              </Paper>
            )}

            {mode === 'repair' && (
              <Paper sx={{ p: 2, bgcolor: '#F8FAFC' }}>
                <Typography variant="subtitle2" sx={{ mb: 1.5 }}>
                  Send Equipment for Repair
                </Typography>
                <Stack spacing={1.5}>
                  <TextField
                    label="Issue / Fault Description"
                    value={repairForm.issueDescription}
                    onChange={(e) => setRepairForm({ ...repairForm, issueDescription: e.target.value })}
                    required
                    fullWidth
                  />
                  <TextField
                    label="Service Vendor"
                    value={repairForm.vendor}
                    onChange={(e) => setRepairForm({ ...repairForm, vendor: e.target.value })}
                    fullWidth
                  />
                  <Stack direction="row" spacing={1.5}>
                    <TextField
                      select
                      label="Priority"
                      value={repairForm.priority}
                      onChange={(e) => setRepairForm({ ...repairForm, priority: e.target.value })}
                      fullWidth
                    >
                      {['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((p) => (
                        <MenuItem key={p} value={p}>
                          {p}
                        </MenuItem>
                      ))}
                    </TextField>
                    <TextField
                      type="number"
                      label="Est. Cost"
                      value={repairForm.estimatedCost}
                      onChange={(e) => setRepairForm({ ...repairForm, estimatedCost: e.target.value })}
                      fullWidth
                    />
                  </Stack>
                  <Stack direction="row" spacing={1}>
                    <Button variant="outlined" fullWidth onClick={() => setMode('view')}>
                      Cancel
                    </Button>
                    <Button
                      variant="contained"
                      fullWidth
                      disabled={repairMutation.isPending || !repairForm.issueDescription}
                      onClick={() => repairMutation.mutate(repairForm)}
                    >
                      Open Repair Ticket
                    </Button>
                  </Stack>
                </Stack>
              </Paper>
            )}

            {mode === 'completeRepair' && activeRepair && (
              <Paper sx={{ p: 2, bgcolor: '#F8FAFC' }}>
                <Typography variant="subtitle2" sx={{ mb: 1.5 }}>
                  Close Repair Ticket
                </Typography>
                <Stack spacing={1.5}>
                  <TextField
                    select
                    label="Outcome"
                    value={completeForm.outcome}
                    onChange={(e) => setCompleteForm({ ...completeForm, outcome: e.target.value })}
                    fullWidth
                  >
                    <MenuItem value="COMPLETED">Repaired & Working</MenuItem>
                    <MenuItem value="UNREPAIRABLE">Unrepairable (Write-off)</MenuItem>
                  </TextField>
                  <Stack direction="row" spacing={1.5}>
                    <TextField
                      type="number"
                      label="Final Cost"
                      value={completeForm.actualCost}
                      onChange={(e) => setCompleteForm({ ...completeForm, actualCost: e.target.value })}
                      fullWidth
                    />
                    <TextField
                      select
                      label="Condition"
                      value={completeForm.condition}
                      onChange={(e) => setCompleteForm({ ...completeForm, condition: e.target.value })}
                      fullWidth
                    >
                      {['NEW', 'GOOD', 'FAIR', 'DAMAGED'].map((c) => (
                        <MenuItem key={c} value={c}>
                          {c}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Stack>
                  <TextField
                    label="Resolution Notes"
                    value={completeForm.resolutionNotes}
                    onChange={(e) => setCompleteForm({ ...completeForm, resolutionNotes: e.target.value })}
                    fullWidth
                  />
                  <Stack direction="row" spacing={1}>
                    <Button variant="outlined" fullWidth onClick={() => setMode('view')}>
                      Cancel
                    </Button>
                    <Button
                      variant="contained"
                      color="success"
                      fullWidth
                      disabled={completeRepairMutation.isPending}
                      onClick={() => completeRepairMutation.mutate({ repairId: activeRepair.id, payload: completeForm })}
                    >
                      Save & Close
                    </Button>
                  </Stack>
                </Stack>
              </Paper>
            )}

            {mode === 'dispose' && (
              <Paper sx={{ p: 2, bgcolor: '#FEF2F2', borderColor: '#FECACA' }}>
                <Typography variant="subtitle2" color="error.main" sx={{ mb: 1.5 }}>
                  Retire / Dispose / Mark Lost
                </Typography>
                <Stack spacing={1.5}>
                  <TextField
                    select
                    label="Method"
                    value={disposeForm.method}
                    onChange={(e) => setDisposeForm({ ...disposeForm, method: e.target.value })}
                    fullWidth
                  >
                    <MenuItem value="SCRAP">Scrap</MenuItem>
                    <MenuItem value="E_WASTE">Certified E-Waste</MenuItem>
                    <MenuItem value="SOLD">Sold / Auctioned</MenuItem>
                    <MenuItem value="DONATED">Donated</MenuItem>
                    <MenuItem value="LOST">Reported Lost / Missing</MenuItem>
                  </TextField>
                  <TextField
                    type="number"
                    label="Salvage / Recovery Value"
                    value={disposeForm.salvageValue}
                    onChange={(e) => setDisposeForm({ ...disposeForm, salvageValue: e.target.value })}
                    fullWidth
                  />
                  <TextField
                    label="Reason / Certificate Ref"
                    value={disposeForm.notes}
                    onChange={(e) => setDisposeForm({ ...disposeForm, notes: e.target.value })}
                    required
                    fullWidth
                  />
                  <Stack direction="row" spacing={1}>
                    <Button variant="outlined" fullWidth onClick={() => setMode('view')}>
                      Cancel
                    </Button>
                    <Button
                      variant="contained"
                      color="error"
                      fullWidth
                      disabled={!disposeForm.notes || disposeMutation.isPending}
                      onClick={() => disposeMutation.mutate(disposeForm)}
                    >
                      Confirm
                    </Button>
                  </Stack>
                </Stack>
              </Paper>
            )}

            <Divider />

            {/* Financial & Valuation Snapshot */}
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
              <Paper sx={{ p: 1.25, bgcolor: '#F8FAFC' }}>
                <Typography variant="caption" color="text.secondary">Purchase Cost</Typography>
                <Typography variant="subtitle2">{format(asset.purchasePrice)}</Typography>
              </Paper>
              <Paper sx={{ p: 1.25, bgcolor: '#F8FAFC' }}>
                <Typography variant="caption" color="text.secondary">Book Value ({asset.category?.depreciationMethod})</Typography>
                <Typography variant="subtitle2">{format(asset.computedBookValue)}</Typography>
              </Paper>
              <Paper sx={{ p: 1.25, bgcolor: '#F8FAFC' }}>
                <Typography variant="caption" color="text.secondary">Total TCO</Typography>
                <Typography variant="subtitle2">{format(asset.tco)}</Typography>
              </Paper>
            </Box>

            {/* Metadata & QR */}
            <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
              {qrUrl && (
                <Box
                  component="img"
                  src={qrUrl}
                  alt="QR"
                  sx={{ width: 80, height: 80, borderRadius: 2, border: '1px solid #E2E8F0', p: 0.5 }}
                />
              )}
              <Box sx={{ display: 'grid', gap: 0.4, flex: 1, minWidth: 0 }}>
                <Typography variant="body2" noWrap><strong>Holder:</strong> {asset.assignedTo ? asset.assignedTo.name : 'In Stock Pool'}</Typography>
                <Typography variant="body2" noWrap><strong>Category:</strong> {asset.category?.name || '—'}</Typography>
                <Typography variant="body2" noWrap><strong>Model:</strong> {[asset.enterpriseModel?.manufacturer, asset.enterpriseModel?.name || asset.model, asset.enterpriseModel?.modelNumber].filter(Boolean).join(' ') || '—'}</Typography>
                <Typography variant="body2" noWrap><strong>Location:</strong> {asset.location?.name || '—'}</Typography>
                <Typography variant="body2" noWrap><strong>Serial:</strong> {asset.serialNumber || '—'}</Typography>
                <Typography variant="body2" noWrap><strong>Vendor:</strong> {asset.vendor || '—'}</Typography>
              </Box>
            </Box>

            {(asset.repairs || []).length > 0 && (
              <>
                <Divider />
                <Box>
                  <Typography variant="subtitle2" sx={{ mb: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Wrench size={14} /> Repair History ({asset.repairs.length} · Spend {format(asset.totalRepairSpend)})
                  </Typography>
                  <Stack spacing={1}>
                    {asset.repairs.map((r) => (
                      <Box key={r.id} sx={{ p: 1.25, borderRadius: 2, border: '1px solid #E2E8F0', bgcolor: '#FFFFFF' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                          <Typography variant="caption" sx={{ fontWeight: 700 }}>{r.status} · {r.priority}</Typography>
                          <Typography variant="caption" color="text.secondary">{format(r.actualCost || r.estimatedCost)}</Typography>
                        </Box>
                        <Typography variant="caption" color="text.secondary">{r.issueDescription}</Typography>
                      </Box>
                    ))}
                  </Stack>
                </Box>
              </>
            )}

            <Divider />

            <Box>
              <Typography variant="subtitle2" sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.25 }}>
                <Clock size={14} /> Chain of Custody Timeline
              </Typography>
              {(asset.custodyEvents || []).length === 0 ? (
                <Typography variant="body2">No custody transfers recorded yet.</Typography>
              ) : (
                <Stack spacing={1}>
                  {asset.custodyEvents.map((ev) => (
                    <Box key={ev.id} sx={{ p: 1.25, borderRadius: 2, border: '1px solid #F1F5F9', bgcolor: '#FAFAFA' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="caption" sx={{ fontWeight: 700 }}>
                          {ev.eventType} {ev.user ? `· ${ev.user.name}` : ''}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {new Date(ev.createdAt).toLocaleDateString('en-IN')}
                        </Typography>
                      </Box>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
                        {ev.notes || ev.receiptNumber} · By {ev.performedBy?.name}
                      </Typography>
                      {ev.eventType === 'ISSUED' && (
                        <Button
                          size="small"
                          sx={{ p: 0, mt: 0.5, fontSize: 11 }}
                          onClick={() => printDeliveryReceipt(asset, ev)}
                        >
                          Print Delivery Note
                        </Button>
                      )}
                    </Box>
                  ))}
                </Stack>
              )}
            </Box>
          </Box>
        )}
      </Drawer>

      {asset && <StickerStudioDialog open={stickerOpen} assets={[asset]} onClose={() => setStickerOpen(false)} />}
      {asset && <AssetFormDialog open={editOpen} asset={asset} onClose={() => setEditOpen(false)} onSaved={onNotify} />}
    </>
  );
}
