import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Box,
  Typography,
  Card,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Chip,
  TextField,
  Stack,
  InputAdornment,
  Button,
  Alert,
} from '@mui/material';
import { Search, ShieldCheck } from 'lucide-react';
import api from '../services/api';

const ENTITY_FILTERS = [
  { id: '', label: 'All Events' },
  { id: 'ASSET', label: 'Assets & Custody' },
  { id: 'USER', label: 'People & Exit' },
  { id: 'LOCATION', label: 'Floor Audits' },
];

export default function AuditLogPage() {
  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verification, setVerification] = useState(null);
  const [verifyError, setVerifyError] = useState('');

  const { data: logs = [], isLoading } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: async () => (await api.get('/audit-logs')).data.logs,
  });

  const verifyIntegrity = async () => {
    setVerifying(true);
    setVerification(null);
    setVerifyError('');
    try {
      const { data } = await api.get('/audit-logs/verify');
      setVerification(data);
    } catch (error) {
      setVerifyError(error?.response?.data?.message || 'Unable to verify audit trail integrity.');
    } finally {
      setVerifying(false);
    }
  };

  const filtered = logs.filter((log) => {
    if (entityFilter && log.entityType !== entityFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      log.summary?.toLowerCase().includes(q) ||
      log.action?.toLowerCase().includes(q) ||
      log.actor?.name?.toLowerCase().includes(q)
    );
  });

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2, flexWrap: 'wrap' }}>
        <Box>
          <Typography variant="h4">Audit Trail</Typography>
          <Typography variant="body2">Tamper-evident chronological record of custody, repairs, audits, and logins</Typography>
        </Box>
        <Button
          variant="outlined"
          startIcon={<ShieldCheck size={16} />}
          onClick={verifyIntegrity}
          disabled={verifying}
        >
          {verifying ? 'Verifying...' : 'Verify Integrity'}
        </Button>
      </Box>

      {verification && (
        <Alert severity={verification.valid ? 'success' : 'error'}>
          {verification.valid
            ? `Hash chain verified across ${verification.checked} chained event(s).`
            : `Integrity check failed: ${verification.problems.length} problem(s) across ${verification.checked} event(s).`}
        </Alert>
      )}
      {verifyError && <Alert severity="error">{verifyError}</Alert>}

      <Card sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2, mb: 2 }}>
          <TextField
            placeholder="Filter by action, user, or summary..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ minWidth: { xs: '100%', sm: 300 } }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search size={15} color="#64748B" />
                </InputAdornment>
              ),
            }}
          />
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {ENTITY_FILTERS.map((f) => (
              <Chip
                key={f.label}
                label={f.label}
                clickable
                onClick={() => setEntityFilter(f.id)}
                color={entityFilter === f.id ? 'primary' : 'default'}
                variant={entityFilter === f.id ? 'filled' : 'outlined'}
              />
            ))}
          </Stack>
        </Box>

        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Timestamp</TableCell>
                <TableCell>Action</TableCell>
                <TableCell>Actor</TableCell>
                <TableCell>Summary</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={4} align="center" sx={{ py: 4 }}>
                    Loading audit logs...
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} align="center" sx={{ py: 4 }}>
                    No matching audit events found.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((log) => (
                  <TableRow key={log.id} hover>
                    <TableCell sx={{ whiteSpace: 'nowrap', fontFamily: 'JetBrains Mono, monospace', fontSize: 12 }}>
                      {new Date(log.createdAt).toLocaleString('en-IN')}
                    </TableCell>
                    <TableCell>
                      <Chip size="small" label={log.action} variant="outlined" />
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{log.actor?.name || 'System'}</TableCell>
                    <TableCell>{log.summary}</TableCell>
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
