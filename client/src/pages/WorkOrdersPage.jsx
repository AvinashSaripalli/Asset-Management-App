import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Checkbox,
  Col,
  Divider,
  Flex,
  Grid,
  Input,
  Modal,
  Row,
  Select,
  Tag,
  Typography,
  message,
} from 'antd';
import { AlertTriangle, Clock3, Plus, RefreshCw, Wrench } from 'lucide-react';
import api from '../services/api';
import { DataTable, EmptyState, PageHeader, SavedViewsBar, Section, StatCard, StatGrid, StatusChip, TablePager } from '../components/ui';
import { fmtDate, fmtDateTime } from '../utils/format';
import useSavedViews from '../hooks/useSavedViews';
import useClientPagination from '../hooks/useClientPagination';

const STATUS = ['OPEN', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'CANCELLED'];
const PRIORITY = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const PRIORITY_COLORS = { LOW: 'default', MEDIUM: 'blue', HIGH: 'warning', CRITICAL: 'red' };

const PRIORITY_TAG = (priority) => <Tag color={PRIORITY_COLORS[priority] || 'default'} bordered>{priority}</Tag>;

export default function WorkOrdersPage() {
  const qc = useQueryClient();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.lg;
  const [err, setErr] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [viewId, setViewId] = useState('');
  const [woModalOpen, setWoModalOpen] = useState(false);
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [filters, setFilters] = useState({ status: '', assignedToId: '', overdue: false, mine: false });
  const { views, saveView, removeView } = useSavedViews('assetflow.workorders.views');
  const [woForm, setWoForm] = useState({ assetId: '', title: '', priority: 'MEDIUM', type: 'CORRECTIVE', dueDate: '', assignedToId: '', repairTicketId: '', laborCost: 0, partsCost: 0, downtimeMinutes: 0, description: '' });
  const [planForm, setPlanForm] = useState({ assetId: '', name: '', frequencyDays: 30, nextDueAt: '', priority: 'MEDIUM', checklist: '' });

  const { data: meData } = useQuery({ queryKey: ['me'], queryFn: async () => (await api.get('/auth/me')).data });
  const me = meData?.user || meData;
  const { data: assetsData } = useQuery({ queryKey: ['assets', 'wo'], queryFn: async () => (await api.get('/assets', { params: { limit: 100 } })).data });
  const assets = assetsData?.items || [];
  const { data: usersData } = useQuery({ queryKey: ['users', 'wo'], queryFn: async () => (await api.get('/users', { params: { status: 'ACTIVE' } })).data });
  const users = usersData?.users || usersData?.items || [];
  const { data: repairsData } = useQuery({ queryKey: ['repairs', 'wo'], queryFn: async () => (await api.get('/repairs')).data });
  const repairs = repairsData?.tickets || [];

  const woParams = {
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.assignedToId ? { assignedToId: filters.assignedToId } : {}),
    ...(filters.mine && me?.id ? { assignedToId: me.id } : {}),
    ...(filters.overdue ? { overdue: 'true' } : {}),
  };
  const { data: woData, isLoading: woLoading } = useQuery({ queryKey: ['work-orders', woParams], queryFn: async () => (await api.get('/work-orders', { params: woParams })).data });
  const workOrders = woData?.items || [];
  const statusCounts = woData?.statusCounts || {};
  const overdueCount = woData?.overdueCount || 0;
  const { paged: pagedWos, count: woCount, page: woPage, pageSize: woPageSize, setPage: setWoPage, setPageSize: setWoPageSize } = useClientPagination(workOrders, 10);

  const setFilter = (patch) => {
    setFilters((f) => ({ ...f, ...patch }));
    setViewId('');
  };

  const applyView = (id) => {
    setViewId(id);
    const v = views.find((x) => x.id === id);
    if (!v) {
      setFilters({ status: '', assignedToId: '', overdue: false, mine: false });
      return;
    }
    const f = v.filters || {};
    setFilters({ status: f.status || '', assignedToId: f.assignedToId || '', overdue: Boolean(f.overdue), mine: Boolean(f.mine) });
  };

  const handleSaveView = (name) => {
    const id = saveView(name, filters);
    setViewId(id);
    message.success(`View "${name}" saved`);
  };

  const handleDeleteView = (id) => {
    const v = views.find((x) => x.id === id);
    removeView(id);
    setViewId('');
    message.success(v ? `View "${v.name}" deleted` : 'View deleted');
  };

  const { data: plansData } = useQuery({ queryKey: ['maintenance-plans'], queryFn: async () => (await api.get('/work-orders/plans')).data });
  const plans = plansData?.plans || [];

  const { data: detail } = useQuery({
    queryKey: ['work-order', selectedId],
    queryFn: async () => (await api.get(`/work-orders/${selectedId}`)).data.workOrder,
    enabled: Boolean(selectedId),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['work-orders'] });
    qc.invalidateQueries({ queryKey: ['work-order', selectedId] });
    qc.invalidateQueries({ queryKey: ['maintenance-plans'] });
  };

  const onErr = (e, fallback) => setErr(e.response?.data?.message || fallback);

  const createWo = useMutation({
    mutationFn: (payload) => api.post('/work-orders', payload),
    onSuccess: (res) => {
      invalidate();
      setSelectedId(res.data.workOrder.id);
      setWoModalOpen(false);
      setWoForm({ assetId: '', title: '', priority: 'MEDIUM', type: 'CORRECTIVE', dueDate: '', assignedToId: '', repairTicketId: '', laborCost: 0, partsCost: 0, downtimeMinutes: 0, description: '' });
      message.success('Work order created');
    },
    onError: (e) => onErr(e, 'Failed to create work order'),
  });
  const updateWo = useMutation({
    mutationFn: ({ id, payload }) => api.put(`/work-orders/${id}`, payload),
    onSuccess: () => { invalidate(); message.success('Work order updated'); },
    onError: (e) => onErr(e, 'Failed to update work order'),
  });
  const toggleTask = useMutation({
    mutationFn: ({ workOrderId, taskId, isCompleted }) => api.patch(`/work-orders/${workOrderId}/tasks/${taskId}`, { isCompleted }),
    onSuccess: () => invalidate(),
    onError: (e) => onErr(e, 'Failed to update task'),
  });
  const createPlan = useMutation({
    mutationFn: (payload) => api.post('/work-orders/plans', payload),
    onSuccess: () => { invalidate(); setPlanModalOpen(false); setPlanForm({ assetId: '', name: '', frequencyDays: 30, nextDueAt: '', priority: 'MEDIUM', checklist: '' }); message.success('Maintenance plan created'); },
    onError: (e) => onErr(e, 'Failed to create plan'),
  });
  const generateDue = useMutation({
    mutationFn: () => api.post('/work-orders/generate-due'),
    onSuccess: (res) => { invalidate(); message.success(`Generated ${res.data.created} work order(s)`); },
    onError: (e) => onErr(e, 'Failed to generate work orders'),
  });
  const togglePlan = useMutation({
    mutationFn: ({ id, isActive }) => api.put(`/work-orders/plans/${id}`, { isActive }),
    onSuccess: () => { invalidate(); message.success('Plan updated'); },
    onError: (e) => onErr(e, 'Failed to update plan'),
  });

  const listColumns = [
    {
      key: 'title', label: 'Work order',
      render: (wo) => (
        <div style={{ minWidth: 0 }}>
          <Typography.Text strong style={{ display: 'block', lineHeight: 1.3 }}>{wo.asset?.assetCode ? `${wo.asset.assetCode} - ` : ''}{wo.title}</Typography.Text>
          <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
            {wo.type} • {wo.assignedTo?.name || 'Unassigned'} • {fmtDate(wo.createdAt)}
          </Typography.Text>
        </div>
      ),
    },
    { key: 'priority', label: 'Priority', width: 110, render: (wo) => PRIORITY_TAG(wo.priority) },
    { key: 'status', label: 'Status', width: 130, render: (wo) => <StatusChip status={wo.status} /> },
    {
      key: 'dueDate', label: 'Due', width: 110,
      render: (wo) => (wo.dueDate
        ? <Typography.Text type={new Date(wo.dueDate) < new Date() && !['COMPLETED', 'CANCELLED'].includes(wo.status) ? 'danger' : undefined}>{fmtDate(wo.dueDate)}</Typography.Text>
        : '-'),
    },
  ];

  const filterChip = (key, label, color) => (
    <Tag.CheckableTag key={key} checked={filters.status === key} onChange={() => setFilter({ status: filters.status === key ? '' : key })} style={{ padding: '4px 10px' }}>
      {label}
    </Tag.CheckableTag>
  );

  return (
    <Flex vertical gap={20}>
      <PageHeader
        eyebrow="Maintenance"
        title="Work Orders & Preventive Maintenance"
        subtitle="Corrective work, PM plans, checklists and technician assignments."
        actions={
          <Flex gap={8} wrap="wrap">
            <Button icon={<Plus size={16} />} onClick={() => setWoModalOpen(true)}>New Work Order</Button>
            <Button icon={<Plus size={16} />} onClick={() => setPlanModalOpen(true)}>New PM Plan</Button>
            <Button type="primary" icon={<RefreshCw size={16} />} loading={generateDue.isPending} onClick={() => generateDue.mutate()}>
              {generateDue.isPending ? 'Generating...' : 'Generate Due PM'}
            </Button>
          </Flex>
        }
      />

      {err && <Alert type="error" showIcon closable message={err} onClose={() => setErr('')} />}

      <StatGrid min={200}>
        <StatCard icon={Wrench} label="Open" value={String(statusCounts.OPEN || 0)} sub="Awaiting work" />
        <StatCard icon={RefreshCw} label="In progress" value={String(statusCounts.IN_PROGRESS || 0)} sub="Being worked on" color="#0891B2" />
        <StatCard icon={Clock3} label="On hold" value={String(statusCounts.ON_HOLD || 0)} sub="Blocked / waiting" color="#D97706" />
        <StatCard icon={AlertTriangle} label="Overdue" value={String(overdueCount)} sub="Past due date" color="#DC2626" />
      </StatGrid>

      <Flex gap={8} wrap="wrap" align="center">
        {filterChip('OPEN', `Open ${statusCounts.OPEN || 0}`)}
        {filterChip('IN_PROGRESS', `In Progress ${statusCounts.IN_PROGRESS || 0}`)}
        {filterChip('ON_HOLD', `On Hold ${statusCounts.ON_HOLD || 0}`)}
        {filterChip('COMPLETED', `Completed ${statusCounts.COMPLETED || 0}`)}
        <Tag.CheckableTag checked={filters.overdue} onChange={() => setFilter({ overdue: !filters.overdue })} style={{ padding: '4px 10px' }}>
          {`Overdue ${overdueCount}`}
        </Tag.CheckableTag>
        <Tag.CheckableTag checked={filters.mine} onChange={() => setFilter({ mine: !filters.mine, assignedToId: '' })} style={{ padding: '4px 10px' }}>
          My work
        </Tag.CheckableTag>
        <Select
          value={filters.mine ? '' : filters.assignedToId}
          onChange={(v) => setFilter({ assignedToId: v, mine: false })}
          style={{ minWidth: 180 }}
          options={[{ value: '', label: 'All assignees' }, ...users.map((u) => ({ value: u.id, label: u.name }))]}
        />
        <SavedViewsBar
          views={views}
          viewId={viewId}
          onApply={applyView}
          onSave={handleSaveView}
          onDelete={handleDeleteView}
          allLabel="All work orders"
        />
      </Flex>

      <Row gutter={[16, 16]} align="top">
        <Col xs={24} lg={10}>
          <Flex vertical gap={16}>
            <Section
              title={`Preventive Maintenance Plans (${plans.length})`}
              action={<Button size="small" icon={<Plus size={14} />} onClick={() => setPlanModalOpen(true)}>New Plan</Button>}
            >
              <Flex vertical gap={8}>
                {plans.map((p) => (
                  <div key={p.id} className="af-hover-card" style={{ padding: 12, border: '1px solid #EEF1F6', borderRadius: 12, background: '#FFFFFF' }}>
                    <Flex justify="space-between" align="center" gap={8}>
                      <div style={{ minWidth: 0 }}>
                        <Typography.Text strong style={{ display: 'block', fontSize: 14 }}>{p.asset?.assetCode} - {p.name}</Typography.Text>
                        <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                          {`${p.frequencyDays}d • next ${fmtDate(p.nextDueAt)} • ${p._count?.workOrders || 0} WOs`}
                        </Typography.Text>
                      </div>
                      <Flex gap={8} align="center">
                        <Tag color={p.isActive ? 'success' : 'default'} bordered>{p.isActive ? 'Active' : 'Disabled'}</Tag>
                        <Button size="small" onClick={() => togglePlan.mutate({ id: p.id, isActive: !p.isActive })}>{p.isActive ? 'Disable' : 'Enable'}</Button>
                      </Flex>
                    </Flex>
                  </div>
                ))}
                {plans.length === 0 && (
                  <EmptyState
                    icon={RefreshCw}
                    title="No maintenance plans"
                    message="Create a plan to auto-generate preventive work orders on schedule."
                    action={<Button size="small" type="primary" icon={<Plus size={14} />} onClick={() => setPlanModalOpen(true)}>Create plan</Button>}
                  />
                )}
              </Flex>
            </Section>
          </Flex>
        </Col>

        <Col xs={24} lg={14}>
          <Flex vertical gap={16}>
            <Section title={`Work Orders (${workOrders.length})`}>
              {isMobile ? (
                <Flex vertical gap={10}>
                  {pagedWos.map((wo) => (
                    <div key={wo.id} style={{ padding: 14, cursor: 'pointer', borderRadius: 10, border: '1px solid #EEF1F6', background: '#FFFFFF' }} onClick={() => setSelectedId(wo.id)}>
                      <Flex justify="space-between" align="center" gap={8}>
                        <div style={{ minWidth: 0 }}>
                          <Typography.Text strong style={{ display: 'block', lineHeight: 1.3 }} ellipsis>{wo.title}</Typography.Text>
                          <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }} ellipsis>
                            {wo.asset?.assetCode ? `${wo.asset.assetCode} • ` : ''}{wo.assignedTo?.name || 'Unassigned'}
                          </Typography.Text>
                        </div>
                        <StatusChip status={wo.status} />
                      </Flex>
                      <Flex gap={8} align="center" style={{ marginTop: 8 }}>
                        {PRIORITY_TAG(wo.priority)}
                        {wo.dueDate && (
                          <Typography.Text type={new Date(wo.dueDate) < new Date() && !['COMPLETED', 'CANCELLED'].includes(wo.status) ? 'danger' : 'secondary'} style={{ fontSize: 12 }}>
                            Due {fmtDate(wo.dueDate)}
                          </Typography.Text>
                        )}
                      </Flex>
                    </div>
                  ))}
                  {workOrders.length === 0 && <Typography.Text type="secondary">No work orders match the current filters.</Typography.Text>}
                  {woCount > 0 && <TablePager count={woCount} page={woPage} pageSize={woPageSize} setPage={setWoPage} setPageSize={setWoPageSize} />}
                </Flex>
              ) : (
                <>
                  <DataTable
                    columns={listColumns}
                    rows={pagedWos}
                    loading={woLoading}
                    getRowKey={(wo) => wo.id}
                    onRowClick={(wo) => setSelectedId(wo.id)}
                    minWidth={640}
                    empty="No work orders match the current filters."
                  />
                  {woCount > 0 && <TablePager count={woCount} page={woPage} pageSize={woPageSize} setPage={setWoPage} setPageSize={setWoPageSize} />}
                </>
              )}
            </Section>

            <Section title="Work Order Detail" action={detail && <StatusChip status={detail.status} />}>
              {!detail ? (
                <EmptyState icon={Wrench} title="No work order selected" message="Pick a work order from the list to update status, assign a technician, track costs and tick off the checklist." />
              ) : (
                <Flex vertical gap={14}>
                  <div>
                    <Typography.Text strong style={{ display: 'block', fontSize: 16 }}>{detail.title}</Typography.Text>
                    <Typography.Text type="secondary" style={{ display: 'block' }}>
                      {detail.asset?.assetCode} - {detail.asset?.name} • created {fmtDateTime(detail.createdAt)}
                    </Typography.Text>
                    <Typography.Text type="secondary" style={{ display: 'block' }}>
                      Assignee: {detail.assignedTo?.name || 'Unassigned'}{detail.repairTicket ? ` • Repair: ${(detail.repairTicket.issueDescription || detail.repairTicket.status || '').slice(0, 50)}` : ''}
                    </Typography.Text>
                  </div>
                  <Flex gap={8} wrap="wrap">
                    <Select
                      value={detail.status}
                      onChange={(v) => updateWo.mutate({ id: detail.id, payload: { status: v } })}
                      style={{ minWidth: 160 }}
                      options={STATUS.map((s) => ({ value: s, label: s }))}
                    />
                    <Select
                      value={detail.priority}
                      onChange={(v) => updateWo.mutate({ id: detail.id, payload: { priority: v } })}
                      style={{ minWidth: 140 }}
                      options={PRIORITY.map((s) => ({ value: s, label: s }))}
                    />
                    <Select
                      value={detail.assignedToId || ''}
                      onChange={(v) => updateWo.mutate({ id: detail.id, payload: { assignedToId: v || null } })}
                      style={{ minWidth: 180 }}
                      options={[{ value: '', label: 'Unassigned' }, ...users.map((u) => ({ value: u.id, label: u.name }))]}
                    />
                  </Flex>
                  <Flex gap={8}>
                    <Input type="number" placeholder="Labor cost" defaultValue={detail.laborCost ?? 0} onBlur={(e) => { const v = Number(e.target.value); if (v !== Number(detail.laborCost || 0)) updateWo.mutate({ id: detail.id, payload: { laborCost: v } }); }} style={{ flex: 1 }} />
                    <Input type="number" placeholder="Parts cost" defaultValue={detail.partsCost ?? 0} onBlur={(e) => { const v = Number(e.target.value); if (v !== Number(detail.partsCost || 0)) updateWo.mutate({ id: detail.id, payload: { partsCost: v } }); }} style={{ flex: 1 }} />
                    <Input type="number" placeholder="Downtime min" defaultValue={detail.downtimeMinutes ?? 0} onBlur={(e) => { const v = Number(e.target.value); if (v !== Number(detail.downtimeMinutes || 0)) updateWo.mutate({ id: detail.id, payload: { downtimeMinutes: v } }); }} style={{ flex: 1 }} />
                  </Flex>
                  <Divider style={{ margin: '4px 0' }} />
                  <Typography.Text strong>Checklist</Typography.Text>
                  {detail.tasks?.length ? detail.tasks.map((t) => (
                    <Flex key={t.id} gap={8} align="center">
                      <Checkbox checked={t.isCompleted} onChange={(e) => toggleTask.mutate({ workOrderId: detail.id, taskId: t.id, isCompleted: e.target.checked })} />
                      <Typography.Text style={{ textDecoration: t.isCompleted ? 'line-through' : 'none' }}>{t.title}</Typography.Text>
                    </Flex>
                  )) : <Typography.Text type="secondary">No checklist tasks.</Typography.Text>}
                  <Input.TextArea placeholder="Resolution notes" defaultValue={detail.resolutionNotes || ''} onBlur={(e) => { if (e.target.value !== (detail.resolutionNotes || '')) updateWo.mutate({ id: detail.id, payload: { resolutionNotes: e.target.value || null } }); }} autoSize={{ minRows: 2 }} />
                </Flex>
              )}
            </Section>
          </Flex>
        </Col>
      </Row>

      <Modal
        open={woModalOpen}
        onCancel={() => setWoModalOpen(false)}
        title="Create Work Order"
        okText="Create Work Order"
        width={560}
        confirmLoading={createWo.isPending}
        okButtonProps={{ disabled: !woForm.assetId || !woForm.title || createWo.isPending }}
        onOk={() => createWo.mutate({ ...woForm, dueDate: woForm.dueDate || null, assignedToId: woForm.assignedToId || null, repairTicketId: woForm.repairTicketId || null, description: woForm.description || null })}
      >
        <Flex vertical gap={10} style={{ marginTop: 8 }}>
          <Select
            value={woForm.assetId || undefined}
            onChange={(v) => setWoForm({ ...woForm, assetId: v })}
            placeholder="Asset"
            showSearch
            optionFilterProp="label"
            options={assets.map((a) => ({ value: a.id, label: `${a.assetCode} - ${a.name}` }))}
          />
          <Input placeholder="Title" value={woForm.title} onChange={(e) => setWoForm({ ...woForm, title: e.target.value })} />
          <Flex gap={8}>
            <Select
              value={woForm.type}
              onChange={(v) => setWoForm({ ...woForm, type: v })}
              style={{ flex: 1 }}
              options={['CORRECTIVE', 'PREVENTIVE'].map((v) => ({ value: v, label: v }))}
            />
            <Select
              value={woForm.priority}
              onChange={(v) => setWoForm({ ...woForm, priority: v })}
              style={{ flex: 1 }}
              options={PRIORITY.map((v) => ({ value: v, label: v }))}
            />
          </Flex>
          <Select
            value={woForm.assignedToId}
            onChange={(v) => setWoForm({ ...woForm, assignedToId: v })}
            placeholder="Assignee (optional)"
            options={[{ value: '', label: 'Unassigned' }, ...users.map((u) => ({ value: u.id, label: u.name }))]}
          />
          <Select
            value={woForm.repairTicketId}
            onChange={(v) => setWoForm({ ...woForm, repairTicketId: v })}
            placeholder="Linked repair ticket (optional)"
            options={[
              { value: '', label: 'None' },
              ...repairs
                .filter((r) => !woForm.assetId || r.assetId === woForm.assetId)
                .map((r) => ({ value: r.id, label: `${r.asset?.assetCode || 'Asset'} - ${r.issueDescription?.slice(0, 40) || r.status}` })),
            ]}
          />
          <Flex gap={8}>
            <Input type="date" placeholder="Due date" value={woForm.dueDate} onChange={(e) => setWoForm({ ...woForm, dueDate: e.target.value })} style={{ flex: 1 }} />
            <Input type="number" placeholder="Downtime (min)" value={woForm.downtimeMinutes} onChange={(e) => setWoForm({ ...woForm, downtimeMinutes: Number(e.target.value) })} style={{ flex: 1 }} />
          </Flex>
          <Flex gap={8}>
            <Input type="number" placeholder="Labor cost" value={woForm.laborCost} onChange={(e) => setWoForm({ ...woForm, laborCost: Number(e.target.value) })} style={{ flex: 1 }} />
            <Input type="number" placeholder="Parts cost" value={woForm.partsCost} onChange={(e) => setWoForm({ ...woForm, partsCost: Number(e.target.value) })} style={{ flex: 1 }} />
          </Flex>
          <Input.TextArea placeholder="Description" value={woForm.description} onChange={(e) => setWoForm({ ...woForm, description: e.target.value })} autoSize={{ minRows: 2 }} />
        </Flex>
      </Modal>

      <Modal
        open={planModalOpen}
        onCancel={() => setPlanModalOpen(false)}
        title="Create Preventive Maintenance Plan"
        okText="Create Plan"
        width={520}
        confirmLoading={createPlan.isPending}
        okButtonProps={{ disabled: !planForm.assetId || !planForm.name || !planForm.nextDueAt || createPlan.isPending }}
        onOk={() => createPlan.mutate({ assetId: planForm.assetId, name: planForm.name, frequencyDays: Number(planForm.frequencyDays), nextDueAt: new Date(planForm.nextDueAt).toISOString(), priority: planForm.priority, checklistTemplate: planForm.checklist.split('\n').map((s) => s.trim()).filter(Boolean) })}
      >
        <Flex vertical gap={10} style={{ marginTop: 8 }}>
          <Select
            value={planForm.assetId || undefined}
            onChange={(v) => setPlanForm({ ...planForm, assetId: v })}
            placeholder="Asset"
            showSearch
            optionFilterProp="label"
            options={assets.map((a) => ({ value: a.id, label: `${a.assetCode} - ${a.name}` }))}
          />
          <Input placeholder="Plan name" value={planForm.name} onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })} />
          <Flex gap={8}>
            <Input type="number" placeholder="Frequency (days)" value={planForm.frequencyDays} onChange={(e) => setPlanForm({ ...planForm, frequencyDays: Number(e.target.value) })} style={{ flex: 1 }} />
            <Input type="date" placeholder="Next due" value={planForm.nextDueAt} onChange={(e) => setPlanForm({ ...planForm, nextDueAt: e.target.value })} style={{ flex: 1 }} />
            <Select
              value={planForm.priority}
              onChange={(v) => setPlanForm({ ...planForm, priority: v })}
              style={{ flex: 1 }}
              options={PRIORITY.map((v) => ({ value: v, label: v }))}
            />
          </Flex>
          <Input.TextArea placeholder="Checklist (one per line)" value={planForm.checklist} onChange={(e) => setPlanForm({ ...planForm, checklist: e.target.value })} autoSize={{ minRows: 3 }} />
        </Flex>
      </Modal>
    </Flex>
  );
}
