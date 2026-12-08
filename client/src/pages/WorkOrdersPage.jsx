import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box, Typography, Card, CardContent, Grid2 as Grid, TextField, Button, Stack, Chip, Alert, Snackbar,
  MenuItem, List, ListItem, ListItemText, Checkbox, Divider,
} from '@mui/material';
import api from '../services/api';

const STATUS = ['OPEN', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'CANCELLED'];
const PRIORITY = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

export default function WorkOrdersPage() {
  const qc = useQueryClient();
  const [err, setErr] = useState('');
  const [toast, setToast] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [filters, setFilters] = useState({ status: '', assignedToId: '', overdue: false, mine: false });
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


  const woParams = { ...(filters.status ? { status: filters.status } : {}), ...(filters.assignedToId ? { assignedToId: filters.assignedToId } : {}), ...(filters.mine && me?.id ? { assignedToId: me.id } : {}), ...(filters.overdue ? { overdue: 'true' } : {}) };
  const { data: woData } = useQuery({ queryKey: ['work-orders', woParams], queryFn: async () => (await api.get('/work-orders', { params: woParams })).data });
  const workOrders = woData?.items || [];
  const statusCounts = woData?.statusCounts || {};
  const overdueCount = woData?.overdueCount || 0;

  const { data: plansData } = useQuery({ queryKey: ['maintenance-plans'], queryFn: async () => (await api.get('/work-orders/plans')).data });
  const plans = plansData?.plans || [];

  const { data: detail } = useQuery({
    queryKey: ['work-order', selectedId],
    queryFn: async () => (await api.get(`/work-orders/${selectedId}`)).data.workOrder,
    enabled: Boolean(selectedId),
  });

  const invalidate = () => { qc.invalidateQueries({ queryKey: ['work-orders'] }); qc.invalidateQueries({ queryKey: ['work-order', selectedId] }); qc.invalidateQueries({ queryKey: ['maintenance-plans'] }); };

  const createWo = useMutation({
    mutationFn: (payload) => api.post('/work-orders', payload),
    onSuccess: (res) => { invalidate(); setSelectedId(res.data.workOrder.id); setWoForm({ assetId: '', title: '', priority: 'MEDIUM', type: 'CORRECTIVE', dueDate: '', assignedToId: '', repairTicketId: '', laborCost: 0, partsCost: 0, downtimeMinutes: 0, description: '' }); setToast('Work order created'); },
    onError: (e) => setErr(e.response?.data?.message || 'Failed to create work order'),
  });

  const updateWo = useMutation({
    mutationFn: ({ id, payload }) => api.put(`/work-orders/${id}`, payload),
    onSuccess: () => { invalidate(); setToast('Work order updated'); },
    onError: (e) => setErr(e.response?.data?.message || 'Failed to update work order'),
  });

  const toggleTask = useMutation({
    mutationFn: ({ workOrderId, taskId, isCompleted }) => api.patch(`/work-orders/${workOrderId}/tasks/${taskId}`, { isCompleted }),
    onSuccess: () => { invalidate(); },
    onError: (e) => setErr(e.response?.data?.message || 'Failed to update task'),
  });

  const createPlan = useMutation({
    mutationFn: (payload) => api.post('/work-orders/plans', payload),
    onSuccess: () => { invalidate(); setPlanForm({ assetId: '', name: '', frequencyDays: 30, nextDueAt: '', priority: 'MEDIUM', checklist: '' }); setToast('Maintenance plan created'); },
    onError: (e) => setErr(e.response?.data?.message || 'Failed to create plan'),
  });

  const generateDue = useMutation({
    mutationFn: () => api.post('/work-orders/generate-due'),
    onSuccess: (res) => { invalidate(); setToast(`Generated ${res.data.created} work order(s)`); },
    onError: (e) => setErr(e.response?.data?.message || 'Failed to generate work orders'),
  });

  const togglePlan = useMutation({
    mutationFn: ({ id, isActive }) => api.put(`/work-orders/plans/${id}`, { isActive }),
    onSuccess: () => { invalidate(); setToast('Plan updated'); },
    onError: (e) => setErr(e.response?.data?.message || 'Failed to update plan'),
  });

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h4">Work Orders & Preventive Maintenance</Typography>
          <Typography variant="body2">Corrective work, PM plans, checklists, and technician assignments</Typography>
        </Box>
        <Button variant="outlined" onClick={() => generateDue.mutate()} disabled={generateDue.isPending}>
          {generateDue.isPending ? 'Generating...' : 'Generate Due PM Work Orders'}
        </Button>
      </Box>

      {err && <Alert severity="error" onClose={() => setErr('')}>{err}</Alert>}

      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
        <Chip label={`Open ${statusCounts.OPEN || 0}`} onClick={() => setFilters((f) => ({ ...f, status: f.status === 'OPEN' ? '' : 'OPEN' }))} variant={filters.status==='OPEN'?'filled':'outlined'} />
        <Chip label={`In Progress ${statusCounts.IN_PROGRESS || 0}`} color="info" onClick={() => setFilters((f) => ({ ...f, status: f.status === 'IN_PROGRESS' ? '' : 'IN_PROGRESS' }))} variant={filters.status==='IN_PROGRESS'?'filled':'outlined'} />
        <Chip label={`On Hold ${statusCounts.ON_HOLD || 0}`} color="warning" onClick={() => setFilters((f) => ({ ...f, status: f.status === 'ON_HOLD' ? '' : 'ON_HOLD' }))} variant={filters.status==='ON_HOLD'?'filled':'outlined'} />
        <Chip label={`Completed ${statusCounts.COMPLETED || 0}`} color="success" onClick={() => setFilters((f) => ({ ...f, status: f.status === 'COMPLETED' ? '' : 'COMPLETED' }))} variant={filters.status==='COMPLETED'?'filled':'outlined'} />
        <Chip label={`Overdue ${overdueCount}`} color="error" onClick={() => setFilters((f) => ({ ...f, overdue: !f.overdue }))} variant={filters.overdue?'filled':'outlined'} />
        <Chip label="My work" color="primary" onClick={() => setFilters((f) => ({ ...f, mine: !f.mine, assignedToId: '' }))} variant={filters.mine?'filled':'outlined'} />
        <TextField select size="small" label="Assignee" value={filters.mine ? '' : filters.assignedToId} onChange={(e) => setFilters((f) => ({ ...f, assignedToId: e.target.value, mine: false }))} sx={{ minWidth: 180 }}>
          <MenuItem value="">All assignees</MenuItem>
          {users.map((u) => <MenuItem key={u.id} value={u.id}>{u.name}</MenuItem>)}
        </TextField>
      </Stack>

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, md: 5 }}>
          <Card><CardContent sx={{ p: 2.5 }}>
            <Typography variant="h6" sx={{ mb: 1.5 }}>Create Work Order</Typography>
            <Stack spacing={1.25}>
              <TextField select label="Asset" value={woForm.assetId} onChange={(e) => setWoForm({ ...woForm, assetId: e.target.value })} fullWidth>
                {assets.map((a) => <MenuItem key={a.id} value={a.id}>{a.assetCode} — {a.name}</MenuItem>)}
              </TextField>
              <TextField label="Title" value={woForm.title} onChange={(e) => setWoForm({ ...woForm, title: e.target.value })} fullWidth />
              <Stack direction="row" spacing={1}>
                <TextField select label="Type" value={woForm.type} onChange={(e) => setWoForm({ ...woForm, type: e.target.value })} fullWidth>
                  {['CORRECTIVE', 'PREVENTIVE'].map((v) => <MenuItem key={v} value={v}>{v}</MenuItem>)}
                </TextField>
                <TextField select label="Priority" value={woForm.priority} onChange={(e) => setWoForm({ ...woForm, priority: e.target.value })} fullWidth>
                  {PRIORITY.map((v) => <MenuItem key={v} value={v}>{v}</MenuItem>)}
                </TextField>
              </Stack>
              <TextField select label="Assignee (optional)" value={woForm.assignedToId} onChange={(e) => setWoForm({ ...woForm, assignedToId: e.target.value })} fullWidth>
                <MenuItem value="">Unassigned</MenuItem>
                {users.map((u) => <MenuItem key={u.id} value={u.id}>{u.name}</MenuItem>)}
              </TextField>
              <TextField select label="Linked repair ticket (optional)" value={woForm.repairTicketId} onChange={(e) => setWoForm({ ...woForm, repairTicketId: e.target.value })} fullWidth>
                <MenuItem value="">None</MenuItem>
                {repairs.filter((r) => !woForm.assetId || r.assetId === woForm.assetId).map((r) => <MenuItem key={r.id} value={r.id}>{r.asset?.assetCode || 'Asset'} — {r.issueDescription?.slice(0, 40) || r.status}</MenuItem>)}
              </TextField>
              <Stack direction="row" spacing={1}>
                <TextField type="date" label="Due date" InputLabelProps={{ shrink: true }} value={woForm.dueDate} onChange={(e) => setWoForm({ ...woForm, dueDate: e.target.value })} fullWidth />
                <TextField type="number" label="Downtime (min)" value={woForm.downtimeMinutes} onChange={(e) => setWoForm({ ...woForm, downtimeMinutes: Number(e.target.value) })} fullWidth />
              </Stack>
              <Stack direction="row" spacing={1}>
                <TextField type="number" label="Labor cost" value={woForm.laborCost} onChange={(e) => setWoForm({ ...woForm, laborCost: Number(e.target.value) })} fullWidth />
                <TextField type="number" label="Parts cost" value={woForm.partsCost} onChange={(e) => setWoForm({ ...woForm, partsCost: Number(e.target.value) })} fullWidth />
              </Stack>
              <TextField label="Description" value={woForm.description} onChange={(e) => setWoForm({ ...woForm, description: e.target.value })} fullWidth multiline minRows={2} />
              <Button variant="contained" disabled={!woForm.assetId || !woForm.title || createWo.isPending} onClick={() => createWo.mutate({ ...woForm, dueDate: woForm.dueDate || null, assignedToId: woForm.assignedToId || null, repairTicketId: woForm.repairTicketId || null, description: woForm.description || null })}>Create Work Order</Button>
            </Stack>
          </CardContent></Card>
        </Grid>

        <Grid size={{ xs: 12, md: 7 }}>
          <Card><CardContent sx={{ p: 2.5 }}>
            <Typography variant="h6" sx={{ mb: 1.5 }}>Work Orders</Typography>
            <List disablePadding sx={{ maxHeight: 420, overflow: 'auto' }}>
              {workOrders.map((wo) => (
                <ListItem key={wo.id} divider button selected={selectedId === wo.id} onClick={() => setSelectedId(wo.id)} alignItems="flex-start">
                  <ListItemText
                    primary={`${wo.asset?.assetCode || ''} — ${wo.title}`}
                    secondary={`${wo.type} • ${wo.priority} • ${wo.status}${wo.dueDate ? ` • Due ${new Date(wo.dueDate).toLocaleDateString()}` : ''}`}
                    primaryTypographyProps={{ fontWeight: 600, fontSize: 14 }}
                  />
                </ListItem>
              ))}
              {workOrders.length === 0 && <Typography variant="body2" color="text.secondary">No work orders yet.</Typography>}
            </List>
          </CardContent></Card>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Card><CardContent sx={{ p: 2.5 }}>
            <Typography variant="h6" sx={{ mb: 1.5 }}>Work Order Detail</Typography>
            {!detail ? <Typography variant="body2" color="text.secondary">Select a work order.</Typography> : (
              <Stack spacing={1.25}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{detail.title}</Typography>
                <Typography variant="body2" color="text.secondary">{detail.asset?.assetCode} - {detail.asset?.name}</Typography>
                <Typography variant="body2" color="text.secondary">Assignee: {detail.assignedTo?.name || 'Unassigned'}{detail.repairTicket ? ` | Repair: ${(detail.repairTicket.issueDescription || detail.repairTicket.status || '').slice(0, 50)}` : ''}</Typography>
                <Stack direction="row" spacing={1}>
                  <TextField select label="Status" value={detail.status} onChange={(e) => updateWo.mutate({ id: detail.id, payload: { status: e.target.value } })} size="small" sx={{ minWidth: 160 }}>
                    {STATUS.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
                  </TextField>
                  <TextField select label="Priority" value={detail.priority} onChange={(e) => updateWo.mutate({ id: detail.id, payload: { priority: e.target.value } })} size="small" sx={{ minWidth: 140 }}>
                    {PRIORITY.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
                  </TextField>
                </Stack>
                <TextField select label="Assignee" value={detail.assignedToId || ''} onChange={(e) => updateWo.mutate({ id: detail.id, payload: { assignedToId: e.target.value || null } })} size="small" fullWidth>
                  <MenuItem value="">Unassigned</MenuItem>
                  {users.map((u) => <MenuItem key={u.id} value={u.id}>{u.name}</MenuItem>)}
                </TextField>
                <Stack direction="row" spacing={1}>
                  <TextField type="number" label="Labor cost" defaultValue={detail.laborCost ?? 0} onBlur={(e) => { const v=Number(e.target.value); if(v !== Number(detail.laborCost||0)) updateWo.mutate({ id: detail.id, payload: { laborCost: v } }); }} size="small" fullWidth />
                  <TextField type="number" label="Parts cost" defaultValue={detail.partsCost ?? 0} onBlur={(e) => { const v=Number(e.target.value); if(v !== Number(detail.partsCost||0)) updateWo.mutate({ id: detail.id, payload: { partsCost: v } }); }} size="small" fullWidth />
                  <TextField type="number" label="Downtime min" defaultValue={detail.downtimeMinutes ?? 0} onBlur={(e) => { const v=Number(e.target.value); if(v !== Number(detail.downtimeMinutes||0)) updateWo.mutate({ id: detail.id, payload: { downtimeMinutes: v } }); }} size="small" fullWidth />
                </Stack>
                <Divider />
                <Typography variant="subtitle2">Checklist</Typography>
                {detail.tasks?.length ? detail.tasks.map((t) => (
                  <Stack key={t.id} direction="row" spacing={1} alignItems="center">
                    <Checkbox checked={t.isCompleted} onChange={(e) => toggleTask.mutate({ workOrderId: detail.id, taskId: t.id, isCompleted: e.target.checked })} />
                    <Typography variant="body2" sx={{ textDecoration: t.isCompleted ? 'line-through' : 'none' }}>{t.title}</Typography>
                  </Stack>
                )) : <Typography variant="body2" color="text.secondary">No checklist tasks.</Typography>}
                <TextField label="Resolution notes" defaultValue={detail.resolutionNotes || ''} onBlur={(e) => { if (e.target.value !== (detail.resolutionNotes || '')) updateWo.mutate({ id: detail.id, payload: { resolutionNotes: e.target.value || null } }); }} fullWidth multiline minRows={2} />
              </Stack>
            )}
          </CardContent></Card>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Card><CardContent sx={{ p: 2.5 }}>
            <Typography variant="h6" sx={{ mb: 1.5 }}>Preventive Maintenance Plans</Typography>
            <Stack spacing={1.25} sx={{ mb: 2 }}>
              <TextField select label="Asset" value={planForm.assetId} onChange={(e) => setPlanForm({ ...planForm, assetId: e.target.value })} fullWidth>
                {assets.map((a) => <MenuItem key={a.id} value={a.id}>{a.assetCode} — {a.name}</MenuItem>)}
              </TextField>
              <TextField label="Plan name" value={planForm.name} onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })} fullWidth />
              <Stack direction="row" spacing={1}>
                <TextField type="number" label="Frequency (days)" value={planForm.frequencyDays} onChange={(e) => setPlanForm({ ...planForm, frequencyDays: Number(e.target.value) })} fullWidth />
                <TextField type="date" label="Next due" InputLabelProps={{ shrink: true }} value={planForm.nextDueAt} onChange={(e) => setPlanForm({ ...planForm, nextDueAt: e.target.value })} fullWidth />
              </Stack>
              <TextField label="Checklist (one per line)" value={planForm.checklist} onChange={(e) => setPlanForm({ ...planForm, checklist: e.target.value })} fullWidth multiline minRows={2} />
              <Button variant="contained" disabled={!planForm.assetId || !planForm.name || !planForm.nextDueAt || createPlan.isPending}
                onClick={() => createPlan.mutate({ assetId: planForm.assetId, name: planForm.name, frequencyDays: Number(planForm.frequencyDays), nextDueAt: new Date(planForm.nextDueAt).toISOString(), priority: planForm.priority, checklistTemplate: planForm.checklist.split('\n').map((s) => s.trim()).filter(Boolean) })}>
                Create Plan
              </Button>
            </Stack>
            <List disablePadding>
              {plans.map((p) => (
                <ListItem key={p.id} divider secondaryAction={<Button size="small" onClick={() => togglePlan.mutate({ id: p.id, isActive: !p.isActive })}>{p.isActive ? 'Disable' : 'Enable'}</Button>}>
                  <ListItemText primary={`${p.asset?.assetCode} — ${p.name}`} secondary={`${p.frequencyDays}d • next ${new Date(p.nextDueAt).toLocaleDateString()} • ${p.isActive ? 'Active' : 'Disabled'} • ${p._count?.workOrders || 0} WOs`} primaryTypographyProps={{ fontWeight: 600, fontSize: 14 }} />
                </ListItem>
              ))}
              {plans.length === 0 && <Typography variant="body2" color="text.secondary">No maintenance plans.</Typography>}
            </List>
          </CardContent></Card>
        </Grid>
      </Grid>

      <Snackbar open={Boolean(toast)} autoHideDuration={3000} onClose={() => setToast('')}><Alert severity="success" onClose={() => setToast('')}>{toast}</Alert></Snackbar>
    </Box>
  );
}
