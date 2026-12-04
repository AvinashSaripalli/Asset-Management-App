import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Typography,
  Button,
  Card,
  TextField,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Stack,
  InputAdornment,
  Alert,
  Snackbar,
} from '@mui/material';
import { Search, UserPlus } from 'lucide-react';
import api from '../services/api';
import PersonDrawer from '../components/people/PersonDrawer';

const FILTERS = [
  { id: 'ALL', label: 'All' },
  { id: 'ACTIVE', label: 'Active' },
  { id: 'HOLDING', label: 'Holding Equipment' },
  { id: 'EXITED', label: 'Exited' },
];

export default function PeoplePage() {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState('ALL');
  const [openAdd, setOpenAdd] = useState(false);
  const [selectedPersonId, setSelectedPersonId] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', department: '', designation: '', phone: '' });
  const [errorMsg, setErrorMsg] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const queryClient = useQueryClient();

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['users', search],
    queryFn: async () => (await api.get('/users', { params: { search } })).data.users,
  });

  const filteredUsers = users.filter((u) => {
    if (filterMode === 'ACTIVE') return u.status === 'ACTIVE';
    if (filterMode === 'EXITED') return u.status === 'EXITED';
    if (filterMode === 'HOLDING') return (u.assignedAssets?.length || 0) > 0;
    return true;
  });

  const addMutation = useMutation({
    mutationFn: (payload) => api.post('/users/custodians', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setOpenAdd(false);
      setForm({ name: '', email: '', department: '', designation: '', phone: '' });
      setErrorMsg('');
      setToastMsg('Employee added to custodian roster');
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Failed to add employee'),
  });

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h4">People & Custodians</Typography>
          <Typography variant="body2">Click any person to inspect equipment holdings or process exit clearance</Typography>
        </Box>
        <Button variant="contained" startIcon={<UserPlus size={16} />} onClick={() => setOpenAdd(true)}>
          Add Employee
        </Button>
      </Box>

      <Card sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2, mb: 2 }}>
          <TextField
            placeholder="Search name, ID, email, or dept..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ minWidth: { xs: '100%', sm: 290 }, flex: { sm: '1 1 290px' }, maxWidth: { sm: 360 } }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search size={16} color="#64748B" />
                </InputAdornment>
              ),
            }}
          />
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {FILTERS.map((f) => (
              <Chip
                key={f.id}
                label={f.label}
                clickable
                onClick={() => setFilterMode(f.id)}
                color={filterMode === f.id ? 'primary' : 'default'}
                variant={filterMode === f.id ? 'filled' : 'outlined'}
              />
            ))}
          </Stack>
        </Box>

        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Employee</TableCell>
                <TableCell>Department</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Assigned Hardware</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={4} align="center" sx={{ py: 4 }}>
                    Loading personnel...
                  </TableCell>
                </TableRow>
              ) : filteredUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} align="center" sx={{ py: 4 }}>
                    <Typography variant="body2">No personnel match the selected filter.</Typography>
                  </TableCell>
                </TableRow>
              ) : (
                filteredUsers.map((u) => (
                  <TableRow
                    key={u.id}
                    hover
                    sx={{ cursor: 'pointer' }}
                    onClick={() => setSelectedPersonId(u.id)}
                  >
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>
                        {u.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {u.employeeId || '—'} · {u.email}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{u.department || '—'}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {u.designation || ''}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.75}>
                        <Chip
                          size="small"
                          label={u.status}
                          color={u.status === 'EXITED' ? 'default' : 'success'}
                          variant="outlined"
                        />
                        {u.isOperator && <Chip size="small" label={u.role} color="secondary" variant="outlined" />}
                      </Stack>
                    </TableCell>
                    <TableCell>
                      {u.assignedAssets?.length > 0 ? (
                        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                          {u.assignedAssets.map((a) => (
                            <Chip key={a.id} size="small" label={`${a.assetCode} · ${a.name}`} />
                          ))}
                        </Stack>
                      ) : (
                        <Typography variant="caption" color="text.secondary">
                          No equipment held
                        </Typography>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Box>
      </Card>

      <PersonDrawer personId={selectedPersonId} onClose={() => setSelectedPersonId(null)} onNotify={setToastMsg} />

      <Dialog open={openAdd} onClose={() => setOpenAdd(false)} fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: 700 }}>Add Employee Custodian</DialogTitle>
        <DialogContent dividers>
          {errorMsg && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {errorMsg}
            </Alert>
          )}
          <Stack spacing={2} sx={{ mt: 0.5 }}>
            <TextField label="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required fullWidth />
            <TextField label="Corporate Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required fullWidth />
            <TextField label="Department" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} fullWidth />
            <TextField label="Designation" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} fullWidth />
            <TextField label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} fullWidth />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button variant="outlined" onClick={() => setOpenAdd(false)}>
            Cancel
          </Button>
          <Button variant="contained" disabled={!form.name || !form.email || addMutation.isPending} onClick={() => addMutation.mutate(form)}>
            {addMutation.isPending ? 'Saving...' : 'Add Custodian'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={Boolean(toastMsg)} autoHideDuration={3500} onClose={() => setToastMsg('')}>
        <Alert severity="success" onClose={() => setToastMsg('')}>
          {toastMsg}
        </Alert>
      </Snackbar>
    </Box>
  );
}
