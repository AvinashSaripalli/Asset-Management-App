import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert, Avatar, Button, Flex, Grid, Input, Modal, Segmented, Tag, Typography, message } from 'antd';
import { Search, UserPlus, Users, UserCheck, Laptop, UserX } from 'lucide-react';
import api from '../services/api';
import { DataTable, EmptyState, PageHeader, SavedViewsBar, Section, StatCard, StatGrid, StatusChip, TablePager } from '../components/ui';
import PersonDrawer from '../components/people/PersonDrawer';
import useSavedViews from '../hooks/useSavedViews';
import useClientPagination from '../hooks/useClientPagination';

const FILTERS = [
  { id: 'ALL', label: 'All' },
  { id: 'ACTIVE', label: 'Active' },
  { id: 'HOLDING', label: 'Holding Equipment' },
  { id: 'EXITED', label: 'Exited' },
];

const VIEWS_KEY = 'assetflow.people.views';

const initials = (name) => (name || '?').split(/\s+/).map((p) => p.charAt(0)).slice(0, 2).join('').toUpperCase();

function Field({ label, required, children }) {
  return (
    <div>
      <Typography.Text
        style={{
          display: 'block',
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: '0.05em',
          textTransform: 'uppercase',
          color: '#64748B',
          marginBottom: 6,
        }}
      >
        {label}
        {required && <span style={{ color: '#EF4444' }}> *</span>}
      </Typography.Text>
      {children}
    </div>
  );
}

const AVATAR_GRADIENTS = [
  ['#6366F1', '#8B5CF6'],
  ['#0891B2', '#22D3EE'],
  ['#059669', '#34D399'],
  ['#D97706', '#FBBF24'],
  ['#DB2777', '#F472B6'],
  ['#4F46E5', '#0EA5E9'],
];

function EmployeeAvatar({ name, size = 32 }) {
  const hash = (name || '').split('').reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  const [from, to] = AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length];
  return (
    <Avatar
      size={size}
      style={{
        background: `linear-gradient(135deg, ${from} 0%, ${to} 100%)`,
        color: '#fff',
        fontWeight: 700,
        fontSize: size > 32 ? 13 : 12,
        flexShrink: 0,
        boxShadow: `0 4px 10px ${from}33`,
      }}
    >
      {initials(name)}
    </Avatar>
  );
}

