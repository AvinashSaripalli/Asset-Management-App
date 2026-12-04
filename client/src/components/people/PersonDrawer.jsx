import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Drawer,
  Box,
  Typography,
  IconButton,
  Button,
  Divider,
  Chip,
  Stack,
  Paper,
  TextField,
  MenuItem,
  Alert,
  Skeleton,
} from '@mui/material';
import { X, ShieldCheck, Printer, CornerDownLeft, Clock, ExternalLink } from 'lucide-react';
import api from '../../services/api';

function printNoDuesCertificate(cert) {
  const win = window.open('', '_blank', 'width=760,height=800');
  if (!win) return;
  win.document.write(`
    <html><head><title>No-Dues Certificate ${cert.certificateNumber}</title>
    <style>body{font-family:Inter,Arial,sans-serif;padding:40px;color:#0F172A}
    .hdr{border-bottom:2px solid #0F172A;padding-bottom:16px;margin-bottom:24px}
    .badge{display:inline-block;background:#ECFDF5;color:#059669;border:1px solid #A7F3D0;padding:4px 10px;border-radius:6px;font-weight:700;font-size:12px}
    table{width:100%;border-collapse:collapse;margin:20px 0}th,td{padding:10px;border:1px solid #E2E8F0;text-align:left;font-size:13px}
    th{background:#F8FAFC}</style></head><body>
    <div class="hdr">
      <div class="badge">CLEARED & SETTLED</div>
      <h1 style="margin:10px 0 4px">IT ASSET CLEARANCE (NO-DUES) CERTIFICATE</h1>
      <div style="color:#64748B;font-size:13px">${cert.organizationName} · Ref: ${cert.certificateNumber}</div>
    </div>
    <p>This certifies that <strong>${cert.employeeName}</strong> (${cert.employeeId || 'Staff'}, ${cert.department || 'General'}) has returned and settled all assigned company assets as of <strong>${new Date(cert.clearedAt).toLocaleString('en-IN')}</strong>.</p>
    <table><thead><tr><th>Asset Code</th><th>Equipment Reclaimed</th></tr></thead><tbody>
      ${cert.reclaimedAssets.length === 0 ? '<tr><td colspan="2">No pending hardware was held at exit.</td></tr>' : cert.reclaimedAssets.map((a) => `<tr><td>${a.assetCode}</td><td>${a.name}</td></tr>`).join('')}
    </tbody></table>
    <p style="font-size:13px;color:#475569"><strong>Remarks:</strong> ${cert.remarks}</p>
    <p style="margin-top:40px;font-size:13px"><strong>Approved By:</strong> ${cert.clearedBy}</p>
    <script>window.onload=()=>{window.print()}</script></body></html>
  `);
  win.document.close();
}

