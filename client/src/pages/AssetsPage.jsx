import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Alert, Button, Flex, Grid, Input, Segmented, Select, Skeleton, Table, Tag, Typography, message } from 'antd';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FilterX,
  Package,
  Plus,
  Printer,
  Search,
  Send,
  UserCheck,
  Wrench,
} from 'lucide-react';
import api from '../services/api';
import { EmptyState, PageHeader, SavedViewsBar, Section, StatCard, StatGrid, StatusChip, TablePager } from '../components/ui';
import useSavedViews from '../hooks/useSavedViews';
import AssetDrawer from '../components/assets/AssetDrawer';
import AssetFormDialog from '../components/assets/AssetFormDialog';
import SubmitRequestForm from '../components/assets/SubmitRequestForm';
import StickerStudioDialog from '../components/assets/StickerStudioDialog';

const STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: 'AVAILABLE', label: 'Available' },
  { value: 'ASSIGNED', label: 'Issued' },
  { value: 'RESERVED', label: 'Reserved' },
  { value: 'UNDER_REPAIR', label: 'Under Repair' },
  { value: 'RETURNED', label: 'Returned' },
  { value: 'LOST', label: 'Missing' },
  { value: 'DISPOSED', label: 'Disposed' },
];

const MONO = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontVariantNumeric: 'tabular-nums' };
const DENSITY_KEY = 'assetflow.assets.density';
const VIEWS_KEY = 'assetflow.assets.views';

const emptyFilters = { search: '', statusFilter: '', categoryId: '', locationId: '' };

