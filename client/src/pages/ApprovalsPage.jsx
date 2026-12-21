import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Avatar,
  Button,
  Divider,
  Flex,
  Input,
  Modal,
  Select,
  Spin,
  Switch,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import { CheckCircle2, XCircle, Clock3, Inbox, FileText, Layers, Ban, PackageCheck, Trash2, ClipboardCheck, Search, ShoppingCart, Wrench } from 'lucide-react';
import api from '../services/api';
import { EmptyState, PageHeader, Section, StatCard, StatGrid, StatusChip } from '../components/ui';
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

const SUBJECT_META = {
  RETURN: { icon: PackageCheck, color: '#0891B2' },
  REPAIR: { icon: Wrench, color: '#D97706' },
  PROCUREMENT: { icon: ShoppingCart, color: '#4F46E5' },
  DISPOSAL: { icon: Trash2, color: '#DC2626' },
};

function dateLabel(value) {
  if (!value) return '-';
  return new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

const PANEL = { padding: 16, borderRadius: 14 };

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
      message.success(variables.decision === 'APPROVE' ? 'Approval recorded' : 'Request rejected');
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Unable to record decision'),
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }) => api.post(`/approvals/${id}/cancel`, { reason }),
    onSuccess: (_data, variables) => {
      refresh(variables.id);
      setCancelReason('');
      setErrorMsg('');
      message.success('Approval request cancelled');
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
      message.success(`Received into stock: ${codes || 'Assets created'}`);
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Unable to receive procurement'),
  });

  const disposeExecMutation = useMutation({
    mutationFn: ({ id, payload }) => api.post(`/approvals/${id}/process-disposal`, payload),
    onSuccess: (res, variables) => {
      refresh(variables.id);
      setDisposalForm({ vendor: '', certificateRef: '', salvageValue: '', notes: '' });
      setErrorMsg('');
      message.success(`Disposal completed for ${res.data?.asset?.assetCode || 'asset'}`);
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
      message.success(
        hasClaim
          ? `Return inspected & recovery claim logged for ${res.data?.asset?.assetCode || 'asset'}`
          : `Clean return completed for ${res.data?.asset?.assetCode || 'asset'}`
      );
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Unable to complete return inspection'),
  });

  const requests = listData?.requests || [];
  const pendingInView = requests.filter((request) => request.status === 'PENDING').length;
  const decidedInView = requests.filter((request) => ['APPROVED', 'EXECUTED', 'REJECTED'].includes(request.status)).length;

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

  const inspectHasIssue = inspectForm.missingAccessoriesText.trim() ||
    Number(inspectForm.damageOrShortageAmount || 0) > 0 ||
    inspectForm.condition === 'DAMAGED';

  return (
    <Flex vertical gap={20}>
      <PageHeader
        eyebrow="Workflow"
        title="Approvals"
        subtitle="Multi-level control for returns, repairs, procurement, and disposals."
        actions={<Tag icon={<Clock3 size={14} />} color={pendingCount ? 'warning' : 'default'} bordered>{`${pendingCount} awaiting you`}</Tag>}
      />

      <StatGrid min={200}>
        <StatCard icon={Inbox} label="Awaiting you" value={String(pendingCount)} sub="Across all workflows" />
        <StatCard icon={Layers} label="In this view" value={String(requests.length)} sub="Matching current filters" color="#0891B2" />
        <StatCard icon={Clock3} label="Open in view" value={String(pendingInView)} sub="Pending a decision" color="#D97706" />
        <StatCard icon={CheckCircle2} label="Decided in view" value={String(decidedInView)} sub="Approved, rejected or executed" color="#059669" />
      </StatGrid>

      <Section flush>
        <Tabs
          activeKey={scope}
          onChange={(value) => {
            setScope(value);
            setStatus('');
          }}
          style={{ padding: '0 16px' }}
          items={scopeTabs.map((tab) => {
            const Icon = tab.icon;
            return { key: tab.value, label: <Flex align="center" gap={6}><Icon size={15} />{tab.label}</Flex> };
          })}
        />

        <div style={{ padding: 16 }}>
          <Flex gap={12} wrap="wrap" style={{ marginBottom: 16 }}>
            <Input
              size="small"
              placeholder="Search summary, asset, or person"
              prefix={<Search size={15} color="#64748B" />}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              style={{ flex: 1, minWidth: 220 }}
            />
            {scope !== 'inbox' && (
              <Select
                size="small"
                value={status}
                onChange={setStatus}
                style={{ minWidth: 170 }}
                options={[
                  { value: '', label: 'All statuses' },
                  ...['PENDING', 'APPROVED', 'EXECUTED', 'REJECTED', 'CANCELLED'].map((value) => ({ value, label: value })),
                ]}
              />
            )}
            <Select
              size="small"
              value={subjectType}
              onChange={setSubjectType}
              style={{ minWidth: 160 }}
              options={[
                { value: '', label: 'All types' },
                ...Object.entries(SUBJECT_LABELS).map(([value, label]) => ({ value, label })),
              ]}
            />
          </Flex>

          {isLoading ? (
            <Flex justify="center" style={{ padding: '48px 0' }}>
              <Spin />
            </Flex>
          ) : requests.length === 0 ? (
            <EmptyState
              icon={Inbox}
              title="Nothing waiting here"
              message={scope === 'inbox'
                ? 'When a request reaches a stage you can approve, it will appear here.'
                : 'No approval requests match the current filters.'}
            />
          ) : (
            <Flex vertical gap={10}>
              {requests.map((request) => {
                const subject = SUBJECT_META[request.subjectType] || { icon: FileText, color: '#64748B' };
                const SubjectIcon = subject.icon;
                const stagePct = request.stages?.length
                  ? Math.round(((request.currentStage?.sequence || request.stages.length) / request.stages.length) * 100)
                  : request.status === 'PENDING' ? 0 : 100;
                const requesterInitial = request.requestedBy?.name?.charAt(0) || '?';
                return (
                  <div
                    key={request.id}
                    className="af-hover-card"
                    style={{ padding: 16, border: '1px solid #EEF1F6', borderRadius: 14, background: '#FFFFFF' }}
                  >
                    <Flex gap={14} align="flex-start" wrap>
                      <div
                        style={{
                          width: 42,
                          height: 42,
                          borderRadius: 12,
                          background: `linear-gradient(140deg, ${subject.color}1F 0%, ${subject.color}0A 100%)`,
                          border: `1px solid ${subject.color}24`,
                          color: subject.color,
                          display: 'grid',
                          placeItems: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <SubjectIcon size={19} />
                      </div>

                      <div style={{ flex: 1, minWidth: 220 }}>
                        <Flex gap={8} align="center" wrap style={{ marginBottom: 6 }}>
                          <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: subject.color }}>
                            {SUBJECT_LABELS[request.subjectType]}
                          </span>
                          <StatusChip status={request.status} />
                          <SlaChip slaState={request.slaState} elapsedHours={request.elapsedHours} slaHours={request.slaHours} />
                          {request.currentStage && (
                            <Tag style={{ background: '#EEF2FF', color: '#3730A3', borderColor: '#C7D2FE' }}>
                              {`Stage ${request.currentStage.sequence}/${request.stages?.length || '?'}`}
                            </Tag>
                          )}
                        </Flex>
                        <Typography.Text strong style={{ display: 'block', fontSize: 14.5 }}>{request.summary}</Typography.Text>
                        <Flex gap={14} align="center" wrap style={{ marginTop: 4 }}>
                          {request.asset && (
                            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                              {`${request.asset.assetCode} · ${request.asset.name}`}
                            </Typography.Text>
                          )}
                          <Flex align="center" gap={6}>
                            <Avatar size={18} style={{ background: '#E0E7FF', color: '#3730A3', fontSize: 10, fontWeight: 700 }}>
                              {requesterInitial}
                            </Avatar>
                            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                              {request.requestedBy?.name || '-'}
                              {request.requestedFor ? ` for ${request.requestedFor.name}` : ''}
                            </Typography.Text>
                          </Flex>
                        </Flex>
                        {request.currentStage && (
                          <div style={{ maxWidth: 420, marginTop: 10 }}>
                            <Flex justify="space-between" style={{ fontSize: 11, color: '#94A3B8', fontWeight: 600 }}>
                              <span>{request.currentStage.name}</span>
                              <span>{`${(request.currentStage.approverRoles || []).join(' / ') || '-'} · ${stagePct}%`}</span>
                            </Flex>
                            <div style={{ height: 5, borderRadius: 999, background: '#F1F5F9', overflow: 'hidden', marginTop: 4 }}>
                              <div style={{ width: `${stagePct}%`, height: '100%', borderRadius: 999, background: 'linear-gradient(90deg, #6366F1, #8B5CF6)' }} />
                            </div>
                          </div>
                        )}
                      </div>

                      <Flex vertical align="flex-end" gap={6} style={{ minWidth: 130 }}>
                        <Typography.Text strong style={{ fontSize: 14 }}>
                          {request.amount !== null && request.amount !== undefined ? format(request.amount) : 'No cost'}
                        </Typography.Text>
                        <Typography.Text type="secondary" style={{ fontSize: 11.5 }}>{dateLabel(request.createdAt)}</Typography.Text>
                        <Button size="small" onClick={() => openDetail(request.id)}>Review</Button>
                      </Flex>
                    </Flex>
                  </div>
                );
              })}
            </Flex>
          )}
        </div>
      </Section>

      <Modal
        open={Boolean(selectedId)}
        onCancel={closeDetail}
        width={760}
        title={
          <Flex gap={8} align="center" wrap="wrap">
            <Typography.Text strong style={{ fontSize: 16 }}>Approval Request</Typography.Text>
            {activeRequest && <StatusChip status={activeRequest.status} />}
            {activeRequest && <Tag bordered>{SUBJECT_LABELS[activeRequest.subjectType]}</Tag>}
            {activeRequest && <SlaChip slaState={activeRequest.slaState} elapsedHours={activeRequest.elapsedHours} slaHours={activeRequest.slaHours} />}
          </Flex>
        }
        footer={<Button onClick={closeDetail}>Close</Button>}
      >
        {detailLoading || !activeRequest ? (
          <Flex justify="center" style={{ padding: '40px 0' }}>
            <Spin />
          </Flex>
        ) : (
          <Flex vertical gap={18}>
            {errorMsg && <Alert type="error" showIcon message={errorMsg} />}

            <ProcessChevron request={activeRequest} />

            <div>
              <Typography.Text strong style={{ display: 'block', fontSize: 16 }}>{activeRequest.summary}</Typography.Text>
              <Typography.Text type="secondary" style={{ display: 'block', fontSize: 13 }}>
                Requested by {activeRequest.requestedBy?.name || '-'}
                {activeRequest.requestedFor ? ` on behalf of ${activeRequest.requestedFor.name}` : ''} ·{' '}
                {dateLabel(activeRequest.createdAt)}
              </Typography.Text>
              <Flex gap={8} wrap="wrap" style={{ marginTop: 8 }}>
                {activeRequest.asset && <Tag>{`${activeRequest.asset.assetCode} · ${activeRequest.asset.name}`}</Tag>}
                {activeRequest.amount !== null && activeRequest.amount !== undefined && <Tag>{format(activeRequest.amount)}</Tag>}
                {activeRequest.policy && <Tag bordered>{`Policy: ${activeRequest.policy.name}`}</Tag>}
              </Flex>
            </div>

            <Divider style={{ margin: 0 }} />

            <div>
              <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>Approval Stages</Typography.Text>
              <Flex vertical gap={8}>
                {(activeRequest.stages || []).map((stage) => (
                  <div key={stage.id} style={{ ...PANEL, border: '1px solid #EEF1F6', background: '#FAFBFF' }}>
                    <Flex gap={8} align="center" justify="space-between" wrap="wrap">
                      <Flex gap={8} align="center" wrap="wrap">
                        <Avatar size={24} style={{ background: '#3730A3', fontSize: 12 }}>{stage.sequence}</Avatar>
                        <Typography.Text strong>{stage.name}</Typography.Text>
                        <StatusChip status={stage.status} />
                        <Tag bordered>{stage.mode}</Tag>
                      </Flex>
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        {`${(stage.approverRoles || []).join(' / ') || '-'} · ${stage.approvalCount}/${stage.mode === 'ALL' ? stage.requiredApprovals : 1} · ${dateLabel(stage.completedAt || stage.startedAt)}`}
                      </Typography.Text>
                    </Flex>
                    {(stage.decisions || []).length > 0 && (
                      <Flex vertical gap={4} style={{ marginTop: 8 }}>
                        {(stage.decisions || []).map((decision) => (
                          <Typography.Text key={decision.id} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12 }}>
                            {decision.decision === 'APPROVE'
                              ? <CheckCircle2 size={13} color="#16A34A" />
                              : <XCircle size={13} color="#DC2626" />}
                            <strong>{decision.actor?.name}</strong> {decision.decision === 'APPROVE' ? 'approved' : 'rejected'} ·{' '}
                            {dateLabel(decision.createdAt)}
                            {decision.comment ? ` · ${decision.comment}` : ''}
                          </Typography.Text>
                        ))}
                      </Flex>
                    )}
                  </div>
                ))}
              </Flex>
            </div>

            {activeRequest.canInspectReturn ? (
              <div style={{ ...PANEL, border: '1px solid #BFDBFE', background: '#EFF6FF' }}>
                <Flex align="center" gap={6} style={{ marginBottom: 8, color: '#1E3A8A' }}>
                  <ClipboardCheck size={16} />
                  <Typography.Text strong style={{ color: '#1E3A8A' }}>IT Return Physical Inspection</Typography.Text>
                </Flex>
                <Flex vertical gap={12}>
                  <Flex align="center" gap={8}>
                    <Switch
                      checked={inspectForm.coreAssetPresent}
                      onChange={(checked) => setInspectForm({ ...inspectForm, coreAssetPresent: checked })}
                    />
                    <Typography.Text style={{ fontSize: 13 }}>
                      {inspectForm.coreAssetPresent
                        ? 'Core asset physically returned'
                        : 'Core asset NOT returned (Mark LOST & log recovery claim)'}
                    </Typography.Text>
                  </Flex>
                  {inspectForm.coreAssetPresent && (
                    <Flex gap={12} wrap="wrap">
                      <Select
                        size="small"
                        value={inspectForm.condition}
                        onChange={(v) => setInspectForm({ ...inspectForm, condition: v })}
                        style={{ flex: 1, minWidth: 160 }}
                        options={['NEW', 'GOOD', 'FAIR', 'DAMAGED'].map((cond) => ({ value: cond, label: `Condition: ${cond}` }))}
                      />
                      <Select
                        size="small"
                        value={inspectForm.locationId}
                        onChange={(v) => setInspectForm({ ...inspectForm, locationId: v })}
                        style={{ flex: 1, minWidth: 160 }}
                        options={[{ value: '', label: 'Keep existing location' }, ...locations.map((loc) => ({ value: loc.id, label: loc.name }))]}
                      />
                    </Flex>
                  )}
                  <Flex gap={12} wrap="wrap">
                    <Input
                      size="small"
                      placeholder="Missing accessories (comma-separated)"
                      value={inspectForm.missingAccessoriesText}
                      onChange={(e) => setInspectForm({ ...inspectForm, missingAccessoriesText: e.target.value })}
                      style={{ flex: 1, minWidth: 180 }}
                    />
                    <Input
                      size="small"
                      type="number"
                      placeholder="Shortage / damage amount"
                      value={inspectForm.damageOrShortageAmount}
                      onChange={(e) => setInspectForm({ ...inspectForm, damageOrShortageAmount: e.target.value })}
                      style={{ flex: 1, minWidth: 160 }}
                    />
                  </Flex>
                  <Input.TextArea
                    size="small"
                    placeholder="Inspection notes"
                    value={inspectForm.notes}
                    onChange={(e) => setInspectForm({ ...inspectForm, notes: e.target.value })}
                    autoSize={{ minRows: 2 }}
                  />
                  <Flex justify="flex-end">
                    <Button
                      type="primary"
                      danger={!inspectForm.coreAssetPresent}
                      icon={<ClipboardCheck size={16} />}
                      loading={inspectReturnMutation.isPending}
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
                          : inspectHasIssue
                            ? 'Complete Return & Log Recovery Claim'
                            : 'Confirm Clean Return & Restock'}
                    </Button>
                  </Flex>
                </Flex>
              </div>
            ) : (
              activeRequest.status === 'PENDING' && (
                <div style={{ ...PANEL, border: '1px dashed #C7D2FE', background: '#F8FAFF' }}>
                  <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>Decision</Typography.Text>
                  {activeRequest.canDecide ? (
                    <Flex vertical gap={12}>
                      <Input.TextArea
                        placeholder="Comment (optional)"
                        value={comment}
                        onChange={(event) => setComment(event.target.value)}
                        autoSize={{ minRows: 2 }}
                      />
                      <Flex gap={8} justify="flex-end">
                        <Button
                          danger
                          icon={<XCircle size={16} />}
                          disabled={decideMutation.isPending}
                          onClick={() => decideMutation.mutate({ id: activeRequest.id, decision: 'REJECT', comment })}
                        >
                          Reject
                        </Button>
                        <Button
                          type="primary"
                          icon={<CheckCircle2 size={16} />}
                          disabled={decideMutation.isPending}
                          onClick={() => decideMutation.mutate({ id: activeRequest.id, decision: 'APPROVE', comment })}
                        >
                          Approve
                        </Button>
                      </Flex>
                    </Flex>
                  ) : (
                    <Typography.Text type="secondary">
                      {activeRequest.decideBlockedReason || 'This stage is not awaiting your decision.'}
                    </Typography.Text>
                  )}
                </div>
              )
            )}

            {activeRequest.canReceiveProcurement && (
              <div style={{ ...PANEL, border: '1px solid #A7F3D0', background: '#ECFDF5' }}>
                <Flex align="center" gap={6} style={{ marginBottom: 8 }}>
                  <PackageCheck size={16} color="#065F46" />
                  <Typography.Text strong style={{ color: '#065F46' }}>Finance Goods Receipt & Capitalization</Typography.Text>
                </Flex>
                <Flex vertical gap={12}>
                  <Flex gap={12} wrap="wrap">
                    <Input size="small" placeholder="PO Number" value={receiveForm.poNumber} onChange={(e) => setReceiveForm({ ...receiveForm, poNumber: e.target.value })} style={{ flex: 1, minWidth: 160 }} />
                    <Input size="small" placeholder="Invoice Number" value={receiveForm.invoiceNumber} onChange={(e) => setReceiveForm({ ...receiveForm, invoiceNumber: e.target.value })} style={{ flex: 1, minWidth: 160 }} />
                  </Flex>
                  <Flex gap={12} wrap="wrap">
                    <Input size="small" type="number" placeholder="Actual unit cost (optional)" value={receiveForm.actualUnitCost} onChange={(e) => setReceiveForm({ ...receiveForm, actualUnitCost: e.target.value })} style={{ flex: 1, minWidth: 160 }} />
                    <Select
                      size="small"
                      value={receiveForm.locationId}
                      onChange={(v) => setReceiveForm({ ...receiveForm, locationId: v })}
                      style={{ flex: 1, minWidth: 160 }}
                      options={[{ value: '', label: 'Use request location' }, ...locations.map((l) => ({ value: l.id, label: l.name }))]}
                    />
                  </Flex>
                  <Input.TextArea
                    size="small"
                    placeholder="Serial numbers (comma or newline separated, optional)"
                    value={receiveForm.serialsText}
                    onChange={(e) => setReceiveForm({ ...receiveForm, serialsText: e.target.value })}
                    autoSize={{ minRows: 2 }}
                  />
                  <Flex justify="flex-end">
                    <Button
                      type="primary"
                      icon={<PackageCheck size={16} />}
                      loading={receiveMutation.isPending}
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
                  </Flex>
                </Flex>
              </div>
            )}

            {activeRequest.canProcessDisposal && (
              <div style={{ ...PANEL, border: '1px solid #FECACA', background: '#FEF2F2' }}>
                <Flex align="center" gap={6} style={{ marginBottom: 8 }}>
                  <Trash2 size={16} color="#991B1B" />
                  <Typography.Text strong style={{ color: '#991B1B' }}>IT Disposal Execution</Typography.Text>
                </Flex>
                <Flex vertical gap={12}>
                  <Flex gap={12} wrap="wrap">
                    <Input size="small" placeholder="Recycler / Buyer Vendor" value={disposalForm.vendor} onChange={(e) => setDisposalForm({ ...disposalForm, vendor: e.target.value })} style={{ flex: 1, minWidth: 160 }} />
                    <Input size="small" placeholder="Wipe / Destruction Cert Ref" value={disposalForm.certificateRef} onChange={(e) => setDisposalForm({ ...disposalForm, certificateRef: e.target.value })} style={{ flex: 1, minWidth: 160 }} />
                  </Flex>
                  <Flex gap={12} wrap="wrap">
                    <Input size="small" type="number" placeholder="Final salvage value (optional)" value={disposalForm.salvageValue} onChange={(e) => setDisposalForm({ ...disposalForm, salvageValue: e.target.value })} style={{ flex: 1, minWidth: 160 }} />
                    <Input size="small" placeholder="Execution notes" value={disposalForm.notes} onChange={(e) => setDisposalForm({ ...disposalForm, notes: e.target.value })} style={{ flex: 1, minWidth: 160 }} />
                  </Flex>
                  <Flex justify="flex-end">
                    <Button
                      danger
                      type="primary"
                      icon={<Trash2 size={16} />}
                      loading={disposeExecMutation.isPending}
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
                  </Flex>
                </Flex>
              </div>
            )}

            {activeRequest.status === 'PENDING' && canCancelActive && (
              <div style={{ ...PANEL, border: '1px solid #FEE2E2', background: '#FFF7F7' }}>
                <Flex align="center" gap={6} style={{ marginBottom: 8 }}>
                  <Ban size={15} />
                  <Typography.Text strong>Cancel Request</Typography.Text>
                </Flex>
                <Flex gap={8} wrap="wrap">
                  <Input
                    size="small"
                    placeholder="Cancellation reason (optional)"
                    value={cancelReason}
                    onChange={(event) => setCancelReason(event.target.value)}
                    style={{ flex: 1, minWidth: 200 }}
                  />
                  <Button
                    danger
                    disabled={cancelMutation.isPending}
                    onClick={() => cancelMutation.mutate({ id: activeRequest.id, reason: cancelReason })}
                  >
                    Cancel Request
                  </Button>
                </Flex>
              </div>
            )}
          </Flex>
        )}
      </Modal>
    </Flex>
  );
}
