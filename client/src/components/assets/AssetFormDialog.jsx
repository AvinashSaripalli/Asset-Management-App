import { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  MenuItem,
  Grid2 as Grid,
  Alert,
} from '@mui/material';
import api from '../../services/api';

const schema = z.object({
  name: z.string().min(2, 'Name is required'),
  categoryId: z.string().min(1, 'Category is required'),
  modelId: z.string().optional(),
  locationId: z.string().optional(),
  brand: z.string().optional(),
  model: z.string().optional(),
  serialNumber: z.string().optional(),
  condition: z.enum(['NEW', 'GOOD', 'FAIR', 'DAMAGED']).default('NEW'),
  purchasePrice: z.coerce.number().min(0, 'Must be 0 or greater'),
  purchaseDate: z.string().optional(),
  vendor: z.string().optional(),
  invoiceNumber: z.string().optional(),
  warrantyEnd: z.string().optional(),
  notes: z.string().optional(),
});

export default function AssetFormDialog({ open, asset = null, onClose, onSaved }) {
  const queryClient = useQueryClient();
  const isEdit = Boolean(asset?.id);

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api.get('/categories')).data.categories,
    enabled: open,
  });

  const { data: locations = [] } = useQuery({
    queryKey: ['locations'],
    queryFn: async () => (await api.get('/locations')).data.locations,
    enabled: open,
  });

  const { data: models = [] } = useQuery({
    queryKey: ['models'],
    queryFn: async () => (await api.get('/models')).data.models,
    enabled: open,
  });

  const {
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      categoryId: '',
      modelId: '',
      locationId: '',
      brand: '',
      model: '',
      serialNumber: '',
      condition: 'NEW',
      purchasePrice: 0,
      purchaseDate: '',
      vendor: '',
      invoiceNumber: '',
      warrantyEnd: '',
      notes: '',
    },
  });

  const selectedModelId = watch('modelId');
  const selectedCategoryId = watch('categoryId');
  const filteredModels = (selectedCategoryId ? models.filter((m) => m.categoryId === selectedCategoryId) : models)
    .filter((m) => m.status !== 'RETIRED' || m.id === asset?.modelId);

  useEffect(() => {
    if (!open) return;
    if (asset) {
      reset({
        name: asset.name || '',
        categoryId: asset.categoryId || '',
        modelId: asset.modelId || '',
        locationId: asset.locationId || '',
        brand: asset.brand || '',
        model: asset.model || '',
        serialNumber: asset.serialNumber || '',
        condition: asset.condition || 'GOOD',
        purchasePrice: asset.purchasePrice ?? 0,
        purchaseDate: asset.purchaseDate ? asset.purchaseDate.slice(0, 10) : '',
        vendor: asset.vendor || '',
        invoiceNumber: asset.invoiceNumber || '',
        warrantyEnd: asset.warrantyEnd ? asset.warrantyEnd.slice(0, 10) : '',
        notes: asset.notes || '',
      });
    } else {
      reset({
        name: '',
        categoryId: '',
        modelId: '',
        locationId: '',
        brand: '',
        model: '',
        serialNumber: '',
        condition: 'NEW',
        purchasePrice: 0,
        purchaseDate: '',
        vendor: '',
        invoiceNumber: '',
        warrantyEnd: '',
        notes: '',
      });
    }
  }, [open, asset, reset]);

  useEffect(() => {
    if (!selectedModelId) return;
    const m = models.find((x) => x.id === selectedModelId);
    if (!m) return;
    setValue('categoryId', m.categoryId || selectedCategoryId, { shouldValidate: true });
    if (!asset) {
      if (m.name) setValue('name', m.name, { shouldDirty: true });
      if (m.manufacturer) setValue('brand', m.manufacturer, { shouldDirty: true });
      if (m.modelNumber) setValue('model', m.modelNumber, { shouldDirty: true });
    }
  }, [selectedModelId, models, setValue, asset, selectedCategoryId]);

  const mutation = useMutation({
    mutationFn: (values) => {
      const payload = {
        ...values,
        modelId: values.modelId || null,
        locationId: values.locationId || null,
        purchaseDate: values.purchaseDate || null,
        warrantyEnd: values.warrantyEnd || null,
      };
      return isEdit ? api.put(`/assets/${asset.id}`, payload) : api.post('/assets', payload);
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      if (isEdit) queryClient.invalidateQueries({ queryKey: ['asset', asset.id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onSaved?.(isEdit ? `Updated ${res.data.asset.assetCode}` : `Registered ${res.data.asset.assetCode}`);
      onClose();
    },
  });

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 700 }}>
        {isEdit ? `Edit Asset · ${asset.assetCode}` : 'Register New Asset'}
      </DialogTitle>
      <form onSubmit={handleSubmit((vals) => mutation.mutate(vals))}>
        <DialogContent dividers>
          {mutation.isError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {mutation.error?.response?.data?.message || 'Failed to save asset'}
            </Alert>
          )}
          <Grid container spacing={2}>
            <Grid size={{ xs: 12 }}>
              <Controller
                name="name"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Asset Name"
                    placeholder="e.g. MacBook Pro 14 M3"
                    error={Boolean(errors.name)}
                    helperText={errors.name?.message}
                    fullWidth
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="categoryId"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    select
                    label="Category"
                    error={Boolean(errors.categoryId)}
                    helperText={errors.categoryId?.message}
                    fullWidth
                  >
                    {categories.map((c) => (
                      <MenuItem key={c.id} value={c.id}>
                        {c.name}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="modelId"
                control={control}
                render={({ field }) => (
                  <TextField {...field} select label="Enterprise Model (optional)" helperText="Pick a model to auto-fill details" fullWidth>
                    <MenuItem value="">No model / manual</MenuItem>
                    {filteredModels.map((m) => (
                      <MenuItem key={m.id} value={m.id}>
                        {[m.manufacturer, m.name, m.modelNumber].filter(Boolean).join(' ')}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="locationId"
                control={control}
                render={({ field }) => (
                  <TextField {...field} select label="Location" fullWidth>
                    <MenuItem value="">Unassigned Location</MenuItem>
                    {locations.map((l) => (
                      <MenuItem key={l.id} value={l.id}>
                        {l.name}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller name="brand" control={control} render={({ field }) => <TextField {...field} label="Brand" fullWidth />} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller name="model" control={control} render={({ field }) => <TextField {...field} label="Model" fullWidth />} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="serialNumber"
                control={control}
                render={({ field }) => <TextField {...field} label="Serial Number" fullWidth />}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="condition"
                control={control}
                render={({ field }) => (
                  <TextField {...field} select label="Condition" fullWidth>
                    {['NEW', 'GOOD', 'FAIR', 'DAMAGED'].map((c) => (
                      <MenuItem key={c} value={c}>
                        {c}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="purchasePrice"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    type="number"
                    label="Purchase Cost"
                    error={Boolean(errors.purchasePrice)}
                    helperText={errors.purchasePrice?.message}
                    fullWidth
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="purchaseDate"
                control={control}
                render={({ field }) => (
                  <TextField {...field} type="date" label="Purchase Date" InputLabelProps={{ shrink: true }} fullWidth />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller name="vendor" control={control} render={({ field }) => <TextField {...field} label="Vendor" fullWidth />} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="invoiceNumber"
                control={control}
                render={({ field }) => <TextField {...field} label="Invoice Number" fullWidth />}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="warrantyEnd"
                control={control}
                render={({ field }) => (
                  <TextField {...field} type="date" label="Warranty Expiry" InputLabelProps={{ shrink: true }} fullWidth />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Controller
                name="notes"
                control={control}
                render={({ field }) => <TextField {...field} label="Notes" multiline rows={2} fullWidth />}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button variant="outlined" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Asset'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
