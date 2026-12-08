import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Tabs,
  Tab,
  Stack,
  TextField,
  MenuItem,
  Button,
  Chip,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  Snackbar,
  CircularProgress,
  Avatar,
  Switch,
  FormControlLabel,
} from '@mui/material';
import { CheckCircle2, XCircle, Clock3, Inbox, FileText, Layers, Ban, PackageCheck, Trash2, ClipboardCheck } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useMoney } from '../hooks/useMoney';
import { PERMISSIONS, can } from '../permissions';
import ProcessChevron, { SlaChip } from '../components/common/ProcessChevron';

const SUBJECT_LABELS = {
  RETURN: 'Return',
  REPAIR: 'Repair',
  PROCUREMENT: 'Procurement',
  DISPOSAL: 'Disposal',
};

const STATUS_COLORS = {
  PENDING: 'warning',
  APPROVED: 'info',
  EXECUTED: 'success',
  REJECTED: 'error',
  CANCELLED: 'default',
};

const STAGE_COLORS = {
  PENDING: 'default',
  IN_REVIEW: 'warning',
  APPROVED: 'success',
  REJECTED: 'error',
  SKIPPED: 'default',
};

function dateLabel(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

export default function ApprovalsPage() {
  const { user } = useAuth();
  const { format } = useMoney();
  const queryClient = useQueryClient();
  const [scope, setScope] = useState('inbox');
  const [status, setStatus] = useState('');
  const [subjectType, setSubjectType] = useState('');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [comment, setComment] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [receiveForm, setReceiveForm] = useState({
    poNumber: '',
    invoiceNumber: '',
    actualUnitCost: '',
    locationId: '',
    warrantyEnd: '',
    serialsText: '',
    notes: '',
  });
  const [disposalForm, setDisposalForm] = useState({
    vendor: '',
    certificateRef: '',
    salvageValue: '',
    notes: '',
  });
  const [inspectForm, setInspectForm] = useState({
    coreAssetPresent: true,
    condition: 'GOOD',
    locationId: '',
    missingAccessoriesText: '',
    damageOrShortageAmount: '',
    notes: '',
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  const canViewAll = user?.role === 'ADMIN' || can(user, PERMISSIONS.APPROVAL_POLICY_MANAGE);
  const canFulfill = ['ADMIN', 'FINANCE', 'IT'].includes(user?.role);

  const { data: locations = [] } = useQuery({
    queryKey: ['locations'],
    queryFn: async () => (await api.get('/locations')).data.locations,
    enabled: Boolean(selectedId),
  });

  const { data: pendingCount = 0 } = useQuery({
    queryKey: ['approvals', 'pending-count'],
    queryFn: async () => (await api.get('/approvals/pending-count')).data.count,
  });

  const { data: listData, isLoading } = useQuery({
    queryKey: ['approvals', 'list', scope, status, subjectType, search],
    queryFn: async () => {
      const params = { scope, search };
      if (scope !== 'inbox' && status) params.status = status;
      if (subjectType) params.subjectType = subjectType;
      return (await api.get('/approvals', { params })).data;
    },
  });

  const { data: detail, isLoading: detailLoading } = useQuery({
    queryKey: ['approvals', 'detail', selectedId],
    queryFn: async () => (await api.get(`/approvals/${selectedId}`)).data.request,
    enabled: Boolean(selectedId),
  });

  const refresh = (id) => {
    queryClient.invalidateQueries({ queryKey: ['approvals'] });
    if (id) queryClient.invalidateQueries({ queryKey: ['approvals', 'detail', id] });
    queryClient.invalidateQueries({ queryKey: ['assets'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
    queryClient.invalidateQueries({ queryKey: ['users'] });
    queryClient.invalidateQueries({ queryKey: ['person-custody'] });
  };

  const decideMutation = useMutation({
    mutationFn: ({ id, decision, comment }) =>
      api.post(`/approvals/${id}/decisions`, { decision, comment }),
    onSuccess: (_data, variables) => {
      refresh(variables.id);
      setComment('');
      setErrorMsg('');
      setToastMsg(variables.decision === 'APPROVE' ? 'Approval recorded' : 'Request rejected');
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Unable to record decision'),
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }) => api.post(`/approvals/${id}/cancel`, { reason }),
    onSuccess: (_data, variables) => {
      refresh(variables.id);
      setCancelReason('');
      setErrorMsg('');
      setToastMsg('Approval request cancelled');
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Unable to cancel request'),
  });

  const receiveMutation = useMutation({
    mutationFn: ({ id, payload }) => api.post(`/approvals/${id}/receive-procurement`, payload),
    onSuccess: (res, variables) => {
      refresh(variables.id);
      const codes = (res.data?.assets || []).map((a) => a.assetCode).join(', ');
      setReceiveForm({ poNumber: '', invoiceNumber: '', actualUnitCost: '', locationId: '', warrantyEnd: '', serialsText: '', notes: '' });
      setErrorMsg('');
      setToastMsg(`Received into stock: ${codes || 'Assets created'}`);
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Unable to receive procurement'),
  });

  const disposeExecMutation = useMutation({
    mutationFn: ({ id, payload }) => api.post(`/approvals/${id}/process-disposal`, payload),
    onSuccess: (res, variables) => {
      refresh(variables.id);
      setDisposalForm({ vendor: '', certificateRef: '', salvageValue: '', notes: '' });
      setErrorMsg('');
      setToastMsg(`Disposal completed for ${res.data?.asset?.assetCode || 'asset'}`);
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Unable to process disposal'),
  });

  const inspectReturnMutation = useMutation({
    mutationFn: ({ id, payload }) => api.post(`/approvals/${id}/inspect-return`, payload),
    onSuccess: (res, variables) => {
      refresh(variables.id);
      setInspectForm({
        coreAssetPresent: true,
        condition: 'GOOD',
        locationId: '',
        missingAccessoriesText: '',
        damageOrShortageAmount: '',
        notes: '',
      });
      setErrorMsg('');
      const hasClaim = Boolean(res.data?.recoveryClaim);
      setToastMsg(
        hasClaim
          ? `Return inspected & recovery claim logged for ${res.data?.asset?.assetCode || 'asset'}`
          : `Clean return completed for ${res.data?.asset?.assetCode || 'asset'}`
      );
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Unable to complete return inspection'),
  });

  const requests = listData?.requests || [];

  const scopeTabs = useMemo(() => {
    const tabs = [
      { value: 'inbox', label: `My Approvals${pendingCount ? ` (${pendingCount})` : ''}`, icon: Inbox },
      ...(canFulfill ? [{ value: 'fulfillment', label: 'Ready to Fulfill', icon: PackageCheck }] : []),
      { value: 'requests', label: 'My Requests', icon: FileText },
    ];
    if (canViewAll) tabs.push({ value: 'all', label: 'All Requests', icon: Layers });
    return tabs;
  }, [pendingCount, canViewAll, canFulfill]);

  const openDetail = (id) => {
    setSelectedId(id);
    setComment('');
    setCancelReason('');
    setErrorMsg('');
  };

  const closeDetail = () => {
    setSelectedId(null);
    setComment('');
    setCancelReason('');
    setErrorMsg('');
  };

  const activeRequest = detail || requests.find((request) => request.id === selectedId);
  const canCancelActive =
    activeRequest &&
    activeRequest.status === 'PENDING' &&
    (activeRequest.isRequester || canViewAll);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2, flexWrap: 'wrap' }}>
        <Box>
          <Typography variant="h4">Approvals</Typography>
          <Typography variant="body2">
            Multi-level control for returns, repairs, procurement, and disposals
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} alignItems="center">
          <Chip icon={<Clock3 size={14} />} label={`${pendingCount} awaiting you`} color={pendingCount ? 'warning' : 'default'} variant={pendingCount ? 'filled' : 'outlined'} />
        </Stack>
      </Box>

      <Card>
        <Tabs
          value={scope}
          onChange={(_event, value) => {
            setScope(value);
            setStatus('');
          }}
          sx={{ px: 2, borderBottom: '1px solid #E2E8F0' }}
        >
          {scopeTabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <Tab
                key={tab.value}
                value={tab.value}
                icon={<Icon size={15} />}
                iconPosition="start"
                label={tab.label}
                sx={{ minHeight: 52, textTransform: 'none', fontWeight: 600 }}
              />
            );
          })}
        </Tabs>

        <CardContent sx={{ p: 2.5 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2 }}>
            <TextField
              size="small"
              placeholder="Search summary, asset, or person"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              fullWidth
            />
            {scope !== 'inbox' && (
              <TextField
                size="small"
                select
                label="Status"
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                sx={{ minWidth: 170 }}
              >
                <MenuItem value="">All statuses</MenuItem>
                {['PENDING', 'APPROVED', 'EXECUTED', 'REJECTED', 'CANCELLED'].map((value) => (
                  <MenuItem key={value} value={value}>
                    {value}
                  </MenuItem>
                ))}
              </TextField>
            )}
            <TextField
              size="small"
              select
              label="Type"
              value={subjectType}
              onChange={(event) => setSubjectType(event.target.value)}
              sx={{ minWidth: 160 }}
            >
              <MenuItem value="">All types</MenuItem>
              {Object.entries(SUBJECT_LABELS).map(([value, label]) => (
                <MenuItem key={value} value={value}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
          </Stack>

          {isLoading ? (
            <Box sx={{ py: 6, display: 'flex', justifyContent: 'center' }}>
              <CircularProgress size={26} />
            </Box>
          ) : requests.length === 0 ? (
            <Box sx={{ py: 7, textAlign: 'center' }}>
              <Inbox size={30} style={{ color: '#94A3B8' }} />
              <Typography variant="subtitle1" sx={{ mt: 1, fontWeight: 600 }}>
                Nothing waiting here
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {scope === 'inbox'
                  ? 'When a request reaches a stage you can approve, it will appear here.'
                  : 'No approval requests match the current filters.'}
              </Typography>
            </Box>
          ) : (
            <Stack spacing={1.25}>
              {requests.map((request) => (
                <Box
                  key={request.id}
                  sx={{
                    p: 2,
                    borderRadius: 2,
                    border: '1px solid #E2E8F0',
                    bgcolor: '#FFFFFF',
                    '&:hover': { borderColor: '#C7D2FE', bgcolor: '#FBFDFF' },
                  }}
                >
                  <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} justifyContent="space-between">
                    <Box sx={{ minWidth: 0 }}>
                      <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.75, flexWrap: 'wrap' }}>
                        <Chip size="small" label={SUBJECT_LABELS[request.subjectType]} variant="outlined" />
                        <Chip size="small" label={request.status} color={STATUS_COLORS[request.status]} />
                        <SlaChip slaState={request.slaState} elapsedHours={request.elapsedHours} slaHours={request.slaHours} />
                        {request.currentStage && (
                          <Chip
                            size="small"
                            label={`Stage ${request.currentStage.sequence}/${request.stages.length} · ${request.currentStage.name}`}
                            sx={{ bgcolor: '#EEF2FF', color: '#3730A3' }}
                          />
                        )}
                      </Stack>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                        {request.summary}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
                        {request.asset ? `${request.asset.assetCode} · ${request.asset.name} · ` : ''}
                        Requested by {request.requestedBy?.name || '—'}
                        {request.requestedFor ? ` for ${request.requestedFor.name}` : ''}
                      </Typography>
                      {request.currentStage && (
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                          Approvers: {request.currentStage.approverRoles.join(', ') || '—'}
                        </Typography>
                      )}
                    </Box>

                    <Stack direction="row" spacing={2} alignItems="center" justifyContent="space-between">
                      <Box sx={{ textAlign: 'right' }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                          {request.amount !== null && request.amount !== undefined ? format(request.amount) : '—'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {dateLabel(request.createdAt)}
                        </Typography>
                      </Box>
                      <Button variant="outlined" size="small" onClick={() => openDetail(request.id)}>
                        Review
                      </Button>
                    </Stack>
                  </Stack>
                </Box>
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(selectedId)} onClose={closeDetail} fullWidth maxWidth="md">
        <DialogTitle sx={{ pr: 6 }}>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ flexWrap: 'wrap' }}>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              Approval Request
            </Typography>
            {activeRequest && <Chip size="small" label={activeRequest.status} color={STATUS_COLORS[activeRequest.status]} />}
            {activeRequest && <Chip size="small" label={SUBJECT_LABELS[activeRequest.subjectType]} variant="outlined" />}
            {activeRequest && <SlaChip slaState={activeRequest.slaState} elapsedHours={activeRequest.elapsedHours} slaHours={activeRequest.slaHours} />}
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          {detailLoading || !activeRequest ? (
            <Box sx={{ py: 5, display: 'flex', justifyContent: 'center' }}>
              <CircularProgress size={24} />
            </Box>
          ) : (
            <Stack spacing={2.25}>
              {errorMsg && <Alert severity="error">{errorMsg}</Alert>}

              <ProcessChevron request={activeRequest} />

              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  {activeRequest.summary}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Requested by {activeRequest.requestedBy?.name || '—'}
                  {activeRequest.requestedFor ? ` on behalf of ${activeRequest.requestedFor.name}` : ''} ·{' '}
                  {dateLabel(activeRequest.createdAt)}
                </Typography>
                <Stack direction="row" spacing={1} sx={{ mt: 1, flexWrap: 'wrap' }}>
                  {activeRequest.asset && <Chip size="small" label={`${activeRequest.asset.assetCode} · ${activeRequest.asset.name}`} />}
                  {activeRequest.amount !== null && activeRequest.amount !== undefined && (
                    <Chip size="small" label={format(activeRequest.amount)} />
                  )}
                  {activeRequest.policy && <Chip size="small" label={`Policy: ${activeRequest.policy.name}`} variant="outlined" />}
                </Stack>
              </Box>

              <Divider />

              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                  Approval Stages
                </Typography>
                <Stack spacing={1}>
                  {activeRequest.stages.map((stage) => (
                    <Box key={stage.id} sx={{ p: 1.5, borderRadius: 2, border: '1px solid #E2E8F0', bgcolor: '#FAFBFF' }}>
                      <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" sx={{ flexWrap: 'wrap' }}>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Avatar sx={{ width: 24, height: 24, fontSize: 12, bgcolor: '#3730A3' }}>{stage.sequence}</Avatar>
                          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                            {stage.name}
                          </Typography>
                          <Chip size="small" label={stage.status} color={STAGE_COLORS[stage.status]} />
                          <Chip size="small" label={stage.mode} variant="outlined" />
                        </Stack>
                        <Typography variant="caption" color="text.secondary">
                          {stage.approverRoles.join(' / ') || '—'} · {stage.approvalCount}/{stage.mode === 'ALL' ? stage.requiredApprovals : 1} ·{' '}
                          {dateLabel(stage.completedAt || stage.startedAt)}
                        </Typography>
                      </Stack>
                      {stage.decisions.length > 0 && (
                        <Stack spacing={0.5} sx={{ mt: 1 }}>
                          {stage.decisions.map((decision) => (
                            <Typography key={decision.id} variant="caption" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                              {decision.decision === 'APPROVE' ? (
                                <CheckCircle2 size={13} color="#16A34A" />
                              ) : (
                                <XCircle size={13} color="#DC2626" />
                              )}
                              <strong>{decision.actor?.name}</strong> {decision.decision === 'APPROVE' ? 'approved' : 'rejected'} ·{' '}
                              {dateLabel(decision.createdAt)}
                              {decision.comment ? ` · ${decision.comment}` : ''}
                            </Typography>
                          ))}
                        </Stack>
                      )}
                    </Box>
                  ))}
                </Stack>
              </Box>

              {activeRequest.canInspectReturn ? (
                <Box sx={{ p: 2, borderRadius: 2, border: '1px solid #BFDBFE', bgcolor: '#EFF6FF' }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, display: 'flex', alignItems: 'center', gap: 0.75, color: '#1E3A8A' }}>
                    <ClipboardCheck size={16} /> IT Return Physical Inspection
                  </Typography>
                  <Stack spacing={1.25}>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={inspectForm.coreAssetPresent}
                          onChange={(e) => setInspectForm({ ...inspectForm, coreAssetPresent: e.target.checked })}
                        />
                      }
                      label={
                        inspectForm.coreAssetPresent
                          ? 'Core asset physically returned'
                          : 'Core asset NOT returned (Mark LOST & log recovery claim)'
                      }
                    />
                    {inspectForm.coreAssetPresent && (
                      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                        <TextField
                          select
                          size="small"
                          label="Returned Condition"
                          value={inspectForm.condition}
                          onChange={(e) => setInspectForm({ ...inspectForm, condition: e.target.value })}
                          fullWidth
                        >
                          {['NEW', 'GOOD', 'FAIR', 'DAMAGED'].map((cond) => (
                            <MenuItem key={cond} value={cond}>
                              {cond}
                            </MenuItem>
                          ))}
                        </TextField>
                        <TextField
                          select
                          size="small"
                          label="Restock Location (optional)"
                          value={inspectForm.locationId}
                          onChange={(e) => setInspectForm({ ...inspectForm, locationId: e.target.value })}
                          fullWidth
                        >
                          <MenuItem value="">Keep existing location</MenuItem>
                          {locations.map((loc) => (
                            <MenuItem key={loc.id} value={loc.id}>
                              {loc.name}
                            </MenuItem>
                          ))}
                        </TextField>
                      </Stack>
                    )}
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                      <TextField
                        size="small"
                        label="Missing Accessories (comma-separated)"
                        placeholder="e.g. Charger, Laptop Bag"
                        value={inspectForm.missingAccessoriesText}
                        onChange={(e) => setInspectForm({ ...inspectForm, missingAccessoriesText: e.target.value })}
                        fullWidth
                      />
                      <TextField
                        size="small"
                        type="number"
                        label="Shortage / Damage Amount"
                        value={inspectForm.damageOrShortageAmount}
                        onChange={(e) => setInspectForm({ ...inspectForm, damageOrShortageAmount: e.target.value })}
                        fullWidth
                      />
                    </Stack>
                    <TextField
                      size="small"
                      label="Inspection Notes"
                      value={inspectForm.notes}
                      onChange={(e) => setInspectForm({ ...inspectForm, notes: e.target.value })}
                      multiline
                      minRows={2}
                      fullWidth
                    />
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <Button
                        variant="contained"
                        color={
                          !inspectForm.coreAssetPresent
                            ? 'error'
                            : inspectForm.missingAccessoriesText.trim() ||
                                Number(inspectForm.damageOrShortageAmount || 0) > 0 ||
                                inspectForm.condition === 'DAMAGED'
                              ? 'warning'
                              : 'primary'
                        }
                        startIcon={<ClipboardCheck size={16} />}
                        disabled={inspectReturnMutation.isPending}
                        onClick={() => {
                          const missingAccessories = inspectForm.missingAccessoriesText
                            .split(/[\n,]+/)
                            .map((s) => s.trim())
                            .filter(Boolean);
                          inspectReturnMutation.mutate({
                            id: activeRequest.id,
                            payload: {
                              coreAssetPresent: inspectForm.coreAssetPresent,
                              condition: inspectForm.condition,
                              locationId: inspectForm.locationId || null,
                              missingAccessories,
                              damageOrShortageAmount: Number(inspectForm.damageOrShortageAmount || 0),
                              notes: inspectForm.notes.trim() || null,
                            },
                          });
                        }}
                      >
                        {inspectReturnMutation.isPending
                          ? 'Recording...'
                          : !inspectForm.coreAssetPresent
                            ? 'Report Missing Asset & Create Claim'
                            : inspectForm.missingAccessoriesText.trim() ||
                                Number(inspectForm.damageOrShortageAmount || 0) > 0 ||
                                inspectForm.condition === 'DAMAGED'
                              ? 'Complete Return & Log Recovery Claim'
                              : 'Confirm Clean Return & Restock'}
                      </Button>
                    </Box>
                  </Stack>
                </Box>
              ) : (
                activeRequest.status === 'PENDING' && (
                  <Box sx={{ p: 2, borderRadius: 2, border: '1px dashed #C7D2FE', bgcolor: '#F8FAFF' }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                      Decision
                    </Typography>
                    {activeRequest.canDecide ? (
                      <Stack spacing={1.25}>
                        <TextField
                          label="Comment (optional)"
                          value={comment}
                          onChange={(event) => setComment(event.target.value)}
                          multiline
                          minRows={2}
                          fullWidth
                        />
                        <Stack direction="row" spacing={1} justifyContent="flex-end">
                          <Button
                            color="error"
                            variant="outlined"
                            startIcon={<XCircle size={16} />}
                            disabled={decideMutation.isPending}
                            onClick={() => decideMutation.mutate({ id: activeRequest.id, decision: 'REJECT', comment })}
                          >
                            Reject
                          </Button>
                          <Button
                            variant="contained"
                            startIcon={<CheckCircle2 size={16} />}
                            disabled={decideMutation.isPending}
                            onClick={() => decideMutation.mutate({ id: activeRequest.id, decision: 'APPROVE', comment })}
                          >
                            Approve
                          </Button>
                        </Stack>
                      </Stack>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        {activeRequest.decideBlockedReason || 'This stage is not awaiting your decision.'}
                      </Typography>
                    )}
                  </Box>
                )
              )}

              {activeRequest.canReceiveProcurement && (
                <Box sx={{ p: 2, borderRadius: 2, border: '1px solid #A7F3D0', bgcolor: '#ECFDF5' }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, display: 'flex', alignItems: 'center', gap: 0.75, color: '#065F46' }}>
                    <PackageCheck size={16} /> Finance Goods Receipt & Capitalization
                  </Typography>
                  <Stack spacing={1.25}>
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                      <TextField
                        size="small"
                        label="PO Number"
                        value={receiveForm.poNumber}
                        onChange={(e) => setReceiveForm({ ...receiveForm, poNumber: e.target.value })}
                        fullWidth
                      />
                      <TextField
                        size="small"
                        label="Invoice Number"
                        value={receiveForm.invoiceNumber}
                        onChange={(e) => setReceiveForm({ ...receiveForm, invoiceNumber: e.target.value })}
                        fullWidth
                      />
                    </Stack>
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                      <TextField
                        size="small"
                        type="number"
                        label="Actual Unit Cost (optional)"
                        value={receiveForm.actualUnitCost}
                        onChange={(e) => setReceiveForm({ ...receiveForm, actualUnitCost: e.target.value })}
                        fullWidth
                      />
                      <TextField
                        size="small"
                        select
                        label="Receiving Location"
                        value={receiveForm.locationId}
                        onChange={(e) => setReceiveForm({ ...receiveForm, locationId: e.target.value })}
                        fullWidth
                      >
                        <MenuItem value="">Use request location</MenuItem>
                        {locations.map((l) => (
                          <MenuItem key={l.id} value={l.id}>
                            {l.name}
                          </MenuItem>
                        ))}
                      </TextField>
                    </Stack>
                    <TextField
                      size="small"
                      label="Serial Numbers (comma or newline separated, optional)"
                      value={receiveForm.serialsText}
                      onChange={(e) => setReceiveForm({ ...receiveForm, serialsText: e.target.value })}
                      multiline
                      minRows={2}
                      fullWidth
                    />
                    <Stack direction="row" justifyContent="flex-end">
                      <Button
                        variant="contained"
                        color="success"
                        startIcon={<PackageCheck size={16} />}
                        disabled={receiveMutation.isPending}
                        onClick={() =>
                          receiveMutation.mutate({
                            id: activeRequest.id,
                            payload: {
                              poNumber: receiveForm.poNumber || null,
                              invoiceNumber: receiveForm.invoiceNumber || null,
                              actualUnitCost: receiveForm.actualUnitCost !== '' ? Number(receiveForm.actualUnitCost) : undefined,
                              locationId: receiveForm.locationId || null,
                              serialNumbers: receiveForm.serialsText
                                .split(/[\n,]+/)
                                .map((s) => s.trim())
                                .filter(Boolean),
                              notes: receiveForm.notes || null,
                            },
                          })
                        }
                      >
                        {receiveMutation.isPending ? 'Receiving...' : 'Receive & Create Stock Assets'}
                      </Button>
                    </Stack>
                  </Stack>
                </Box>
              )}

              {activeRequest.canProcessDisposal && (
                <Box sx={{ p: 2, borderRadius: 2, border: '1px solid #FECACA', bgcolor: '#FEF2F2' }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, display: 'flex', alignItems: 'center', gap: 0.75, color: '#991B1B' }}>
                    <Trash2 size={16} /> IT Disposal Execution
                  </Typography>
                  <Stack spacing={1.25}>
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                      <TextField
                        size="small"
                        label="Recycler / Buyer Vendor"
                        value={disposalForm.vendor}
                        onChange={(e) => setDisposalForm({ ...disposalForm, vendor: e.target.value })}
                        fullWidth
                      />
                      <TextField
                        size="small"
                        label="Wipe / Destruction Cert Ref"
                        value={disposalForm.certificateRef}
                        onChange={(e) => setDisposalForm({ ...disposalForm, certificateRef: e.target.value })}
                        fullWidth
                      />
                    </Stack>
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                      <TextField
                        size="small"
                        type="number"
                        label="Final Salvage Value (optional)"
                        value={disposalForm.salvageValue}
                        onChange={(e) => setDisposalForm({ ...disposalForm, salvageValue: e.target.value })}
                        fullWidth
                      />
                      <TextField
                        size="small"
                        label="Execution Notes"
                        value={disposalForm.notes}
                        onChange={(e) => setDisposalForm({ ...disposalForm, notes: e.target.value })}
                        fullWidth
                      />
                    </Stack>
                    <Stack direction="row" justifyContent="flex-end">
                      <Button
                        variant="contained"
                        color="error"
                        startIcon={<Trash2 size={16} />}
                        disabled={disposeExecMutation.isPending}
                        onClick={() =>
                          disposeExecMutation.mutate({
                            id: activeRequest.id,
                            payload: {
                              vendor: disposalForm.vendor || null,
                              certificateRef: disposalForm.certificateRef || null,
                              salvageValue: disposalForm.salvageValue !== '' ? Number(disposalForm.salvageValue) : undefined,
                              notes: disposalForm.notes || null,
                            },
                          })
                        }
                      >
                        {disposeExecMutation.isPending ? 'Processing...' : 'Complete Physical Disposal'}
                      </Button>
                    </Stack>
                  </Stack>
                </Box>
              )}

              {activeRequest.status === 'PENDING' && canCancelActive && (
                <Box sx={{ p: 2, borderRadius: 2, border: '1px solid #FEE2E2', bgcolor: '#FFF7F7' }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, display: 'flex', alignItems: 'center', gap: 0.75 }}>
                    <Ban size={15} /> Cancel Request
                  </Typography>
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                    <TextField
                      size="small"
                      label="Cancellation reason (optional)"
                      value={cancelReason}
                      onChange={(event) => setCancelReason(event.target.value)}
                      fullWidth
                    />
                    <Button
                      color="error"
                      variant="outlined"
                      disabled={cancelMutation.isPending}
                      onClick={() => cancelMutation.mutate({ id: activeRequest.id, reason: cancelReason })}
                    >
                      Cancel Request
                    </Button>
                  </Stack>
                </Box>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDetail}>Close</Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={Boolean(toastMsg)} autoHideDuration={3000} onClose={() => setToastMsg('')}>
        <Alert severity="success" onClose={() => setToastMsg('')}>
          {toastMsg}
        </Alert>
      </Snackbar>
    </Box>
  );
}