export default function PeoplePage() {
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filterMode, setFilterMode] = useState('ALL');
  const [viewId, setViewId] = useState('');
  const [openAdd, setOpenAdd] = useState(false);
  const [selectedPersonId, setSelectedPersonId] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', department: '', designation: '', phone: '' });
  const [errorMsg, setErrorMsg] = useState('');
  const queryClient = useQueryClient();
  const { views, saveView, removeView } = useSavedViews(VIEWS_KEY);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const usersQ = useQuery({
    queryKey: ['users', debouncedSearch],
    queryFn: async () => (await api.get('/users', { params: { search: debouncedSearch } })).data.users,
    placeholderData: (prev) => prev,
  });
  const users = usersQ.data || [];

  const filteredUsers = users.filter((u) => {
    if (filterMode === 'ACTIVE') return u.status === 'ACTIVE';
    if (filterMode === 'EXITED') return u.status === 'EXITED';
    if (filterMode === 'HOLDING') return (u.assignedAssets?.length || 0) > 0;
    return true;
  });
  const { paged, count, page, pageSize, setPage, setPageSize } = useClientPagination(filteredUsers, 10);

  const holdingCount = users.filter((u) => (u.assignedAssets?.length || 0) > 0).length;
  const activeCount = users.filter((u) => u.status === 'ACTIVE').length;
  const exitedCount = users.filter((u) => u.status === 'EXITED').length;

  const changeSearch = (value) => {
    setSearch(value);
    setViewId('');
  };
  const changeMode = (value) => {
    setFilterMode(value);
    setViewId('');
  };

  const applyView = (id) => {
    setViewId(id);
    const v = views.find((x) => x.id === id);
    if (!v) {
      setSearch('');
      setFilterMode('ALL');
      return;
    }
    setSearch(v.filters?.search || '');
    setFilterMode(v.filters?.filterMode || 'ALL');
  };

  const handleSaveView = (name) => {
    const id = saveView(name, { search, filterMode });
    setViewId(id);
    message.success(`View "${name}" saved`);
  };

  const handleDeleteView = (id) => {
    const v = views.find((x) => x.id === id);
    removeView(id);
    setViewId('');
    message.success(v ? `View "${v.name}" deleted` : 'View deleted');
  };

  const addMutation = useMutation({
    mutationFn: (payload) => api.post('/users/custodians', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setOpenAdd(false);
      setForm({ name: '', email: '', department: '', designation: '', phone: '' });
      setErrorMsg('');
      message.success('Employee added to custodian roster');
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Failed to add employee'),
  });

  const columns = [
    {
      key: 'name', label: 'Employee',
      render: (u) => (
        <Flex gap={10} align="center" style={{ minWidth: 0 }}>
          <EmployeeAvatar name={u.name} />
          <div style={{ minWidth: 0 }}>
            <Typography.Text strong style={{ display: 'block', lineHeight: 1.3 }}>{u.name}</Typography.Text>
            <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
              {u.employeeId || '-'} • {u.email}
            </Typography.Text>
          </div>
        </Flex>
      ),
    },
    {
      key: 'department', label: 'Department',
      render: (u) => (
        <div>
          <Typography.Text style={{ display: 'block', fontSize: 14 }}>{u.department || '-'}</Typography.Text>
          <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>{u.designation || ''}</Typography.Text>
        </div>
      ),
    },
    {
      key: 'status', label: 'Status',
      render: (u) => (
        <Flex gap={6} wrap="wrap" align="center">
          <StatusChip status={u.status} />
          {u.isOperator && (
            <Tag style={{ marginInlineEnd: 0, borderRadius: 999, border: 'none', background: '#F5F3FF', color: '#6D28D9', fontWeight: 600 }}>
              {u.role}
            </Tag>
          )}
        </Flex>
      ),
    },
    {
      key: 'assignedAssets', label: 'Assigned hardware',
      render: (u) => {
        const assets = u.assignedAssets || [];
        if (assets.length === 0) return <Typography.Text type="secondary" style={{ fontSize: 12 }}>No equipment held</Typography.Text>;
        return (
          <Flex gap={6} wrap="wrap">
            {assets.slice(0, 3).map((a) => <Tag key={a.id}>{`${a.assetCode} • ${a.name}`}</Tag>)}
            {assets.length > 3 && <Tag bordered>{`+${assets.length - 3} more`}</Tag>}
          </Flex>
        );
      },
    },
  ];

  const emptyState = (
    <EmptyState
      icon={Users}
      title={filterMode === 'ALL' && !search ? 'No people yet' : 'Nothing matches'}
      message={filterMode === 'ALL' && !search ? 'Add employees to start tracking equipment custody.' : 'Try a different search or filter.'}
      action={filterMode === 'ALL' && !search ? <Button type="primary" icon={<UserPlus size={15} />} onClick={() => setOpenAdd(true)}>Add employee</Button> : null}
    />
  );

  const mobileCards = (
    <Flex vertical gap={10}>
      {paged.map((u) => (
        <div
          key={u.id}
          className="af-hover-card"
          style={{ padding: 14, borderRadius: 14, border: '1px solid #EEF1F6', background: '#FFFFFF', cursor: 'pointer' }}
          onClick={() => setSelectedPersonId(u.id)}
        >
          <Flex gap={12} align="center">
            <EmployeeAvatar name={u.name} size={38} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <Typography.Text strong style={{ display: 'block', lineHeight: 1.3 }}>{u.name}</Typography.Text>
              <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }} ellipsis>
                {[u.department, u.designation].filter(Boolean).join(' • ') || u.email}
              </Typography.Text>
            </div>
            <StatusChip status={u.status} />
          </Flex>
          <Flex gap={6} wrap="wrap" style={{ marginTop: 8 }}>
            {(u.assignedAssets || []).length > 0
              ? (u.assignedAssets || []).slice(0, 2).map((a) => <Tag key={a.id}>{a.assetCode}</Tag>)
              : <Tag bordered>No equipment held</Tag>}
            {(u.assignedAssets || []).length > 2 && <Tag bordered>{`+${u.assignedAssets.length - 2} more`}</Tag>}
          </Flex>
        </div>
      ))}
      {count > 0 && <TablePager count={count} page={page} pageSize={pageSize} setPage={setPage} setPageSize={setPageSize} />}
    </Flex>
  );

  return (
    <Flex vertical gap={20}>
      <PageHeader
        eyebrow="Directory"
        title="People & Custodians"
        subtitle="Click any person to inspect equipment holdings or process exit clearance."
        actions={<Button type="primary" icon={<UserPlus size={16} />} onClick={() => setOpenAdd(true)}>Add Employee</Button>}
      />

      <StatGrid>
        <StatCard icon={Users} label="People on roster" value={String(users.length)} sub="Across all departments" />
        <StatCard icon={UserCheck} label="Active" value={String(activeCount)} sub="Currently employed" color="#059669" />
        <StatCard icon={Laptop} label="Holding equipment" value={String(holdingCount)} sub="With active custody" color="#0891B2" />
        <StatCard icon={UserX} label="Exited" value={String(exitedCount)} sub="Offboarded custodians" color="#D97706" />
      </StatGrid>

      <Section flush style={{ overflow: 'hidden' }}>
        <div style={{ padding: '16px 18px', borderBottom: '1px solid #EEF1F6' }}>
        <Flex gap={12} align={screens.md ? 'center' : 'stretch'} wrap="wrap" style={{ marginBottom: 0 }}>
          <Input
            placeholder="Search name, ID, email, or dept..."
            value={search}
            onChange={(e) => changeSearch(e.target.value)}
            prefix={<Search size={16} color="#64748B" />}
            style={{ minWidth: screens.sm ? 320 : '100%', maxWidth: screens.sm ? 380 : '100%' }}
          />
          <SavedViewsBar
            views={views}
            viewId={viewId}
            onApply={applyView}
            onSave={handleSaveView}
            onDelete={handleDeleteView}
            allLabel="Everyone"
          />
          <Segmented options={FILTERS.map((f) => ({ label: f.label, value: f.id }))} value={filterMode} onChange={changeMode} />
        </Flex>
        </div>

        {usersQ.isError && <Alert type="error" showIcon message={usersQ.error?.response?.data?.message || usersQ.error.message} style={{ margin: '12px 18px 0' }} />}

        {!usersQ.isLoading && filteredUsers.length === 0 ? (
          emptyState
        ) : isMobile ? (
          <div style={{ padding: 16 }}>
            {mobileCards}
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={paged}
              loading={usersQ.isLoading}
              getRowKey={(u) => u.id}
              onRowClick={(u) => setSelectedPersonId(u.id)}
              minWidth={760}
              empty="No personnel match the selected filter."
            />
            {count > 0 && <TablePager count={count} page={page} pageSize={pageSize} setPage={setPage} setPageSize={setPageSize} />}
          </>
        )}
      </Section>

      <PersonDrawer personId={selectedPersonId} onClose={() => setSelectedPersonId(null)} onNotify={(msg) => message.success(msg)} />

      <Modal
        open={openAdd}
        onCancel={() => setOpenAdd(false)}
        title="Add Employee Custodian"
        okText={addMutation.isPending ? 'Saving...' : 'Add Custodian'}
        cancelText="Cancel"
        confirmLoading={addMutation.isPending}
        okButtonProps={{ disabled: !form.name || !form.email || addMutation.isPending }}
        onOk={() => addMutation.mutate(form)}
      >
        {errorMsg && <Alert type="error" showIcon message={errorMsg} style={{ marginBottom: 16 }} />}
        <Flex vertical gap={14} style={{ marginTop: 8 }}>
          <Field label="Full name" required>
            <Input size="large" placeholder="e.g. Priya Sharma" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Corporate email" required>
            <Input size="large" placeholder="name@company.com" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </Field>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
            <Field label="Department">
              <Input placeholder="e.g. Finance" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
            </Field>
            <Field label="Designation">
              <Input placeholder="e.g. Analyst" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
            </Field>
          </div>
          <Field label="Phone">
            <Input placeholder="+91 ..." value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </Field>
        </Flex>
      </Modal>
    </Flex>
  );
}
