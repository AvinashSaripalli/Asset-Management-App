import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid2 as Grid,
  Chip,
  Stack,
  Button,
  TextField,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  InputAdornment,
} from '@mui/material';
import { Download, Printer, Search } from 'lucide-react';
import api from '../services/api';
import StatusChip from '../components/common/StatusChip';

const REPORT_TYPES = [
  { id: 'register', label: 'Asset Register' },
  { id: 'valuation', label: 'Valuation & Depreciation' },
  { id: 'repairs', label: 'Maintenance & TCO' },
  { id: 'warranty', label: 'Warranty Coverage' },
  { id: 'disposal', label: 'Disposal Register' },
];

const formatINR = (val) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val || 0);

const COLUMNS_BY_TYPE = {
  register: [
    { key: 'assetCode', label: 'Code' },
    { key: 'name', label: 'Equipment' },
    { key: 'category', label: 'Category' },
    { key: 'location', label: 'Location' },
    { key: 'holder', label: 'Custodian' },
    { key: 'status', label: 'Status' },
    { key: 'purchasePrice', label: 'Purchase Cost', money: true },
  ],
  valuation: [
    { key: 'assetCode', label: 'Code' },
    { key: 'name', label: 'Equipment' },
    { key: 'method', label: 'Method' },
    { key: 'purchaseDate', label: 'Purchased' },
    { key: 'purchasePrice', label: 'Purchase Cost', money: true },
    { key: 'depreciation', label: 'Depreciation', money: true },
    { key: 'bookValue', label: 'Book Value', money: true },
  ],
  repairs: [
    { key: 'assetCode', label: 'Code' },
    { key: 'name', label: 'Equipment' },
    { key: 'ticketCount', label: 'Tickets' },
    { key: 'purchasePrice', label: 'Purchase Cost', money: true },
    { key: 'repairSpend', label: 'Repair Spend', money: true },
    { key: 'tco', label: 'Total TCO', money: true },
    { key: 'flag', label: 'Health Flag' },
  ],
  warranty: [
    { key: 'assetCode', label: 'Code' },
    { key: 'name', label: 'Equipment' },
    { key: 'vendor', label: 'Vendor' },
    { key: 'warrantyEnd', label: 'Expiry Date' },
    { key: 'daysLeft', label: 'Remaining' },
    { key: 'coverageStatus', label: 'Status' },
  ],
  disposal: [
    { key: 'assetCode', label: 'Code' },
    { key: 'name', label: 'Equipment' },
    { key: 'method', label: 'Method' },
    { key: 'disposedAt', label: 'Date' },
    { key: 'purchasePrice', label: 'Original Cost', money: true },
    { key: 'salvageValue', label: 'Salvage', money: true },
    { key: 'notes', label: 'Notes' },
  ],
};

function renderCellValue(col, row) {
  const val = row[col.key];
  if (col.money) return formatINR(val);
  if (col.key === 'status') return <StatusChip status={val} />;
  if (col.key === 'coverageStatus') {
    const color = val === 'Expired' ? 'error' : val === 'Expiring Soon' ? 'warning' : 'success';
    return <Chip size="small" label={val} color={color} variant="outlined" />;
  }
  if (col.key === 'flag') {
    return (
      <Chip
        size="small"
        label={val}
        color={val === 'Replace Recommended' ? 'error' : 'success'}
        variant="outlined"
      />
    );
  }
  if (col.key === 'daysLeft') {
    const d = Number(val);
    return d < 0 ? `Expired (${Math.abs(d)}d ago)` : `${d} days`;
  }
  return String(val ?? '—');
}

export default function ReportsPage() {
  const [type, setType] = useState('register');
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['report', type],
    queryFn: async () => (await api.get(`/reports/${type}`)).data,
  });

  const cols = COLUMNS_BY_TYPE[type] || [];
  const rawRows = data?.rows || [];
  const filteredRows = search.trim()
    ? rawRows.filter((row) =>
        Object.values(row).some((v) => String(v ?? '').toLowerCase().includes(search.toLowerCase().trim()))
      )
    : rawRows;

  const exportCsv = () => {
    if (filteredRows.length === 0) return;
    const headers = cols.map((c) => c.label);
    const lines = filteredRows.map((row) =>
      cols.map((c) => `"${String(row[c.key] ?? '').replace(/"/g, '""')}"`).join(',')
    );
    const blob = new Blob([[headers.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `eam_${type}_report_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h4">Reports & Financial Valuation</Typography>
          <Typography variant="body2">Audit-ready register, depreciation, repair spend, warranty, and disposal reports</Typography>
        </Box>
        <Stack direction="row" spacing={1.5} className="no-print">
          <Button variant="outlined" startIcon={<Printer size={15} />} onClick={() => window.print()}>
            Print
          </Button>
          <Button variant="contained" startIcon={<Download size={15} />} disabled={filteredRows.length === 0} onClick={exportCsv}>
            Export CSV
          </Button>
        </Stack>
      </Box>

      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap className="no-print">
        {REPORT_TYPES.map((r) => (
          <Chip
            key={r.id}
            label={r.label}
            clickable
            onClick={() => {
              setType(r.id);
              setSearch('');
            }}
            color={type === r.id ? 'primary' : 'default'}
            variant={type === r.id ? 'filled' : 'outlined'}
          />
        ))}
      </Stack>

      <Grid container spacing={2}>
        {(data?.summary || []).map((card) => (
          <Grid size={{ xs: 12, sm: 6, md: 3 }} key={card.label}>
            <Card>
              <CardContent sx={{ p: 2 }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                  {card.label}
                </Typography>
                <Typography variant="h5" sx={{ mt: 0.5 }}>
                  {card.isCurrency ? formatINR(card.value) : card.value}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Card sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, gap: 2, flexWrap: 'wrap' }}>
          <Typography variant="h6">{data?.title || 'Report'}</Typography>
          <TextField
            className="no-print"
            placeholder="Filter report rows..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ minWidth: { xs: '100%', sm: 260 } }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search size={15} color="#64748B" />
                </InputAdornment>
              ),
            }}
          />
        </Box>

        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                {cols.map((c) => (
                  <TableCell key={c.key} sx={{ whiteSpace: 'nowrap' }}>{c.label}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={cols.length} align="center" sx={{ py: 4 }}>
                    Generating report...
                  </TableCell>
                </TableRow>
              ) : filteredRows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={cols.length} align="center" sx={{ py: 4 }}>
                    No records match this report.
                  </TableCell>
                </TableRow>
              ) : (
                filteredRows.map((row) => (
                  <TableRow key={row.id} hover>
                    {cols.map((c) => (
                      <TableCell
                        key={c.key}
                        sx={
                          c.key === 'assetCode'
                            ? { fontFamily: 'JetBrains Mono, monospace', fontWeight: 700, whiteSpace: 'nowrap' }
                            : c.money || c.key === 'warrantyEnd' || c.key === 'disposedAt'
                              ? { whiteSpace: 'nowrap' }
                              : undefined
                        }
                      >
                        {renderCellValue(c, row)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Box>
      </Card>
    </Box>
  );
}