export default function AssetsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [density, setDensity] = useState(() => localStorage.getItem(DENSITY_KEY) || 'standard');
  const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 10 });
  const [viewId, setViewId] = useState('');
  const [inspectId, setInspectId] = useState(searchParams.get('inspect') || null);
  const [createOpen, setCreateOpen] = useState(searchParams.get('new') === '1');
  const [formOpen, setFormOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [batchStickerOpen, setBatchStickerOpen] = useState(false);

  const notify = (msg) => message.success(msg);
  const { views, saveView, removeView } = useSavedViews(VIEWS_KEY);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setPaginationModel((m) => ({ ...m, page: 0 }));
  }, [debouncedSearch, statusFilter, categoryId, locationId]);

  useEffect(() => {
    localStorage.setItem(DENSITY_KEY, density);
  }, [density]);

  useEffect(() => {
    const inspect = searchParams.get('inspect');
    if (inspect) setInspectId(inspect);
    if (searchParams.get('new') === '1') setCreateOpen(true);
  }, [searchParams]);

  const assetsQ = useQuery({
    queryKey: ['assets', { debouncedSearch, statusFilter, categoryId, locationId, paginationModel }],
    queryFn: async () =>
      (
        await api.get('/assets', {
          params: {
            search: debouncedSearch,
            status: statusFilter,
            categoryId,
            locationId,
            page: paginationModel.page + 1,
            limit: paginationModel.pageSize,
          },
        })
      ).data,
    placeholderData: keepPreviousData,
  });
  const categoriesQ = useQuery({ queryKey: ['categories'], queryFn: async () => (await api.get('/categories')).data?.data || [] });
  const locationsQ = useQuery({ queryKey: ['locations'], queryFn: async () => (await api.get('/locations')).data?.data || [] });

  const rows = assetsQ.data?.items || [];
  const counts = assetsQ.data?.statusCounts || {};
  const total = assetsQ.data?.total ?? rows.length;
  const totalCount = Object.values(counts).reduce((sum, n) => sum + Number(n || 0), 0);
  const selectedAssets = useMemo(() => rows.filter((r) => selectedIds.includes(r.id)), [rows, selectedIds]);
  const hasFilters = Boolean(search || statusFilter || categoryId || locationId);
  const attention = (counts.UNDER_REPAIR || 0) + (counts.LOST || 0);

  const useFilter = (setter) => (value) => {
    setter(value);
    setViewId('');
  };

  const setSearchFilter = useFilter(setSearch);
  const setStatus = useFilter(setStatusFilter);
  const setCategory = useFilter(setCategoryId);
  const setLocation = useFilter(setLocationId);

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('');
    setCategoryId('');
    setLocationId('');
    setViewId('');
  };

  const applyView = (id) => {
    setViewId(id);
    const v = views.find((x) => x.id === id);
    if (!v) {
      clearFilters();
      return;
    }
    const f = { ...emptyFilters, ...v.filters };
    setSearch(f.search);
    setStatusFilter(f.statusFilter);
    setCategoryId(f.categoryId);
    setLocationId(f.locationId);
  };

  const handleSaveView = (name) => {
    const id = saveView(name, { search, statusFilter, categoryId, locationId });
    setViewId(id);
    message.success(`View "${name}" saved`);
  };

  const handleDeleteView = () => {
    if (!viewId) return;
    const v = views.find((x) => x.id === viewId);
    removeView(viewId);
    setViewId('');
    message.success(v ? `View "${v.name}" deleted` : 'View deleted');
  };

  const exportCsv = () => {
    const target = selectedAssets.length > 0 ? selectedAssets : rows;
    if (target.length === 0) return;
    const headers = ['AssetCode', 'Name', 'Brand', 'Model', 'SerialNumber', 'Category', 'Location', 'Holder', 'Status', 'PurchasePrice'];
    const csvRows = target.map((r) =>
      [
        r.assetCode,
        `"${(r.name || '').replace(/"/g, '""')}"`,
        r.brand || '',
        r.model || '',
        r.serialNumber || '',
        r.category?.name || '',
        r.location?.name || '',
        r.assignedTo?.name || 'In Stock',
        r.status,
        r.purchasePrice || 0,
      ].join(',')
    );
    const blob = new Blob([[headers.join(','), ...csvRows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `asset_register_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
  };

  const columns = [
    {
      title: 'Code', dataIndex: 'assetCode', key: 'assetCode', width: 100,
      render: (value) => <span style={{ ...MONO, fontWeight: 700, color: '#0891B2', fontSize: 13 }}>{value}</span>,
    },
    {
      title: 'Equipment', key: 'name', width: 260,
      render: (_, r) => (
        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <Typography.Text strong style={{ lineHeight: 1.3 }} ellipsis>{r.name}</Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 12, lineHeight: 1.2 }}>
            {[r.brand, r.model].filter(Boolean).join(' • ') || '-'}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: 'Serial', dataIndex: 'serialNumber', key: 'serialNumber', width: 150,
      render: (value) => <span style={{ ...MONO, fontSize: 12 }}>{value || '-'}</span>,
    },
    { title: 'Category', key: 'category', width: 130, render: (_, r) => r.category?.name || '-' },
    { title: 'Custodian', key: 'assignedTo', width: 130, render: (_, r) => r.assignedTo?.name || 'In stock' },
    { title: 'Location', key: 'location', width: 150, render: (_, r) => r.location?.name || '-' },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 120, render: (value) => <StatusChip status={value} /> },
  ];

  const closeDrawer = () => {
    setInspectId(null);
    if (searchParams.has('inspect')) { searchParams.delete('inspect'); setSearchParams(searchParams); }
  };
  const closeCreate = () => {
    setCreateOpen(false);
    if (searchParams.has('new')) { searchParams.delete('new'); setSearchParams(searchParams); }
  };

  const emptyState = (
    <EmptyState
      icon={Package}
      title={hasFilters ? 'No assets match these filters' : 'No assets registered yet'}
      message={hasFilters ? 'Try clearing the search or status filter.' : 'Register your first asset or import your existing register.'}
      action={hasFilters
        ? <Button onClick={clearFilters}>Clear filters</Button>
        : <Button type="primary" icon={<Plus size={15} />} onClick={() => setCreateOpen(true)}>Register asset</Button>}
    />
  );

  return (
    <Flex vertical gap={20}>
      <PageHeader
        eyebrow="Inventory"
        title="Asset Register"
        subtitle="Every tracked asset — tap a row for custody actions, repairs, transfers and QR tags."
        actions={
          <>
            <Button icon={<Download size={16} />} onClick={exportCsv}>Export CSV</Button>
            <Button icon={<Send size={16} />} onClick={() => setFormOpen(true)}>Submit Request</Button>
            <Button type="primary" icon={<Plus size={16} />} onClick={() => setCreateOpen(true)}>Register Asset</Button>
          </>
        }
      />

      <StatGrid>
        <StatCard icon={Package} label="Total assets" value={String(totalCount)} sub="In the register" />
        <StatCard icon={UserCheck} label="Issued" value={String(counts.ASSIGNED || 0)} sub="Assigned to custodians" color="#4F46E5" />
        <StatCard icon={CheckCircle2} label="Available" value={String(counts.AVAILABLE || 0)} sub="Ready to issue" color="#059669" />
        <StatCard icon={Wrench} label="Needs attention" value={String(attention)} sub={`${counts.UNDER_REPAIR || 0} in repair • ${counts.LOST || 0} missing`} color="#D97706" />
      </StatGrid>

      {attention > 0 && (
        <Alert
          type="warning"
          showIcon
          icon={<AlertTriangle size={18} />}
          message={
            <Flex gap={8} align="center" wrap="wrap">
              <span>{`${attention} asset${attention > 1 ? 's' : ''} need attention:`}</span>
              {(counts.UNDER_REPAIR || 0) > 0 && <Tag style={{ cursor: 'pointer' }} color="warning" onClick={() => setStatus('UNDER_REPAIR')}>{`${counts.UNDER_REPAIR} under repair`}</Tag>}
              {(counts.LOST || 0) > 0 && <Tag style={{ cursor: 'pointer' }} color="red" onClick={() => setStatus('LOST')}>{`${counts.LOST} missing`}</Tag>}
            </Flex>
          }
        />
      )}

      {selectedAssets.length > 0 && (
        <div style={{ padding: '10px 14px 10px 18px', background: 'linear-gradient(120deg, #0F172A 0%, #1E1B4B 100%)', color: '#fff', borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, boxShadow: '0 12px 28px -16px rgba(15, 23, 42, 0.55)' }}>
          <span style={{ fontWeight: 600, fontSize: 14 }}>{selectedAssets.length} asset{selectedAssets.length > 1 ? 's' : ''} selected</span>
          <Flex gap={8}>
            <Button size="small" type="primary" icon={<Printer size={14} />} onClick={() => setBatchStickerOpen(true)}>Print QR Stickers (A4)</Button>
            <Button size="small" ghost onClick={() => setSelectedIds([])}>Clear</Button>
          </Flex>
        </div>
      )}

      <Section flush style={{ overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px 12px', borderBottom: '1px solid #EEF1F6' }}>
        <Flex gap={12} align="center" wrap="wrap" style={{ marginBottom: 12 }}>
          <Input
            placeholder="Search code, equipment, serial, holder..."
            value={search}
            onChange={(e) => setSearchFilter(e.target.value)}
            prefix={<Search size={16} color="#64748B" />}
            style={{ minWidth: screens.sm ? 300 : '100%', maxWidth: screens.sm ? 380 : '100%', flex: screens.sm ? '0 1 380px' : '1 1 100%' }}
          />
          <Select
            value={categoryId}
            onChange={setCategory}
            style={{ minWidth: 160 }}
            options={[{ value: '', label: 'All categories' }, ...(categoriesQ.data || []).map((c) => ({ value: c.id, label: c.name }))]}
          />
          <Select
            value={locationId}
            onChange={setLocation}
            style={{ minWidth: 160 }}
            options={[{ value: '', label: 'All locations' }, ...(locationsQ.data || []).map((l) => ({ value: l.id, label: l.name }))]}
          />
          {hasFilters && <Button type="text" icon={<FilterX size={15} />} onClick={clearFilters}>Clear</Button>}
          <div style={{ flex: 1 }} />
          <Segmented
            size="small"
            value={density}
            onChange={(v) => setDensity(v)}
            options={[{ value: 'standard', label: 'Comfort' }, { value: 'compact', label: 'Compact' }]}
          />
        </Flex>

        <Flex gap={8} align="center" wrap="wrap">
          <div style={{ minWidth: 0, maxWidth: '100%', overflowX: 'auto', paddingBottom: 2 }}>
            <Flex gap={8} wrap="nowrap">
              {STATUS_FILTERS.map((f) => {
                const cnt = f.value === '' ? totalCount : counts[f.value] || 0;
                const active = statusFilter === f.value;
                return (
                  <Tag.CheckableTag key={f.label} checked={active} onChange={() => setStatus(f.value)}>
                    {`${f.label} (${cnt})`}
                  </Tag.CheckableTag>
                );
              })}
            </Flex>
          </div>
          <div style={{ flex: 1 }} />
          <Typography.Text type="secondary" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
            {total} asset{total === 1 ? '' : 's'} match
          </Typography.Text>
          <SavedViewsBar
            views={views}
            viewId={viewId}
            onApply={applyView}
            onSave={handleSaveView}
            onDelete={handleDeleteView}
            allLabel="All assets"
          />
        </Flex>
        </div>

        {assetsQ.isError && <Alert type="error" showIcon message={assetsQ.error?.response?.data?.message || assetsQ.error.message} style={{ margin: '12px 20px 0' }} />}

        {isMobile ? (
          <Flex vertical gap={10} style={{ padding: 16 }}>
            {assetsQ.isLoading && Array.from({ length: 4 }).map((_, i) => (
              <div key={i} style={{ padding: 14, borderRadius: 8, border: '1px solid #EEF1F6' }}>
                <Skeleton active paragraph={{ rows: 2 }} />
              </div>
            ))}
            {!assetsQ.isLoading && rows.length === 0 && emptyState}
            {rows.map((a) => (
              <div key={a.id} style={{ padding: 14, cursor: 'pointer', borderRadius: 8, border: '1px solid #EEF1F6', background: '#FFFFFF' }} onClick={() => setInspectId(a.id)}>
                <Flex justify="space-between" align="center" gap={8}>
                  <div style={{ minWidth: 0 }}>
                    <span style={{ ...MONO, fontWeight: 700, color: '#0891B2', fontSize: 12.5 }}>{a.assetCode}</span>
                    <Typography.Text strong style={{ display: 'block' }} ellipsis>{a.name}</Typography.Text>
                  </div>
                  <StatusChip status={a.status} />
                </Flex>
                <Typography.Text type="secondary" style={{ display: 'block', marginTop: 4, fontSize: 12 }} ellipsis>
                  {[a.brand, a.model].filter(Boolean).join(' • ') || 'No model info'}
                </Typography.Text>
                <Flex gap={16} wrap="wrap" style={{ marginTop: 6 }}>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}><strong>{a.assignedTo?.name || 'In stock'}</strong></Typography.Text>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>{a.location?.name || 'No location'}</Typography.Text>
                </Flex>
              </div>
            ))}
            {total > 0 && (
              <TablePager
                count={total}
                page={paginationModel.page}
                pageSize={paginationModel.pageSize}
                setPage={(page) => setPaginationModel((m) => ({ ...m, page }))}
                setPageSize={(pageSize) => setPaginationModel({ page: 0, pageSize })}
                rowsPerPageOptions={[10, 25, 50]}
              />
            )}
          </Flex>
        ) : (
          <Table
            rowKey="id"
            columns={columns}
            dataSource={rows}
            loading={assetsQ.isFetching}
            size={density === 'compact' ? 'small' : 'middle'}
            rowSelection={{ selectedRowKeys: selectedIds, onChange: (keys) => setSelectedIds(keys) }}
            pagination={{
              current: paginationModel.page + 1,
              pageSize: paginationModel.pageSize,
              total,
              showSizeChanger: true,
              pageSizeOptions: [10, 25, 50, 100],
              onChange: (page, pageSize) => setPaginationModel({ page: page - 1, pageSize }),
            }}
            onRow={(r) => ({ onClick: () => setInspectId(r.id), style: { cursor: 'pointer' } })}
            locale={{ emptyText: emptyState }}
            scroll={{ x: 900 }}
          />
        )}
      </Section>

      <AssetDrawer assetId={inspectId} onClose={closeDrawer} onNotify={notify} />
      <AssetFormDialog open={createOpen} onClose={closeCreate} onSaved={notify} />
      <SubmitRequestForm open={formOpen} onClose={() => setFormOpen(false)} onNotify={notify} />
      <StickerStudioDialog open={batchStickerOpen} assets={selectedAssets} onClose={() => setBatchStickerOpen(false)} />
    </Flex>
  );
}
