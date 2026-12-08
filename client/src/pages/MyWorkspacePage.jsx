import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Stack,
  Button,
  Chip,
  Alert,
  Snackbar,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
} from '@mui/material';
import { Laptop, CheckCircle2, Wrench, KeyRound, AlertTriangle, Inbox } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatusChip from '../components/common/StatusChip';
import ProcessChevron from '../components/common/ProcessChevron';

export default function MyWorkspacePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [toastMsg, setToastMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [issueAsset, setIssueAsset] = useState(null);
  const [issueForm, setIssueForm] = useState({ requestType: 'REPAIR', priority: 'MEDIUM', issue: '' });

  const { data, isLoading } = useQuery({
    queryKey: ['self-service', 'my-workspace'],
    queryFn: async () => (await api.get('/self-service/my-workspace')).data,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['self-service', 'my-workspace'] });
    queryClient.invalidateQueries({ queryKey: ['approvals'] });
  };

  const ackMutation = useMutation({
    mutationFn: (assetId) => api.post(`/self-service/assets/${assetId}/acknowledge`),
    onSuccess: () => {
      refresh();
      setToastMsg('Physical receipt acknowledged');
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Unable to acknowledge receipt'),
  });

  const reportMutation = useMutation({
    mutationFn: ({ assetId, payload }) => api.post(`/self-service/assets/${assetId}/report-issue`, payload),
    onSuccess: () => {
      refresh();
      setIssueAsset(null);
      setIssueForm({ requestType: 'REPAIR', priority: 'MEDIUM', issue: '' });
      setToastMsg('Request submitted to IT / Approvals');
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Unable to submit request'),
  });

  if (isLoading) {
    return (
      <Box sx={{ py: 6, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress size={26} />
      </Box>
    );
  }

  const assignedAssets = data?.assignedAssets || [];
  const assignedLicenses = data?.assignedLicenses || [];
  const myRequests = data?.myRequests || [];
  const recoveryClaims = data?.recoveryClaims || [];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Typography variant="h4">My Workspace</Typography>
        <Typography variant="body2">
          Signed in as {user?.name} ({user?.role}) · View your assigned equipment, acknowledge custody, and track requests
        </Typography>
      </Box>

      {errorMsg && <Alert severity="error" onClose={() => setErrorMsg('')}>{errorMsg}</Alert>}

      {recoveryClaims.some((c) => c.status === 'PENDING_SETTLEMENT') && (
        <Alert severity="warning" icon={<AlertTriangle size={18} />}>
          You have unsettled recovery claim(s). Contact HR or Finance to resolve before offboarding.
        </Alert>
      )}

      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Typography variant="h6" sx={{ mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
            <Laptop size={18} /> My Assigned Hardware ({assignedAssets.length})
          </Typography>
          {assignedAssets.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No hardware is currently assigned to your account.
            </Typography>
          ) : (
            <Stack spacing={1.25}>
              {assignedAssets.map((a) => (
                <Box key={a.id} sx={{ p: 2, borderRadius: 2, border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
                  <Box>
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                      <Typography variant="subtitle2" sx={{ fontWeight: 700, fontFamily: 'JetBrains Mono, monospace' }}>{a.assetCode}</Typography>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{a.name}</Typography>
                      <StatusChip status={a.status} />
                      {a.acknowledgedAt ? (
                        <Chip size="small" icon={<CheckCircle2 size={13} />} label="Receipt Acknowledged" color="success" variant="outlined" />
                      ) : (
                        <Chip size="small" label="Pending Acknowledgement" color="warning" variant="outlined" />
                      )}
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      {a.category?.name || 'Equipment'} · {a.location?.name || 'Location —'} · Condition: {a.condition}
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={1}>
                    {!a.acknowledgedAt && (
                      <Button
                        size="small"
                        variant="contained"
                        color="success"
                        startIcon={<CheckCircle2 size={14} />}
                        disabled={ackMutation.isPending}
                        onClick={() => ackMutation.mutate(a.id)}
                      >
                        Acknowledge Receipt
                      </Button>
                    )}
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<Wrench size={14} />}
                      onClick={() => setIssueAsset(a)}
                    >
                      Report Issue / Return
                    </Button>
                  </Stack>
                </Box>
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Typography variant="h6" sx={{ mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
            <KeyRound size={18} /> My Software Licenses ({assignedLicenses.length})
          </Typography>
          {assignedLicenses.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No software seats assigned to you.
            </Typography>
          ) : (
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {assignedLicenses.map((la) => (
                <Chip
                  key={la.id}
                  label={`${la.license?.name}${la.license?.publisher ? ` · ${la.license.publisher}` : ''}`}
                  variant="outlined"
                />
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Typography variant="h6" sx={{ mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
            <Inbox size={18} /> My Requests ({myRequests.length})
          </Typography>
          {myRequests.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              You have not submitted any requests yet.
            </Typography>
          ) : (
            <Stack spacing={1.5}>
              {myRequests.map((req) => (
                <Box key={req.id} sx={{ p: 2, borderRadius: 2, border: '1px solid #E2E8F0' }}>
                  <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" sx={{ mb: 1 }} flexWrap="wrap">
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{req.summary}</Typography>
                    <Chip size="small" label={req.status} color={req.status === 'EXECUTED' ? 'success' : req.status === 'REJECTED' ? 'error' : 'warning'} />
                  </Stack>
                  <ProcessChevron request={req} />
                </Box>
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(issueAsset)} onClose={() => setIssueAsset(null)} fullWidth maxWidth="xs">
        <DialogTitle>Report Issue / Request Return — {issueAsset?.assetCode}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1.5} sx={{ mt: 0.5 }}>
            <TextField select label="Request Type" value={issueForm.requestType} onChange={(e) => setIssueForm({ ...issueForm, requestType: e.target.value })} fullWidth>
              <MenuItem value="REPAIR">Report Damage / Repair Needed</MenuItem>
              <MenuItem value="RETURN">Request Asset Return</MenuItem>
            </TextField>
            {issueForm.requestType === 'REPAIR' && (
              <TextField select label="Priority" value={issueForm.priority} onChange={(e) => setIssueForm({ ...issueForm, priority: e.target.value })} fullWidth>
                {['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
              </TextField>
            )}
            <TextField
              label="Details"
              placeholder="Describe the issue or reason for return..."
              value={issueForm.issue}
              onChange={(e) => setIssueForm({ ...issueForm, issue: e.target.value })}
              multiline
              minRows={3}
              fullWidth
              required
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setIssueAsset(null)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!issueForm.issue.trim() || reportMutation.isPending}
            onClick={() => reportMutation.mutate({ assetId: issueAsset.id, payload: issueForm })}
          >
            Submit Request
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={Boolean(toastMsg)} autoHideDuration={3500} onClose={() => setToastMsg('')} message={toastMsg} />
    </Box>
  );
}
