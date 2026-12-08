import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid2 as Grid,
  TextField,
  Button,
  List,
  ListItem,
  ListItemText,
  Chip,
  Stack,
  Alert,
  Snackbar,
  MenuItem,
} from '@mui/material';
import api from '../services/api';

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const [catForm, setCatForm] = useState({ name: '', code: '' });
  const [locForm, setLocForm] = useState({ name: '', code: '', city: '' });
  const [depForm, setDepForm] = useState({ name: '', code: '', headName: '' });
  const [modelForm, setModelForm] = useState({
    name: '',
    modelNumber: '',
    manufacturer: '',
    categoryId: '',
    defaultWarrantyMonths: '',
  });
  const [errMsg, setErrMsg] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api.get('/categories')).data.categories,
  });

  const { data: locations = [] } = useQuery({
    queryKey: ['locations'],
    queryFn: async () => (await api.get('/locations')).data.locations,
  });

  const { data: departments = [] } = useQuery({
    queryKey: ['departments'],
    queryFn: async () => (await api.get('/departments')).data.departments,
  });

  const { data: models = [] } = useQuery({
    queryKey: ['models'],
    queryFn: async () => (await api.get('/models')).data.models,
  });

  const addCategory = useMutation({
    mutationFn: (payload) => api.post('/categories', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      setCatForm({ name: '', code: '' });
      setErrMsg('');
      setToastMsg('Category added');
    },
    onError: (err) => setErrMsg(err.response?.data?.message || 'Failed to create category'),
  });

  const addLocation = useMutation({
    mutationFn: (payload) => api.post('/locations', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['locations'] });
      setLocForm({ name: '', code: '', city: '' });
      setErrMsg('');
      setToastMsg('Location added');
    },
    onError: (err) => setErrMsg(err.response?.data?.message || 'Failed to create location'),
  });

  const addDepartment = useMutation({
    mutationFn: (payload) => api.post('/departments', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      setDepForm({ name: '', code: '', headName: '' });
      setErrMsg('');
      setToastMsg('Department added');
    },
    onError: (err) => setErrMsg(err.response?.data?.message || 'Failed to create department'),
  });

  const addModel = useMutation({
    mutationFn: (payload) => api.post('/models', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['models'] });
      setModelForm({ name: '', modelNumber: '', manufacturer: '', categoryId: '', defaultWarrantyMonths: '' });
      setErrMsg('');
      setToastMsg('Model added');
    },
    onError: (err) => setErrMsg(err.response?.data?.message || 'Failed to create model'),
  });

  const toggleModel = useMutation({
    mutationFn: ({ id, status }) => api.put(`/models/${id}`, { status }),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['models'] });
      setErrMsg('');
      setToastMsg(vars.status === 'RETIRED' ? 'Model retired' : 'Model activated');
    },
    onError: (err) => setErrMsg(err.response?.data?.message || 'Failed to update model'),
  });

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h4">System Settings</Typography>
        <Typography variant="body2">Master classifications and physical site locations</Typography>
      </Box>

      {errMsg && (
        <Alert severity="error" onClose={() => setErrMsg('')}>
          {errMsg}
        </Alert>
      )}

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card>
            <CardContent sx={{ p: 2.5 }}>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Categories
              </Typography>
              <Stack spacing={1.5} sx={{ mb: 2.5 }}>
                <Stack direction="row" spacing={1}>
                  <TextField
                    placeholder="Category Name (e.g. Tablets)"
                    value={catForm.name}
                    onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                    fullWidth
                  />
                  <TextField
                    placeholder="Code"
                    value={catForm.code}
                    onChange={(e) => setCatForm({ ...catForm, code: e.target.value })}
                    sx={{ width: 110 }}
                  />
                </Stack>
                <Stack direction="row" spacing={1}>
                  <Button
                    variant="contained"
                    disabled={!catForm.name || catForm.code.length < 2 || addCategory.isPending}
                    onClick={() => addCategory.mutate(catForm)}
                    sx={{ whiteSpace: 'nowrap' }}
                  >
                    Add
                  </Button>
                </Stack>
              </Stack>
              <List disablePadding>
                {categories.map((c) => (
                  <ListItem key={c.id} disableGutters divider>
                    <ListItemText
                      primary={`${c.name} (${c.code})`}
                      primaryTypographyProps={{ fontWeight: 600, fontSize: 14 }}
                    />
                    <Chip size="small" label={`${c._count?.assets || 0} assets`} variant="outlined" />
                  </ListItem>
                ))}
              </List>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Card>
            <CardContent sx={{ p: 2.5 }}>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Site Locations
              </Typography>
              <Stack spacing={1.5} sx={{ mb: 2.5 }}>
                <Stack direction="row" spacing={1}>
                  <TextField
                    placeholder="Location Name (e.g. Mumbai Hub)"
                    value={locForm.name}
                    onChange={(e) => setLocForm({ ...locForm, name: e.target.value })}
                    fullWidth
                  />
                  <TextField
                    placeholder="Code"
                    value={locForm.code}
                    onChange={(e) => setLocForm({ ...locForm, code: e.target.value })}
                    sx={{ width: 110 }}
                  />
                </Stack>
                <Stack direction="row" spacing={1}>
                  <TextField
                    placeholder="City (optional)"
                    value={locForm.city}
                    onChange={(e) => setLocForm({ ...locForm, city: e.target.value })}
                    fullWidth
                  />
                  <Button
                    variant="contained"
                    disabled={!locForm.name || locForm.code.length < 2 || addLocation.isPending}
                    onClick={() => addLocation.mutate(locForm)}
                    sx={{ whiteSpace: 'nowrap' }}
                  >
                    Add
                  </Button>
                </Stack>
              </Stack>
              <List disablePadding>
                {locations.map((l) => (
                  <ListItem key={l.id} disableGutters divider>
                    <ListItemText
                      primary={`${l.name} (${l.code})`}
                      secondary={[l.building, l.floor, l.city].filter(Boolean).join(' · ') || '—'}
                      primaryTypographyProps={{ fontWeight: 600, fontSize: 14 }}
                    />
                    <Chip size="small" label={`${l._count?.assets || 0} assets`} variant="outlined" />
                  </ListItem>
                ))}
              </List>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Card>
            <CardContent sx={{ p: 2.5 }}>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Enterprise Models
              </Typography>
              <Stack spacing={1.5} sx={{ mb: 2.5 }}>
                <Stack direction="row" spacing={1}>
                  <TextField
                    placeholder="Model name (e.g. Latitude 5440)"
                    value={modelForm.name}
                    onChange={(e) => setModelForm({ ...modelForm, name: e.target.value })}
                    fullWidth
                  />
                  <TextField
                    placeholder="Model #"
                    value={modelForm.modelNumber}
                    onChange={(e) => setModelForm({ ...modelForm, modelNumber: e.target.value })}
                    sx={{ width: 140 }}
                  />
                </Stack>
                <Stack direction="row" spacing={1}>
                  <TextField
                    placeholder="Manufacturer"
                    value={modelForm.manufacturer}
                    onChange={(e) => setModelForm({ ...modelForm, manufacturer: e.target.value })}
                    fullWidth
                  />
                  <TextField
                    select
                    label="Category"
                    value={modelForm.categoryId}
                    onChange={(e) => setModelForm({ ...modelForm, categoryId: e.target.value })}
                    sx={{ minWidth: 170 }}
                  >
                    {categories.map((c) => (
                      <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
                    ))}
                  </TextField>
                </Stack>
                <Stack direction="row" spacing={1}>
                  <TextField
                    placeholder="Warranty months"
                    type="number"
                    value={modelForm.defaultWarrantyMonths}
                    onChange={(e) => setModelForm({ ...modelForm, defaultWarrantyMonths: e.target.value })}
                    fullWidth
                  />
                  <Button
                    variant="contained"
                    disabled={!modelForm.name || !modelForm.modelNumber || !modelForm.categoryId || addModel.isPending}
                    onClick={() =>
                      addModel.mutate({
                        ...modelForm,
                        defaultWarrantyMonths: modelForm.defaultWarrantyMonths === '' ? null : Number(modelForm.defaultWarrantyMonths),
                      })
                    }
                    sx={{ whiteSpace: 'nowrap' }}
                  >
                    Add
                  </Button>
                </Stack>
              </Stack>
              <List disablePadding>
                {models.map((m) => (
                  <ListItem key={m.id} disableGutters divider
                    secondaryAction={
                      <Button
                        size="small"
                        onClick={() => toggleModel.mutate({ id: m.id, status: m.status === 'RETIRED' ? 'ACTIVE' : 'RETIRED' })}
                      >
                        {m.status === 'RETIRED' ? 'Activate' : 'Retire'}
                      </Button>
                    }
                  >
                    <ListItemText
                      primary={`${m.manufacturer ? `${m.manufacturer} ` : ''}${m.name} (${m.modelNumber})`}
                      secondary={m.category?.name || '—'}
                      primaryTypographyProps={{ fontWeight: 600, fontSize: 14 }}
                    />
                    <Stack direction="row" spacing={1} sx={{ mr: 1 }}>
                      {m.status === 'RETIRED' && <Chip size="small" color="warning" label="Retired" />}
                      <Chip size="small" label={`${m._count?.assets || 0} assets`} variant="outlined" />
                    </Stack>
                  </ListItem>
                ))}
              </List>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Card>
            <CardContent sx={{ p: 2.5 }}>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Departments
              </Typography>
              <Stack spacing={1.5} sx={{ mb: 2.5 }}>
                <Stack direction="row" spacing={1}>
                  <TextField
                    placeholder="Department Name (e.g. Finance)"
                    value={depForm.name}
                    onChange={(e) => setDepForm({ ...depForm, name: e.target.value })}
                    fullWidth
                  />
                  <TextField
                    placeholder="Code"
                    value={depForm.code}
                    onChange={(e) => setDepForm({ ...depForm, code: e.target.value })}
                    sx={{ width: 110 }}
                  />
                </Stack>
                <Stack direction="row" spacing={1}>
                  <TextField
                    placeholder="Head of department (optional)"
                    value={depForm.headName}
                    onChange={(e) => setDepForm({ ...depForm, headName: e.target.value })}
                    fullWidth
                  />
                  <Button
                    variant="contained"
                    disabled={!depForm.name || depForm.code.length < 2 || addDepartment.isPending}
                    onClick={() => addDepartment.mutate(depForm)}
                    sx={{ whiteSpace: 'nowrap' }}
                  >
                    Add
                  </Button>
                </Stack>
              </Stack>
              <List disablePadding>
                {departments.map((d) => (
                  <ListItem key={d.id} disableGutters divider>
                    <ListItemText
                      primary={`${d.name} (${d.code})`}
                      secondary={d.headName || '—'}
                      primaryTypographyProps={{ fontWeight: 600, fontSize: 14 }}
                    />
                  </ListItem>
                ))}
              </List>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Snackbar open={Boolean(toastMsg)} autoHideDuration={3000} onClose={() => setToastMsg('')}>
        <Alert severity="success" onClose={() => setToastMsg('')}>
          {toastMsg}
        </Alert>
      </Snackbar>
    </Box>
  );
}
