import React from 'react';
import { Alert, Button, Checkbox, Flex, Input, Modal, Select, Typography } from 'antd';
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

function Field({ label, hint, error, children }) {
  return (
    <div>
      <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12, marginBottom: 4 }}>
        {label}
      </Typography.Text>
      {children}
      {(error || hint) && (
        <Typography.Text type={error ? 'danger' : 'secondary'} style={{ display: 'block', fontSize: 11, marginTop: 4 }}>
          {error || hint}
        </Typography.Text>
      )}
    </div>
  );
}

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

  const submit = handleSubmit(onSubmit);

  return (
    <Modal
      open={open}
      onCancel={closeAndReset}
      width={560}
      title="New asset request"
      okText={mutation.isPending ? 'Submitting...' : 'Submit request'}
      cancelText="Cancel"
      confirmLoading={mutation.isPending}
      okButtonProps={{ form: 'submit-request-form', htmlType: 'submit', disabled: mutation.isPending }}
    >
      <form id="submit-request-form" onSubmit={submit} noValidate>
        <div style={{ maxHeight: '70vh', overflowY: 'auto', paddingRight: 4 }}>
          <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 16, fontSize: 13 }}>
            Tell us what you need. The request goes to your manager first, and to finance when money is involved.
          </Typography.Text>

          {formError && (
            <Alert type="error" showIcon closable message={formError} onClose={() => setFormError('')} style={{ marginBottom: 16 }} />
          )}

          <Flex vertical gap={16}>
            <Field label="What do you need?" hint={activeType?.hint}>
              <Select
                value={action}
                onChange={(value) => {
                  setAction(value);
                  setFormError('');
                }}
                style={{ width: '100%' }}
                options={REQUEST_TYPES.map((t) => ({ value: t.value, label: t.label }))}
              />
            </Field>

            {action !== 'procure' && (
              <Controller
                name="asset"
                control={control}
                rules={{ required: true }}
                render={({ field, fieldState }) => (
                  <Field
                    label="Asset"
                    error={fieldState.error ? 'Please select the asset' : undefined}
                    hint="Start typing to search the asset register"
                  >
                    <Select
                      showSearch
                      value={field.value?.id}
                      onChange={(id) => field.onChange(assetOptions.find((a) => a.id === id) || null)}
                      onSearch={setAssetSearch}
                      filterOption={false}
                      status={fieldState.error ? 'error' : undefined}
                      placeholder="Search by code, name or serial number"
                      style={{ width: '100%' }}
                      notFoundContent="No matching assets"
                      options={assetOptions.map((a) => ({ value: a.id, label: `${a.assetCode} · ${a.name}` }))}
                    />
                  </Field>
                )}
              />
            )}

            <Field label="Requested by" hint="Filled in automatically from your account">
              <Input value={user ? `${user.name} (${user.email})` : 'Signed-in user'} disabled />
            </Field>

            <Field label={AMOUNT_LABELS[action]} hint="Used to route this request to the right approval level">
              <Input {...register('amount')} type="number" min={0} step="0.01" />
            </Field>

            {action === 'procure' && (
              <React.Fragment>
                <Controller
                  name="categoryId"
                  control={control}
                  render={({ field }) => (
                    <Field label="Category" hint="What kind of equipment is this?">
                      <Select
                        {...field}
                        style={{ width: '100%' }}
                        options={[
                          { value: '', label: 'Uncategorised' },
                          ...categories.map((c) => ({ value: c.id, label: c.name })),
                        ]}
                      />
                    </Field>
                  )}
                />
                <Controller
                  name="locationId"
                  control={control}
                  render={({ field }) => (
                    <Field label="Target receiving location">
                      <Select
                        {...field}
                        style={{ width: '100%' }}
                        options={[
                          { value: '', label: 'Select on receipt' },
                          ...locations.map((l) => ({ value: l.id, label: l.name })),
                        ]}
                      />
                    </Field>
                  )}
                />
                <Field label="What are you buying?" error={errors.itemName?.message}>
                  <Input
                    placeholder="e.g. MacBook Pro 14 M3"
                    status={errors.itemName ? 'error' : undefined}
                    {...register('itemName', { required: 'Item name is required' })}
                  />
                </Field>
                <Flex gap={16}>
                  <div style={{ flex: 1 }}>
                    <Field label="Quantity" error={errors.quantity?.message}>
                      <Input
                        type="number"
                        min={1}
                        status={errors.quantity ? 'error' : undefined}
                        {...register('quantity', { required: 'Quantity is required' })}
                      />
                    </Field>
                  </div>
                  <div style={{ flex: 1 }}>
                    <Field label="Preferred vendor (optional)">
                      <Input {...register('vendor')} />
                    </Field>
                  </div>
                </Flex>
                <Field label="Business justification">
                  <Input.TextArea placeholder="Why is this purchase needed?" autoSize={{ minRows: 3, maxRows: 6 }} {...register('justification')} />
                </Field>
              </React.Fragment>
            )}

            {action === 'return' && (
              <React.Fragment>
                <Controller
                  name="returnReason"
                  control={control}
                  render={({ field }) => (
                    <Field label="Why are you returning it?">
                      <Select
                        {...field}
                        style={{ width: '100%' }}
                        options={[
                          { value: 'No longer needed', label: 'No longer needed' },
                          { value: 'Replaced by a newer model', label: 'Replaced by a newer model' },
                          { value: 'Employee leaving the company', label: 'Employee leaving the company' },
                          { value: 'Damaged or faulty', label: 'Damaged or faulty' },
                        ]}
                      />
                    </Field>
                  )}
                />
                <Controller
                  name="condition"
                  control={control}
                  render={({ field }) => (
                    <Field label="Condition">
                      <Select
                        {...field}
                        style={{ width: '100%' }}
                        options={CONDITIONS.map((c) => ({ value: c, label: c }))}
                      />
                    </Field>
                  )}
                />
                <Field label="Hand over to (HR)">
                  <Input placeholder="Name of the HR person receiving the asset" {...register('handoverTo')} />
                </Field>
                <Field label="Notes (optional)">
                  <Input.TextArea autoSize={{ minRows: 2, maxRows: 5 }} {...register('notes')} />
                </Field>
              </React.Fragment>
            )}

            {action === 'repair' && (
              <React.Fragment>
                <Field label="What is wrong?" error={errors.faultDescription?.message}>
                  <Input.TextArea
                    placeholder="Describe the fault or issue..."
                    status={errors.faultDescription ? 'error' : undefined}
                    autoSize={{ minRows: 3, maxRows: 6 }}
                    {...register('faultDescription', { required: 'Fault description is required' })}
                  />
                </Field>
                <Flex gap={16}>
                  <div style={{ flex: 1 }}>
                    <Controller
                      name="severity"
                      control={control}
                      render={({ field }) => (
                        <Field label="Severity">
                          <Select
                            {...field}
                            style={{ width: '100%' }}
                            options={[
                              { value: 'LOW', label: 'Low – still usable' },
                              { value: 'MEDIUM', label: 'Medium – slowing work down' },
                              { value: 'HIGH', label: 'High – cannot work' },
                            ]}
                          />
                        </Field>
                      )}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <Field label="Preferred completion date">
                      <Input type="date" {...register('targetCompletionDate')} />
                    </Field>
                  </div>
                </Flex>
                <Field label="Preferred vendor (optional)">
                  <Input {...register('preferredVendor')} />
                </Field>
              </React.Fragment>
            )}

            {action === 'dispose' && (
              <React.Fragment>
                <Field label="Why should it be disposed of?">
                  <Input.TextArea placeholder="e.g. Broken beyond repair, end of life..." autoSize={{ minRows: 2, maxRows: 5 }} {...register('disposalReason')} />
                </Field>
                <Controller
                  name="disposalMethod"
                  control={control}
                  render={({ field }) => (
                    <Field label="Disposal method">
                      <Select
                        {...field}
                        style={{ width: '100%' }}
                        options={[
                          { value: 'RECYCLE', label: 'Recycle' },
                          { value: 'SELL', label: 'Sell' },
                          { value: 'DISCARD', label: 'Discard' },
                        ]}
                      />
                    </Field>
                  )}
                />
                <Controller
                  name="dataSanitised"
                  control={control}
                  render={({ field }) => (
                    <Checkbox checked={Boolean(field.value)} onChange={(e) => field.onChange(e.target.checked)}>
                      I confirm all data on this asset has been wiped before disposal
                    </Checkbox>
                  )}
                />
                <Field label="Notes (optional)">
                  <Input.TextArea autoSize={{ minRows: 2, maxRows: 5 }} {...register('notes')} />
                </Field>
              </React.Fragment>
            )}
          </Flex>
        </div>
      </form>
    </Modal>
  );
}
