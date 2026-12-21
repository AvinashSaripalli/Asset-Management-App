import { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert, Col, Flex, Input, InputNumber, Modal, Row, Select, Typography } from 'antd';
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

function Field({ label, error, children }) {
  return (
    <div>
      <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12, marginBottom: 4 }}>
        {label}
      </Typography.Text>
      {children}
      {error && (
        <Typography.Text type="danger" style={{ display: 'block', fontSize: 12, marginTop: 4 }}>
          {error}
        </Typography.Text>
      )}
    </div>
  );
}

const EMPTY = {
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
};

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
    defaultValues: EMPTY,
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
      reset(EMPTY);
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

  const submit = handleSubmit((vals) => mutation.mutate(vals));

  return (
    <Modal
      open={open}
      onCancel={onClose}
      width={640}
      title={isEdit ? `Edit Asset · ${asset.assetCode}` : 'Register New Asset'}
      okText={mutation.isPending ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Asset'}
      cancelText="Cancel"
      confirmLoading={mutation.isPending}
      okButtonProps={{ form: 'asset-form', htmlType: 'submit', disabled: mutation.isPending }}
    >
      <form id="asset-form" onSubmit={submit}>
        {mutation.isError && (
          <Alert
            type="error"
            showIcon
            style={{ marginBottom: 16 }}
            message={mutation.error?.response?.data?.message || 'Failed to save asset'}
          />
        )}
        <Row gutter={[12, 12]}>
          <Col xs={24}>
            <Controller
              name="name"
              control={control}
              render={({ field }) => (
                <Field label="Asset Name" error={errors.name?.message}>
                  <Input {...field} status={errors.name ? 'error' : undefined} placeholder="e.g. MacBook Pro 14 M3" />
                </Field>
              )}
            />
          </Col>
          <Col xs={24} sm={12}>
            <Controller
              name="categoryId"
              control={control}
              render={({ field }) => (
                <Field label="Category" error={errors.categoryId?.message}>
                  <Select
                    {...field}
                    status={errors.categoryId ? 'error' : undefined}
                    style={{ width: '100%' }}
                    placeholder="Select category"
                    options={categories.map((c) => ({ value: c.id, label: c.name }))}
                  />
                </Field>
              )}
            />
          </Col>
          <Col xs={24} sm={12}>
            <Controller
              name="modelId"
              control={control}
              render={({ field }) => (
                <Field label="Enterprise Model (optional)">
                  <Select
                    {...field}
                    style={{ width: '100%' }}
                    placeholder="No model / manual"
                    options={[
                      { value: '', label: 'No model / manual' },
                      ...filteredModels.map((m) => ({
                        value: m.id,
                        label: [m.manufacturer, m.name, m.modelNumber].filter(Boolean).join(' '),
                      })),
                    ]}
                  />
                  <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                    Pick a model to auto-fill details
                  </Typography.Text>
                </Field>
              )}
            />
          </Col>
          <Col xs={24} sm={12}>
            <Controller
              name="locationId"
              control={control}
              render={({ field }) => (
                <Field label="Location">
                  <Select
                    {...field}
                    style={{ width: '100%' }}
                    placeholder="Unassigned Location"
                    options={[
                      { value: '', label: 'Unassigned Location' },
                      ...locations.map((l) => ({ value: l.id, label: l.name })),
                    ]}
                  />
                </Field>
              )}
            />
          </Col>
          <Col xs={24} sm={12}>
            <Controller name="brand" control={control} render={({ field }) => (
              <Field label="Brand"><Input {...field} /></Field>
            )} />
          </Col>
          <Col xs={24} sm={12}>
            <Controller name="model" control={control} render={({ field }) => (
              <Field label="Model"><Input {...field} /></Field>
            )} />
          </Col>
          <Col xs={24} sm={12}>
            <Controller name="serialNumber" control={control} render={({ field }) => (
              <Field label="Serial Number"><Input {...field} /></Field>
            )} />
          </Col>
          <Col xs={24} sm={12}>
            <Controller name="condition" control={control} render={({ field }) => (
              <Field label="Condition">
                <Select
                  {...field}
                  style={{ width: '100%' }}
                  options={['NEW', 'GOOD', 'FAIR', 'DAMAGED'].map((c) => ({ value: c, label: c }))}
                />
              </Field>
            )} />
          </Col>
          <Col xs={24} sm={12}>
            <Controller
              name="purchasePrice"
              control={control}
              render={({ field }) => (
                <Field label="Purchase Cost" error={errors.purchasePrice?.message}>
                  <InputNumber
                    value={field.value}
                    onChange={(v) => field.onChange(v ?? 0)}
                    onBlur={field.onBlur}
                    min={0}
                    style={{ width: '100%' }}
                    status={errors.purchasePrice ? 'error' : undefined}
                  />
                </Field>
              )}
            />
          </Col>
          <Col xs={24} sm={12}>
            <Controller name="purchaseDate" control={control} render={({ field }) => (
              <Field label="Purchase Date"><Input {...field} type="date" /></Field>
            )} />
          </Col>
          <Col xs={24} sm={12}>
            <Controller name="vendor" control={control} render={({ field }) => (
              <Field label="Vendor"><Input {...field} /></Field>
            )} />
          </Col>
          <Col xs={24} sm={12}>
            <Controller name="invoiceNumber" control={control} render={({ field }) => (
              <Field label="Invoice Number"><Input {...field} /></Field>
            )} />
          </Col>
          <Col xs={24} sm={12}>
            <Controller name="warrantyEnd" control={control} render={({ field }) => (
              <Field label="Warranty Expiry"><Input {...field} type="date" /></Field>
            )} />
          </Col>
          <Col xs={24}>
            <Controller name="notes" control={control} render={({ field }) => (
              <Field label="Notes"><Input.TextArea {...field} autoSize={{ minRows: 2, maxRows: 5 }} /></Field>
            )} />
          </Col>
        </Row>
      </form>
    </Modal>
  );
}