export default function PersonDrawer({ personId, onClose, onNotify }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [exitMode, setExitMode] = useState(false);
  const [condition, setCondition] = useState('GOOD');
  const [remarks, setRemarks] = useState('');
  const [certificate, setCertificate] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const { data: person, isLoading } = useQuery({
    queryKey: ['person-custody', personId],
    queryFn: async () => (await api.get(`/users/${personId}/custody`)).data.person,
    enabled: Boolean(personId),
  });

  useEffect(() => {
    setExitMode(false);
    setCertificate(null);
    setErrorMsg('');
    setRemarks('');
  }, [personId]);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['users'] });
    queryClient.invalidateQueries({ queryKey: ['person-custody', personId] });
    queryClient.invalidateQueries({ queryKey: ['assets'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
  };

  const returnSingle = useMutation({
    mutationFn: (assetId) => api.post(`/assets/${assetId}/return`, { condition: 'GOOD', notes: `Returned by ${person?.name}` }),
    onSuccess: () => {
      refresh();
      onNotify?.('Asset checked back into IT stock');
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Return failed'),
  });

  const exitMutation = useMutation({
    mutationFn: (payload) => api.post(`/users/${personId}/exit-clearance`, payload),
    onSuccess: (res) => {
      refresh();
      setExitMode(false);
      setCertificate(res.data.noDuesCertificate);
      onNotify?.(`Exit clearance completed for ${res.data.user.name}`);
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Exit clearance failed'),
  });

  return (
    <Drawer anchor="right" open={Boolean(personId)} onClose={onClose} PaperProps={{ sx: { width: { xs: '100%', sm: 460 } } }}>
      <Box sx={{ p: 2.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #E2E8F0' }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="caption" color="secondary.main" sx={{ fontWeight: 700, fontFamily: 'JetBrains Mono, monospace' }}>
            {person?.employeeId || 'CUSTODIAN'}
          </Typography>
          <Typography variant="h6" noWrap>
            {person?.name || 'Loading...'}
          </Typography>
        </Box>
        <IconButton size="small" onClick={onClose}>
          <X size={18} />
        </IconButton>
      </Box>

      {isLoading || !person ? (
        <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Skeleton variant="rounded" height={45} />
          <Skeleton variant="rounded" height={110} />
        </Box>
      ) : (
        <Box sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2.25, overflowY: 'auto' }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" noWrap>{person.email}</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                {[person.department, person.designation, person.phone].filter(Boolean).join(' · ') || 'Staff'}
              </Typography>
            </Box>
            <Chip
              size="small"
              label={person.status}
              color={person.status === 'EXITED' ? 'default' : 'success'}
              variant="outlined"
            />
          </Box>

          {errorMsg && <Alert severity="error">{errorMsg}</Alert>}

          {certificate && (
            <Alert
              severity="success"
              action={
                <Button size="small" color="inherit" startIcon={<Printer size={14} />} onClick={() => printNoDuesCertificate(certificate)}>
                  Print Slip
                </Button>
              }
            >
              No-Dues Cleared ({certificate.certificateNumber})
            </Alert>
          )}

          {person.status !== 'EXITED' && !exitMode && (
            <Button variant="outlined" color="error" startIcon={<ShieldCheck size={16} />} onClick={() => setExitMode(true)}>
              Process HR Exit Clearance
            </Button>
          )}

          {exitMode && (
            <Paper sx={{ p: 2, bgcolor: '#FEF2F2', borderColor: '#FECACA' }}>
              <Typography variant="subtitle2" color="error.main" sx={{ mb: 1 }}>
                Exit Clearance Gatekeeper
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                {person.assignedAssets.length > 0
                  ? `${person.assignedAssets.length} active asset(s) will be reclaimed back to Available stock upon clearance.`
                  : 'Zero active hardware held. Ready to issue No-Dues Clearance.'}
              </Typography>
              <Stack spacing={1.5}>
                {person.assignedAssets.length > 0 && (
                  <TextField select label="Returned Condition" value={condition} onChange={(e) => setCondition(e.target.value)} fullWidth>
                    {['NEW', 'GOOD', 'FAIR', 'DAMAGED'].map((c) => (
                      <MenuItem key={c} value={c}>
                        {c}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
                <TextField label="Clearance Remarks" value={remarks} onChange={(e) => setRemarks(e.target.value)} fullWidth />
                <Stack direction="row" spacing={1}>
                  <Button variant="outlined" fullWidth onClick={() => setExitMode(false)}>
                    Cancel
                  </Button>
                  <Button
                    variant="contained"
                    color="error"
                    fullWidth
                    disabled={exitMutation.isPending}
                    onClick={() => exitMutation.mutate({ reclaimAll: true, condition, remarks })}
                  >
                    {exitMutation.isPending ? 'Clearing...' : 'Reclaim & Clear Exit'}
                  </Button>
                </Stack>
              </Stack>
            </Paper>
          )}

          <Divider />

          <Box>
            <Typography variant="subtitle2" sx={{ mb: 1.25 }}>
              Currently Held Equipment ({person.assignedAssets.length})
            </Typography>
            {person.assignedAssets.length === 0 ? (
              <Typography variant="body2">No company assets assigned.</Typography>
            ) : (
              <Stack spacing={1}>
                {person.assignedAssets.map((a) => (
                  <Paper key={a.id} sx={{ p: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" noWrap sx={{ fontWeight: 700, color: 'text.primary' }}>
                        {a.assetCode} · {a.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {a.category?.name} · Condition: {a.condition}
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={0.5} flexShrink={0}>
                      <IconButton
                        size="small"
                        title="Open Asset Details"
                        onClick={() => {
                          onClose();
                          navigate(`/assets?inspect=${a.id}`);
                        }}
                      >
                        <ExternalLink size={14} />
                      </IconButton>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<CornerDownLeft size={13} />}
                        disabled={returnSingle.isPending}
                        onClick={() => returnSingle.mutate(a.id)}
                      >
                        Return
                      </Button>
                    </Stack>
                  </Paper>
                ))}
              </Stack>
            )}
          </Box>

          {(person.custodyHeld || []).length > 0 && (
            <>
              <Divider />
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 1.25, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Clock size={14} /> Custody History
                </Typography>
                <Stack spacing={1}>
                  {person.custodyHeld.map((ev) => (
                    <Box key={ev.id} sx={{ p: 1.25, borderRadius: 2, border: '1px solid #F1F5F9', bgcolor: '#FAFAFA' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="caption" sx={{ fontWeight: 700 }}>
                          {ev.eventType} · {ev.asset?.assetCode}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {new Date(ev.createdAt).toLocaleDateString('en-IN')}
                        </Typography>
                      </Box>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                        {ev.asset?.name} · By {ev.performedBy?.name}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              </Box>
            </>
          )}
        </Box>
      )}
    </Drawer>
  );
}
