import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Typography,
  Tabs,
  Tab,
  Card,
  CardContent,
  Stack,
  Button,
  Chip,
  LinearProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  Alert,
  Snackbar,
  CircularProgress,
  Divider,
} from '@mui/material';
import { FileCheck2, KeyRound, Building, Plus, UserPlus, UserMinus } from 'lucide-react';
import api from '../services/api';
import { useMoney } from '../hooks/useMoney';
import { useAuth } from '../context/AuthContext';
import { PERMISSIONS, can } from '../permissions';

const COMPLIANCE_COLOR = {
  COMPLIANT: 'success',
  NEAR_CAPACITY: 'warning',
  OVER_ALLOCATED: 'error',
};

const CONTRACT_STATUS_COLOR = {
  ACTIVE: 'success',
  EXPIRING: 'warning',
  EXPIRED: 'error',
  CANCELLED: 'default',
};

export default function ContractsLicensesPage() {
  const { user } = useAuth();
  const { format } = useMoney();
  const queryClient = useQueryClient();
  const canManage = can(user, PERMISSIONS.SETTINGS_MANAGE);
  const canIssue = can(user, PERMISSIONS.ASSET_ISSUE);

  const [tab, setTab] = useState('licenses');
  const [toastMsg, setToastMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [vendorOpen, setVendorOpen] = useState(false);
  const [vendorForm, setVendorForm] = useState({ name: '', contactName: '', contactEmail: '', contactPhone: '', slaTier: 'STANDARD' });

  const [contractOpen, setContractOpen] = useState(false);
  const [contractForm, setContractForm] = useState({
    vendorId: '',
    contractNumber: '',
    title: '',
    contractType: 'AMC',
    startDate: '',
    endDate: '',
    annualCost: '',
    noticeDays: 30,
  });

  const [licenseOpen, setLicenseOpen] = useState(false);
  const [licenseForm, setLicenseForm] = useState({
    name: '',
    publisher: '',
    vendorId: '',
    contractId: '',
    licenseType: 'PER_USER',
    totalSeats: 10,
    costPerSeat: '',
    renewalDate: '',
  });

  const [assignTarget, setAssignTarget] = useState(null);
  const [assignForm, setAssignForm] = useState({ userId: '', notes: '' });

  const { data: vendors = [], isLoading: vendorsLoading } = useQuery({
    queryKey: ['governance', 'vendors'],
    queryFn: async () => (await api.get('/governance/vendors')).data.vendors,
  });

  const { data: contracts = [], isLoading: contractsLoading } = useQuery({
    queryKey: ['governance', 'contracts'],
    queryFn: async () => (await api.get('/governance/contracts')).data.contracts,
  });

  const { data: licenses = [], isLoading: licensesLoading } = useQuery({
    queryKey: ['governance', 'licenses'],
    queryFn: async () => (await api.get('/governance/licenses')).data.licenses,
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: async () => (await api.get('/users')).data.users || [],
    enabled: Boolean(assignTarget),
  });

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['governance'] });
    queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
  };

  const createVendorMut = useMutation({
    mutationFn: (payload) => api.post('/governance/vendors', payload),
    onSuccess: () => {
      refreshAll();
      setVendorOpen(false);
      setVendorForm({ name: '', contactName: '', contactEmail: '', contactPhone: '', slaTier: 'STANDARD' });
      setToastMsg('Vendor registered');
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Failed to add vendor'),
  });

  const createContractMut = useMutation({
    mutationFn: (payload) => api.post('/governance/contracts', payload),
    onSuccess: () => {
      refreshAll();
      setContractOpen(false);
      setContractForm({ vendorId: '', contractNumber: '', title: '', contractType: 'AMC', startDate: '', endDate: '', annualCost: '', noticeDays: 30 });
      setToastMsg('Contract added');
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Failed to add contract'),
  });

  const createLicenseMut = useMutation({
    mutationFn: (payload) => api.post('/governance/licenses', payload),
    onSuccess: () => {
      refreshAll();
      setLicenseOpen(false);
      setLicenseForm({ name: '', publisher: '', vendorId: '', contractId: '', licenseType: 'PER_USER', totalSeats: 10, costPerSeat: '', renewalDate: '' });
      setToastMsg('Software license created');
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Failed to add license'),
  });

  const assignSeatMut = useMutation({
    mutationFn: ({ licenseId, payload }) => api.post(`/governance/licenses/${licenseId}/assign`, payload),
    onSuccess: () => {
      refreshAll();
      setAssignTarget(null);
      setAssignForm({ userId: '', notes: '' });
      setToastMsg('License seat assigned');
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Failed to assign seat'),
  });

  const revokeSeatMut = useMutation({
    mutationFn: ({ licenseId, assignmentId }) => api.post(`/governance/licenses/${licenseId}/revoke/${assignmentId}`),
    onSuccess: () => {
      refreshAll();
      setToastMsg('License seat reclaimed');
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Failed to reclaim seat'),
  });

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h4">Contracts & Software Licenses</Typography>
          <Typography variant="body2">
            Govern software seat compliance, AMC/warranty renewals, and vendor SLAs
          </Typography>
        </Box>
        {canManage && (
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" startIcon={<Plus size={16} />} onClick={() => setVendorOpen(true)}>
              Add Vendor
            </Button>
            <Button variant="outlined" startIcon={<Plus size={16} />} onClick={() => setContractOpen(true)}>
              Add Contract
            </Button>
            <Button variant="contained" startIcon={<Plus size={16} />} onClick={() => setLicenseOpen(true)}>
              Add License
            </Button>
          </Stack>
        )}
      </Box>

      {errorMsg && (
        <Alert severity="error" onClose={() => setErrorMsg('')}>
          {errorMsg}
        </Alert>
      )}

      <Card>
        <Tabs value={tab} onChange={(_e, v) => setTab(v)} sx={{ px: 2, borderBottom: '1px solid #E2E8F0' }}>
          <Tab value="licenses" label={`Software & SaaS (${licenses.length})`} icon={<KeyRound size={15} />} iconPosition="start" />
          <Tab value="contracts" label={`AMC & Contracts (${contracts.length})`} icon={<FileCheck2 size={15} />} iconPosition="start" />
          <Tab value="vendors" label={`Vendors (${vendors.length})`} icon={<Building size={15} />} iconPosition="start" />
        </Tabs>

        <CardContent sx={{ p: 2.5 }}>
          {tab === 'licenses' && (
            licensesLoading ? (
              <Box sx={{ py: 5, display: 'flex', justifyContent: 'center' }}><CircularProgress size={24} /></Box>
            ) : licenses.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 5, textAlign: 'center' }}>
                No software licenses recorded yet. Add a license to track seat allocations and renewals.
              </Typography>
            ) : (
              <Stack spacing={1.5}>
                {licenses.map((lic) => {
                  const pct = lic.totalSeats > 0 ? Math.min(100, Math.round((lic.usedSeats / lic.totalSeats) * 100)) : 0;
                  return (
                    <Box key={lic.id} sx={{ p: 2, borderRadius: 2, border: '1px solid #E2E8F0' }}>
                      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={1.5} alignItems={{ sm: 'center' }}>
                        <Box>
                          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{lic.name}</Typography>
                            <Chip size="small" label={lic.licenseType.replaceAll('_', ' ')} variant="outlined" />
                            <Chip size="small" label={lic.complianceStatus.replaceAll('_', ' ')} color={COMPLIANCE_COLOR[lic.complianceStatus]} />
                          </Stack>
                          <Typography variant="caption" color="text.secondary">
                            {lic.publisher || 'Publisher —'} · {lic.usedSeats} / {lic.totalSeats} seats used · {format(lic.costPerSeat)} / seat
                            {lic.renewalDate ? ` · Renews ${new Date(lic.renewalDate).toLocaleDateString('en-IN')}` : ''}
                          </Typography>
                        </Box>
                        {canIssue && (
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<UserPlus size={14} />}
                            disabled={lic.availableSeats <= 0}
                            onClick={() => setAssignTarget(lic)}
                          >
                            Assign Seat
                          </Button>
                        )}
                      </Stack>
                      <LinearProgress variant="determinate" value={pct} sx={{ mt: 1.25, height: 6, borderRadius: 3, bgcolor: '#F1F5F9' }} />
                      {lic.assignments.length > 0 && (
                        <>
                          <Divider sx={{ my: 1.25 }} />
                          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                            {lic.assignments.map((a) => (
                              <Chip
                                key={a.id}
                                size="small"
                                label={a.user?.name || a.asset?.assetCode || 'Assigned'}
                                onDelete={canIssue ? () => revokeSeatMut.mutate({ licenseId: lic.id, assignmentId: a.id }) : undefined}
                                deleteIcon={<UserMinus size={13} />}
                                variant="outlined"
                              />
                            ))}
                          </Stack>
                        </>
                      )}
                    </Box>
                  );
                })}
              </Stack>
            )
          )}

          {tab === 'contracts' && (
            contractsLoading ? (
              <Box sx={{ py: 5, display: 'flex', justifyContent: 'center' }}><CircularProgress size={24} /></Box>
            ) : contracts.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 5, textAlign: 'center' }}>
                No vendor contracts or AMCs recorded yet.
              </Typography>
            ) : (
              <Stack spacing={1.25}>
                {contracts.map((c) => (
                  <Box key={c.id} sx={{ p: 2, borderRadius: 2, border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5 }}>
                    <Box>
                      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                        <Typography variant="subtitle2" sx={{ fontWeight: 700, fontFamily: 'JetBrains Mono, monospace' }}>{c.contractNumber}</Typography>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{c.title}</Typography>
                        <Chip size="small" label={c.contractType.replaceAll('_', ' ')} variant="outlined" />
                        <Chip size="small" label={c.computedStatus} color={CONTRACT_STATUS_COLOR[c.computedStatus]} />
                      </Stack>
                      <Typography variant="caption" color="text.secondary">
                        Vendor: {c.vendor?.name} ({c.vendor?.slaTier} SLA) · {format(c.annualCost)}/yr · Ends {new Date(c.endDate).toLocaleDateString('en-IN')}
                        {c.daysRemaining >= 0 ? ` (${c.daysRemaining}d left)` : ` (${Math.abs(c.daysRemaining)}d overdue)`}
                      </Typography>
                    </Box>
                  </Box>
                ))}
              </Stack>
            )
          )}

          {tab === 'vendors' && (
            vendorsLoading ? (
              <Box sx={{ py: 5, display: 'flex', justifyContent: 'center' }}><CircularProgress size={24} /></Box>
            ) : vendors.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 5, textAlign: 'center' }}>
                No vendors registered yet.
              </Typography>
            ) : (
              <Stack spacing={1.25}>
                {vendors.map((v) => (
                  <Box key={v.id} sx={{ p: 2, borderRadius: 2, border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                    <Box>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{v.name}</Typography>
                        <Chip size="small" label={`${v.slaTier} SLA`} color={v.slaTier === 'GOLD' ? 'warning' : 'default'} variant="outlined" />
                      </Stack>
                      <Typography variant="caption" color="text.secondary">
                        {[v.contactName, v.contactEmail, v.contactPhone].filter(Boolean).join(' · ') || 'No contact info'}
                      </Typography>
                    </Box>
                    <Typography variant="caption" color="text.secondary">
                      {v._count?.contracts || 0} contract(s) · {v._count?.licenses || 0} license(s)
                    </Typography>
                  </Box>
                ))}
              </Stack>
            )
          )}
        </CardContent>
      </Card>

      {/* Add Vendor Dialog */}
      <Dialog open={vendorOpen} onClose={() => setVendorOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Register Vendor</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1.5} sx={{ mt: 0.5 }}>
            <TextField label="Vendor Name" value={vendorForm.name} onChange={(e) => setVendorForm({ ...vendorForm, name: e.target.value })} fullWidth required />
            <TextField select label="SLA Tier" value={vendorForm.slaTier} onChange={(e) => setVendorForm({ ...vendorForm, slaTier: e.target.value })} fullWidth>
              {['GOLD', 'SILVER', 'STANDARD'].map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
            </TextField>
            <TextField label="Contact Name" value={vendorForm.contactName} onChange={(e) => setVendorForm({ ...vendorForm, contactName: e.target.value })} fullWidth />
            <TextField label="Contact Email" value={vendorForm.contactEmail} onChange={(e) => setVendorForm({ ...vendorForm, contactEmail: e.target.value })} fullWidth />
            <TextField label="Contact Phone" value={vendorForm.contactPhone} onChange={(e) => setVendorForm({ ...vendorForm, contactPhone: e.target.value })} fullWidth />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setVendorOpen(false)}>Cancel</Button>
          <Button variant="contained" disabled={!vendorForm.name.trim() || createVendorMut.isPending} onClick={() => createVendorMut.mutate(vendorForm)}>
            Save Vendor
          </Button>
        </DialogActions>
      </Dialog>

      {/* Add Contract Dialog */}
      <Dialog open={contractOpen} onClose={() => setContractOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Add AMC / Vendor Contract</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1.5} sx={{ mt: 0.5 }}>
            <TextField select label="Vendor" value={contractForm.vendorId} onChange={(e) => setContractForm({ ...contractForm, vendorId: e.target.value })} fullWidth required>
              {vendors.map((v) => <MenuItem key={v.id} value={v.id}>{v.name}</MenuItem>)}
            </TextField>
            <Stack direction="row" spacing={1.5}>
              <TextField label="Contract Number" value={contractForm.contractNumber} onChange={(e) => setContractForm({ ...contractForm, contractNumber: e.target.value })} fullWidth required />
              <TextField select label="Type" value={contractForm.contractType} onChange={(e) => setContractForm({ ...contractForm, contractType: e.target.value })} fullWidth>
                {['AMC', 'WARRANTY', 'LEASE', 'SAAS_AGREEMENT', 'SUPPORT'].map((t) => <MenuItem key={t} value={t}>{t.replaceAll('_', ' ')}</MenuItem>)}
              </TextField>
            </Stack>
            <TextField label="Title / Scope" value={contractForm.title} onChange={(e) => setContractForm({ ...contractForm, title: e.target.value })} fullWidth required />
            <Stack direction="row" spacing={1.5}>
              <TextField type="date" label="Start Date" InputLabelProps={{ shrink: true }} value={contractForm.startDate} onChange={(e) => setContractForm({ ...contractForm, startDate: e.target.value })} fullWidth required />
              <TextField type="date" label="End Date" InputLabelProps={{ shrink: true }} value={contractForm.endDate} onChange={(e) => setContractForm({ ...contractForm, endDate: e.target.value })} fullWidth required />
            </Stack>
            <Stack direction="row" spacing={1.5}>
              <TextField type="number" label="Annual Cost" value={contractForm.annualCost} onChange={(e) => setContractForm({ ...contractForm, annualCost: e.target.value })} fullWidth />
              <TextField type="number" label="Renewal Notice (Days)" value={contractForm.noticeDays} onChange={(e) => setContractForm({ ...contractForm, noticeDays: e.target.value })} fullWidth />
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setContractOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!contractForm.vendorId || !contractForm.contractNumber || !contractForm.title || !contractForm.startDate || !contractForm.endDate || createContractMut.isPending}
            onClick={() => createContractMut.mutate(contractForm)}
          >
            Save Contract
          </Button>
        </DialogActions>
      </Dialog>

      {/* Add License Dialog */}
      <Dialog open={licenseOpen} onClose={() => setLicenseOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Add Software / SaaS License</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1.5} sx={{ mt: 0.5 }}>
            <TextField label="Software Name" placeholder="e.g. Microsoft 365 Business" value={licenseForm.name} onChange={(e) => setLicenseForm({ ...licenseForm, name: e.target.value })} fullWidth required />
            <Stack direction="row" spacing={1.5}>
              <TextField label="Publisher" value={licenseForm.publisher} onChange={(e) => setLicenseForm({ ...licenseForm, publisher: e.target.value })} fullWidth />
              <TextField select label="License Type" value={licenseForm.licenseType} onChange={(e) => setLicenseForm({ ...licenseForm, licenseType: e.target.value })} fullWidth>
                {['PER_USER', 'PER_DEVICE', 'SITE', 'SUBSCRIPTION'].map((t) => <MenuItem key={t} value={t}>{t.replaceAll('_', ' ')}</MenuItem>)}
              </TextField>
            </Stack>
            <Stack direction="row" spacing={1.5}>
              <TextField type="number" label="Total Seats" value={licenseForm.totalSeats} onChange={(e) => setLicenseForm({ ...licenseForm, totalSeats: e.target.value })} fullWidth required />
              <TextField type="number" label="Cost Per Seat" value={licenseForm.costPerSeat} onChange={(e) => setLicenseForm({ ...licenseForm, costPerSeat: e.target.value })} fullWidth />
            </Stack>
            <TextField type="date" label="Renewal Date (optional)" InputLabelProps={{ shrink: true }} value={licenseForm.renewalDate} onChange={(e) => setLicenseForm({ ...licenseForm, renewalDate: e.target.value })} fullWidth />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setLicenseOpen(false)}>Cancel</Button>
          <Button variant="contained" disabled={!licenseForm.name.trim() || createLicenseMut.isPending} onClick={() => createLicenseMut.mutate(licenseForm)}>
            Save License
          </Button>
        </DialogActions>
      </Dialog>

      {/* Assign Seat Dialog */}
      <Dialog open={Boolean(assignTarget)} onClose={() => setAssignTarget(null)} fullWidth maxWidth="xs">
        <DialogTitle>Assign Seat — {assignTarget?.name}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1.5} sx={{ mt: 0.5 }}>
            <TextField select label="Staff Member" value={assignForm.userId} onChange={(e) => setAssignForm({ ...assignForm, userId: e.target.value })} fullWidth required>
              {users.filter((u) => u.status === 'ACTIVE').map((u) => (
                <MenuItem key={u.id} value={u.id}>{u.name} ({u.email})</MenuItem>
              ))}
            </TextField>
            <TextField label="Notes (optional)" value={assignForm.notes} onChange={(e) => setAssignForm({ ...assignForm, notes: e.target.value })} fullWidth />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAssignTarget(null)}>Cancel</Button>
          <Button variant="contained" disabled={!assignForm.userId || assignSeatMut.isPending} onClick={() => assignSeatMut.mutate({ licenseId: assignTarget.id, payload: assignForm })}>
            Assign Seat
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={Boolean(toastMsg)} autoHideDuration={3500} onClose={() => setToastMsg('')} message={toastMsg} />
    </Box>
  );
}
