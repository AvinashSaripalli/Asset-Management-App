import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  MenuItem,
  Box,
  Alert,
  Autocomplete,
  FormControlLabel,
  Checkbox,
  Typography,
} from '@mui/material';
import { Controller, useForm } from 'react-hook-form';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const REQUEST_TYPES = [
  { value: 'procure', label: 'Purchase a new asset', hint: 'IT submits request -> Manager approves -> Finance receives into stock.' },
  { value: 'return', label: 'Return an asset', hint: 'HR submits return -> IT inspects and takes custody.' },
  { value: 'repair', label: 'Repair an asset', hint: 'IT submits repair -> Manager approves -> IT manages vendor repair.' },
  { value: 'dispose', label: 'Dispose of an asset', hint: 'IT submits disposal -> Manager approves -> IT processes retirement.' },
];

const AMOUNT_LABELS = {
  procure: 'Estimated purchase cost',
  repair: 'Estimated repair cost',
  dispose: 'Estimated resale value',
  return: 'Estimated value (optional)',
};

const CONDITIONS = ['NEW', 'GOOD', 'FAIR', 'DAMAGED'];

export default function SubmitRequestForm({ open, onClose, onNotify }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [action, setAction] = React.useState('procure');
  const [assetSearch, setAssetSearch] = React.useState('');
  const [formError, setFormError] = React.useState('');

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      categoryId: '',
      locationId: '',
      itemName: '',
      quantity: 1,
      vendor: '',
      justification: '',
      returnReason: 'No longer needed',
      condition: 'GOOD',
      handoverTo: '',
      notes: '',
      faultDescription: '',
      severity: 'MEDIUM',
      targetCompletionDate: '',
      preferredVendor: '',
      disposalReason: '',
      disposalMethod: 'RECYCLE',
      dataSanitised: false,
      amount: '',
      asset: null,
    },
  });

  const { data: assetOptions = [] } = useQuery({
    queryKey: ['assets', 'request-picker', assetSearch],
    queryFn: async () =>
      (await api.get('/assets', { params: { search: assetSearch, limit: 50 } })).data.items,
    enabled: open && action !== 'procure',
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api.get('/categories')).data.categories,
    enabled: open && action === 'procure',
  });

  const { data: locations = [] } = useQuery({
    queryKey: ['locations'],
    queryFn: async () => (await api.get('/locations')).data.locations,
    enabled: open && action === 'procure',
  });

  const mutation = useMutation({
    mutationFn: (payload) => api.post('/submit-request', payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['approvals'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      onNotify?.(res.data?.message || 'Request submitted for approval');
      reset();
      setAction('procure');
      setFormError('');
      onClose();
    },
    onError: (err) => {
      setFormError(err?.response?.data?.message || 'Could not submit the request. Please try again.');
    },
  });

  const activeType = REQUEST_TYPES.find((t) => t.value === action);

  const onSubmit = (data) => {
    const assetId = action === 'procure' ? null : data.asset?.id;
    if (action !== 'procure' && !assetId) {
      setFormError('Select an asset.');
      return;
    }
    if (action === 'dispose' && !data.dataSanitised) {
      setFormError('Please confirm that the data on the asset has been sanitised before disposal.');
      return;
    }
    if (action === 'dispose' && !data.disposalReason.trim()) {
      setFormError('Please give a reason for disposal.');
      return;
    }
    if (action === 'repair' && data.faultDescription.trim().length < 3) {
      setFormError('Please describe the fault.');
      return;
    }
    if (action === 'procure' && !data.itemName.trim()) {
      setFormError('Please enter what you want to buy.');
      return;
    }

    const details = {
      assetLabel:
        action === 'procure'
          ? data.itemName.trim()
          : `${data.asset?.assetCode || ''} · ${data.asset?.name || ''}`.trim(),
      itemName: action === 'procure' ? data.itemName.trim() : undefined,
      categoryId: action === 'procure' ? data.categoryId || undefined : undefined,
      category: action === 'procure' ? categories.find((c) => c.id === data.categoryId)?.name : undefined,
      locationId: action === 'procure' ? data.locationId || undefined : undefined,
      quantity: action === 'procure' ? Number(data.quantity) || 1 : undefined,
      vendor: data.vendor || data.preferredVendor || undefined,
      justification: action === 'procure' ? data.justification || undefined : undefined,
      returnReason: action === 'return' ? data.returnReason : undefined,
      condition: action === 'return' ? data.condition : undefined,
      handoverTo: action === 'return' ? data.handoverTo || undefined : undefined,
      faultDescription: action === 'repair' ? data.faultDescription.trim() : undefined,
      severity: action === 'repair' ? data.severity : undefined,
      targetCompletionDate: action === 'repair' ? data.targetCompletionDate || undefined : undefined,
      disposalReason: action === 'dispose' ? data.disposalReason.trim() : undefined,
      disposalMethod: action === 'dispose' ? data.disposalMethod : undefined,
      dataSanitised: action === 'dispose' ? Boolean(data.dataSanitised) : undefined,
      notes: data.notes || undefined,
    };
    Object.keys(details).forEach((k) => details[k] === undefined && delete details[k]);

    setFormError('');
    mutation.mutate({
      assetId,
      action,
      amount: Number(data.amount) || undefined,
      details,
    });
  };

  const closeAndReset = () => {
    setFormError('');
    onClose();
  };

  return (
    <Dialog open={open} onClose={closeAndReset} fullWidth maxWidth="sm" aria-labelledby="submit-request-title">
      <DialogTitle id="submit-request-title" sx={{ fontWeight: 700 }}>
        New asset request
      </DialogTitle>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <DialogContent dividers sx={{ maxHeight: '70vh' }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Tell us what you need. The request goes to your manager first, and to finance when money is involved.
          </Typography>

          {formError && (
            <Alert severity="error" sx={{ mb: 2 }} onClose={() => setFormError('')}>
              {formError}
            </Alert>
          )}

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField
              select
              label="What do you need?"
              value={action}
              onChange={(e) => {
                setAction(e.target.value);
                setFormError('');
              }}
              fullWidth
              helperText={activeType?.hint}
            >
              {REQUEST_TYPES.map((t) => (
                <MenuItem key={t.value} value={t.value}>
                  {t.label}
                </MenuItem>
              ))}
            </TextField>

            {action !== 'procure' && (
              <Controller
                name="asset"
                control={control}
                rules={{ required: true }}
                render={({ field, fieldState }) => (
                  <Autocomplete
                    options={assetOptions}
                    value={field.value}
                    onChange={(_, value) => field.onChange(value)}
                    onInputChange={(_, value) => setAssetSearch(value)}
                    getOptionLabel={(option) => `${option.assetCode} · ${option.name}`}
                    isOptionEqualToValue={(a, b) => a?.id === b?.id}
                    noOptionsText="No matching assets"
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label="Asset"
                        placeholder="Search by code, name or serial number"
                        error={Boolean(fieldState.error)}
                        helperText={fieldState.error ? 'Please select the asset' : 'Start typing to search the asset register'}
                      />
                    )}
                  />
                )}
              />
            )}

            <TextField
              label="Requested by"
              fullWidth
              value={user ? `${user.name} (${user.email})` : 'Signed-in user'}
              disabled
              helperText="Filled in automatically from your account"
            />

            <TextField
              label={AMOUNT_LABELS[action]}
              type="number"
              fullWidth
              inputProps={{ min: 0, step: '0.01' }}
              helperText="Used to route this request to the right approval level"
              {...register('amount')}
            />

            {action === 'procure' && (
              <React.Fragment>
                <TextField
                  select
                  label="Category"
                  fullWidth
                  defaultValue=""
                  helperText="What kind of equipment is this?"
                  {...register('categoryId')}
                >
                  <MenuItem value="">Uncategorised</MenuItem>
                  {categories.map((c) => (
                    <MenuItem key={c.id} value={c.id}>
                      {c.name}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField select label="Target receiving location" fullWidth defaultValue="" {...register('locationId')}>
                  <MenuItem value="">Select on receipt</MenuItem>
                  {locations.map((l) => (
                    <MenuItem key={l.id} value={l.id}>
                      {l.name}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  label="What are you buying?"
                  placeholder="e.g. MacBook Pro 14 M3"
                  fullWidth
                  error={Boolean(errors.itemName)}
                  helperText={errors.itemName?.message}
                  {...register('itemName', { required: 'Item name is required' })}
                />
                <Box sx={{ display: 'flex', gap: 2 }}>
                  <TextField
                    label="Quantity"
                    type="number"
                    fullWidth
                    inputProps={{ min: 1 }}
                    error={Boolean(errors.quantity)}
                    helperText={errors.quantity?.message}
                    {...register('quantity', { required: 'Quantity is required' })}
                  />
                  <TextField label="Preferred vendor (optional)" fullWidth {...register('vendor')} />
                </Box>
                <TextField
                  label="Business justification"
                  placeholder="Why is this purchase needed?"
                  fullWidth
                  multiline
                  rows={3}
                  {...register('justification')}
                />
              </React.Fragment>
            )}

            {action === 'return' && (
              <React.Fragment>
                <TextField select label="Why are you returning it?" fullWidth defaultValue="No longer needed" {...register('returnReason')}>
                  <MenuItem value="No longer needed">No longer needed</MenuItem>
                  <MenuItem value="Replaced by a newer model">Replaced by a newer model</MenuItem>
                  <MenuItem value="Employee leaving the company">Employee leaving the company</MenuItem>
                  <MenuItem value="Damaged or faulty">Damaged or faulty</MenuItem>
                </TextField>
                <TextField select label="Condition" fullWidth defaultValue="GOOD" {...register('condition')}>
                  {CONDITIONS.map((c) => (
                    <MenuItem key={c} value={c}>
                      {c}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  label="Hand over to (HR)"
                  placeholder="Name of the HR person receiving the asset"
                  fullWidth
                  {...register('handoverTo')}
                />
                <TextField label="Notes (optional)" fullWidth multiline rows={2} {...register('notes')} />
              </React.Fragment>
            )}

            {action === 'repair' && (
              <React.Fragment>
                <TextField
                  label="What is wrong?"
                  placeholder="Describe the fault or issue..."
                  fullWidth
                  multiline
                  rows={3}
                  error={Boolean(errors.faultDescription)}
                  helperText={errors.faultDescription?.message}
                  {...register('faultDescription', { required: 'Fault description is required' })}
                />
                <Box sx={{ display: 'flex', gap: 2 }}>
                  <TextField select label="Severity" fullWidth defaultValue="MEDIUM" {...register('severity')}>
                    <MenuItem value="LOW">Low – still usable</MenuItem>
                    <MenuItem value="MEDIUM">Medium – slowing work down</MenuItem>
                    <MenuItem value="HIGH">High – cannot work</MenuItem>
                  </TextField>
                  <TextField
                    label="Preferred completion date"
                    type="date"
                    fullWidth
                    InputLabelProps={{ shrink: true }}
                    {...register('targetCompletionDate')}
                  />
                </Box>
                <TextField label="Preferred vendor (optional)" fullWidth {...register('preferredVendor')} />
              </React.Fragment>
            )}

            {action === 'dispose' && (
              <React.Fragment>
                <TextField
                  label="Why should it be disposed of?"
                  placeholder="e.g. Broken beyond repair, end of life..."
                  fullWidth
                  multiline
                  rows={2}
                  {...register('disposalReason')}
                />
                <TextField select label="Disposal method" fullWidth defaultValue="RECYCLE" {...register('disposalMethod')}>
                  <MenuItem value="RECYCLE">Recycle</MenuItem>
                  <MenuItem value="SELL">Sell</MenuItem>
                  <MenuItem value="DISCARD">Discard</MenuItem>
                </TextField>
                <FormControlLabel
                  control={<Checkbox {...register('dataSanitised')} />}
                  label="I confirm all data on this asset has been wiped before disposal"
                />
                <TextField label="Notes (optional)" fullWidth multiline rows={2} {...register('notes')} />
              </React.Fragment>
            )}
          </Box>
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button variant="outlined" onClick={closeAndReset}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={mutation.isPending}>
            {mutation.isPending ? 'Submitting...' : 'Submit request'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
