import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid2 as Grid,
  TextField,
  MenuItem,
  Button,
  List,
  ListItem,
  ListItemText,
  Chip,
  Stack,
  Alert,
  Snackbar,
} from '@mui/material';
import api from '../services/api';

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const [catForm, setCatForm] = useState({ name: '', code: '', depreciationMethod: 'SLM', usefulLifeYears: 3 });
  const [locForm, setLocForm] = useState({ name: '', code: '', city: '' });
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

  const addCategory = useMutation({
    mutationFn: (payload) => api.post('/categories', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      setCatForm({ name: '', code: '', depreciationMethod: 'SLM', usefulLifeYears: 3 });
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

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h4">System Settings</Typography>
        <Typography variant="body2">Master classifications, depreciation policies, and physical site locations</Typography>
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
                Asset Categories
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
                  <TextField
                    select
                    label="Method"
                    value={catForm.depreciationMethod}
                    onChange={(e) => setCatForm({ ...catForm, depreciationMethod: e.target.value })}
                    fullWidth
                  >
                    <MenuItem value="SLM">SLM (Straight-Line)</MenuItem>
                    <MenuItem value="WDV">WDV (Written-Down)</MenuItem>
                  </TextField>
                  <TextField
                    type="number"
                    label="Life (Yrs)"
                    value={catForm.usefulLifeYears}
                    onChange={(e) => setCatForm({ ...catForm, usefulLifeYears: e.target.value })}
                    sx={{ width: 120 }}
                  />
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
                      secondary={`${c.depreciationMethod} · ${c.usefulLifeYears} yrs · Salvage ${c.salvagePercent}%`}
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
      </Grid>

      <Snackbar open={Boolean(toastMsg)} autoHideDuration={3000} onClose={() => setToastMsg('')}>
        <Alert severity="success" onClose={() => setToastMsg('')}>
          {toastMsg}
        </Alert>
      </Snackbar>
    </Box>
  );
}
