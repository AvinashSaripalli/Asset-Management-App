import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Box,
  Typography,
  Button,
  Card,
  TextField,
  Chip,
  InputAdornment,
  Snackbar,
  Alert,
  Stack,
  Paper,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import { Search, Plus, Printer, Download } from 'lucide-react';
import api from '../services/api';
import StatusChip from '../components/common/StatusChip';
import AssetDrawer from '../components/assets/AssetDrawer';
import AssetFormDialog from '../components/assets/AssetFormDialog';
import SubmitRequestForm from '../components/assets/SubmitRequestForm';
import StickerStudioDialog from '../components/assets/StickerStudioDialog';

const STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: 'AVAILABLE', label: 'Available' },
  { value: 'ASSIGNED', label: 'Issued' },
  { value: 'UNDER_REPAIR', label: 'Under Repair' },
  { value: 'LOST', label: 'Missing' },
  { value: 'DISPOSED', label: 'Disposed' },
];

export default function AssetsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [inspectId, setInspectId] = useState(searchParams.get('inspect') || null);
  const [createOpen, setCreateOpen] = useState(searchParams.get('new') === '1');
  const [formOpen, setFormOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [batchStickerOpen, setBatchStickerOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  useEffect(() => {
    const inspect = searchParams.get('inspect');
    if (inspect) setInspectId(inspect);
    if (searchParams.get('new') === '1') setCreateOpen(true);
  }, [searchParams]);

  const { data, isLoading } = useQuery({
    queryKey: ['assets', { search, statusFilter }],
    queryFn: async () => (await api.get('/assets', { params: { search, status: statusFilter, limit: 100 } })).data,
  });

  const rows = data?.items || [];
  const counts = data?.statusCounts || {};
  const totalCount = Object.values(counts).reduce((sum, n) => sum + Number(n || 0), 0);
  const selectedAssets = rows.filter((r) => selectedIds.includes(r.id));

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
      field: 'assetCode',
      headerName: 'Code',
      width: 96,
      renderCell: (params) => (
        <Typography variant="body2" sx={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: 700, color: 'primary.main', fontVariantNumeric: 'tabular-nums' }}>
          {params.value}
        </Typography>
      ),
    },
    {
      field: 'name',
      headerName: 'Equipment',
      flex: 1.4,
      minWidth: 180,
      renderCell: (params) => (
        <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', minWidth: 0 }}>
          <Typography variant="body2" noWrap sx={{ fontWeight: 600, color: 'text.primary', lineHeight: 1.3 }}>
            {params.row.name}
          </Typography>
          <Typography variant="caption" noWrap color="text.secondary" sx={{ lineHeight: 1.2 }}>
            {[params.row.brand, params.row.model].filter(Boolean).join(' · ') || '—'}
          </Typography>
        </Box>
      ),
    },
    {
      field: 'category',
      headerName: 'Category',
      width: 132,
      valueGetter: (_val, row) => row.category?.name || '—',
    },
    {
      field: 'assignedTo',
      headerName: 'Custodian',
      flex: 0.85,
      minWidth: 120,
      valueGetter: (_val, row) => row.assignedTo?.name || 'In Stock Pool',
    },
    {
      field: 'location',
      headerName: 'Location',
      flex: 1.15,
      minWidth: 165,
      valueGetter: (_val, row) => row.location?.name || '—',
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 122,
      renderCell: (params) => <StatusChip status={params.value} />,
    },
  ];

  const closeDrawer = () => {
    setInspectId(null);
    if (searchParams.has('inspect')) {
      searchParams.delete('inspect');
      setSearchParams(searchParams);
    }
  };

  const closeCreate = () => {
    setCreateOpen(false);
    if (searchParams.has('new')) {
      searchParams.delete('new');
      setSearchParams(searchParams);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h4">Asset Register</Typography>
          <Typography variant="body2">Click any row for custody actions, repairs, transfers, and QR tags</Typography>
        </Box>
        <Stack direction="row" spacing={1.5}>
          <Button variant="outlined" startIcon={<Download size={16} />} onClick={exportCsv}>
            Export CSV
          </Button>
          <Button variant="contained" startIcon={<Plus size={16} />} onClick={() => setCreateOpen(true)}>
            Register Asset
          </Button>
          <Button
            variant="contained"
            color="primary"
            startIcon={<svg viewBox="0 0 24 24"><path d="M19 13h-6v6h-2v6h6v-6H19v-2zM9 3V1h2v6H9V3zm5 14H11v-2h6v2zm2-8h-2V5h2v6zm2-8h-2V5h2v6z"/></svg>}
            onClick={() => setFormOpen(true)}
          >
            Submit Request
          </Button>
        </Stack>
      </Box>

      {selectedAssets.length > 0 && (
        <Paper sx={{ p: 1.5, px: 2, bgcolor: '#0F172A', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
          <Typography variant="subtitle2" sx={{ color: '#fff' }}>
            {selectedAssets.length} asset{selectedAssets.length > 1 ? 's' : ''} selected
          </Typography>
          <Stack direction="row" spacing={1}>
            <Button
              size="small"
              variant="contained"
              color="secondary"
              startIcon={<Printer size={14} />}
              onClick={() => setBatchStickerOpen(true)}
            >
              Print QR Stickers (A4)
            </Button>
            <Button size="small" variant="outlined" sx={{ color: '#CBD5E1', borderColor: '#334155' }} onClick={() => setSelectedIds([])}>
              Clear
            </Button>
          </Stack>
        </Paper>
      )}

      <Card sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2, mb: 2 }}>
          <TextField
            placeholder="Search code, equipment, serial, or holder..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ minWidth: { xs: '100%', sm: 320 }, flex: { sm: '1 1 320px' }, maxWidth: { sm: 380 } }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search size={16} color="#64748B" />
                </InputAdornment>
              ),
            }}
          />
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {STATUS_FILTERS.map((f) => {
              const cnt = f.value === '' ? totalCount : counts[f.value] || 0;
              return (
                <Chip
                  key={f.label}
                  label={`${f.label} (${cnt})`}
                  clickable
                  onClick={() => setStatusFilter(f.value)}
                  color={statusFilter === f.value ? 'primary' : 'default'}
                  variant={statusFilter === f.value ? 'filled' : 'outlined'}
                />
              );
            })}
          </Stack>
        </Box>

        <DataGrid
          rows={rows}
          columns={columns}
          loading={isLoading}
          autoHeight
          rowHeight={60}
          checkboxSelection
          disableRowSelectionOnClick
          rowSelectionModel={selectedIds}
          onRowSelectionModelChange={(ids) => setSelectedIds(ids)}
          pageSizeOptions={[10, 25, 50]}
          initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
          onRowClick={(params) => setInspectId(params.row.id)}
          slots={{
            noRowsOverlay: () => (
              <Box sx={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 3 }}>
                <Typography variant="body2">No assets match the current filter.</Typography>
              </Box>
            ),
          }}
          sx={{
            border: '1px solid #E2E8F0',
            borderRadius: 2,
            '& .MuiDataGrid-row': { cursor: 'pointer' },
            '& .MuiDataGrid-cell': { display: 'flex', alignItems: 'center' },
            '& .MuiDataGrid-columnHeaders': { bgcolor: '#F8FAFC' },
          }}
        />
      </Card>

      <AssetDrawer assetId={inspectId} onClose={closeDrawer} onNotify={setToastMsg} />
      <AssetFormDialog open={createOpen} onClose={closeCreate} onSaved={setToastMsg} />
      <SubmitRequestForm open={formOpen} onClose={() => setFormOpen(false)} onNotify={setToastMsg} />
      <StickerStudioDialog open={batchStickerOpen} assets={selectedAssets} onClose={() => setBatchStickerOpen(false)} />

      <Snackbar open={Boolean(toastMsg)} autoHideDuration={3500} onClose={() => setToastMsg('')}>
        <Alert severity="success" onClose={() => setToastMsg('')}>
          {toastMsg}
        </Alert>
      </Snackbar>
    </Box>
  );
}
