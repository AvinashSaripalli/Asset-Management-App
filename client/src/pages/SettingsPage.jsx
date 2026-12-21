import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Flex, Input, Select, Tabs, Tag, Typography, message } from 'antd';
import { Boxes, Building2, Cpu, MapPin, Plus } from 'lucide-react';
import api from '../services/api';
import { EmptyState, PageHeader, Section } from '../components/ui';

const COUNT_TAG = {
  marginInlineEnd: 0,
  borderRadius: 999,
  border: 'none',
  background: '#F1F5F9',
  color: '#475569',
  fontWeight: 600,
};

function IconChip({ icon: Icon, color = '#4F46E5' }) {
  return (
    <div
      style={{
        width: 34,
        height: 34,
        borderRadius: 10,
        background: `linear-gradient(140deg, ${color}1F 0%, ${color}0A 100%)`,
        border: `1px solid ${color}24`,
        color,
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0,
      }}
    >
      <Icon size={16} />
    </div>
  );
}

function Labeled({ label, children }) {
  return (
    <div>
      <Typography.Text
        style={{
          display: 'block',
          fontSize: 10.5,
          fontWeight: 700,
          letterSpacing: '0.05em',
          textTransform: 'uppercase',
          color: '#64748B',
          marginBottom: 4,
        }}
      >
        {label}
      </Typography.Text>
      {children}
    </div>
  );
}

function AddBar({ children, onAdd, disabled, label, pending }) {
  return (
    <div style={{ padding: 14, borderRadius: 14, background: '#F8FAFC', border: '1px solid #EEF1F6' }}>
      <Flex vertical gap={10}>
        <Flex align="center" gap={7}>
          <Plus size={14} color="#4F46E5" />
          <Typography.Text strong style={{ fontSize: 13 }}>{`Add ${label}`}</Typography.Text>
        </Flex>
        {children}
        <Flex>
          <Button type="primary" size="small" disabled={disabled} loading={pending} onClick={onAdd}>
            {`Add ${label}`}
          </Button>
        </Flex>
      </Flex>
    </div>
  );
}

function RecordRow({ icon, color, title, meta, count, action }) {
  return (
    <Flex
      align="center"
      gap={12}
      style={{ padding: '10px 12px', border: '1px solid #EEF1F6', borderRadius: 12, background: '#FFFFFF' }}
    >
      <IconChip icon={icon} color={color} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <Typography.Text strong style={{ display: 'block', fontSize: 13.5 }} ellipsis>{title}</Typography.Text>
        <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }} ellipsis>{meta || '—'}</Typography.Text>
      </div>
      {count !== undefined && <Tag style={COUNT_TAG}>{`${count} assets`}</Tag>}
      {action}
    </Flex>
  );
}

function RecordList({ children, emptyTitle, emptyMessage, isEmpty }) {
  if (isEmpty) return <EmptyState title={emptyTitle} message={emptyMessage} />;
  return (
    <Flex vertical gap={8} style={{ maxHeight: 430, overflowY: 'auto', paddingRight: 4 }}>
      {children}
    </Flex>
  );
}

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('categories');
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

  const toast = (text) => message.success(text);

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
      toast('Category added');
    },
    onError: (err) => setErrMsg(err.response?.data?.message || 'Failed to create category'),
  });

  const addLocation = useMutation({
    mutationFn: (payload) => api.post('/locations', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['locations'] });
      setLocForm({ name: '', code: '', city: '' });
      setErrMsg('');
      toast('Location added');
    },
    onError: (err) => setErrMsg(err.response?.data?.message || 'Failed to create location'),
  });

  const addDepartment = useMutation({
    mutationFn: (payload) => api.post('/departments', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      setDepForm({ name: '', code: '', headName: '' });
      setErrMsg('');
      toast('Department added');
    },
    onError: (err) => setErrMsg(err.response?.data?.message || 'Failed to create department'),
  });

  const addModel = useMutation({
    mutationFn: (payload) => api.post('/models', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['models'] });
      setModelForm({ name: '', modelNumber: '', manufacturer: '', categoryId: '', defaultWarrantyMonths: '' });
      setErrMsg('');
      toast('Model added');
    },
    onError: (err) => setErrMsg(err.response?.data?.message || 'Failed to create model'),
  });

  const toggleModel = useMutation({
    mutationFn: ({ id, status }) => api.put(`/models/${id}`, { status }),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['models'] });
      setErrMsg('');
      toast(vars.status === 'RETIRED' ? 'Model retired' : 'Model activated');
    },
    onError: (err) => setErrMsg(err.response?.data?.message || 'Failed to update model'),
  });

  const fieldGrid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 };

  const panels = {
    categories: {
      icon: Boxes,
      label: 'Categories',
      color: '#4F46E5',
      node: (
        <Flex vertical gap={16}>
          <AddBar
            label="category"
            disabled={!catForm.name || catForm.code.length < 2 || addCategory.isPending}
            pending={addCategory.isPending}
            onAdd={() => addCategory.mutate(catForm)}
          >
            <div style={fieldGrid}>
              <Labeled label="Category name"><Input placeholder="e.g. Tablets" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} /></Labeled>
              <Labeled label="Code"><Input placeholder="e.g. TAB" value={catForm.code} onChange={(e) => setCatForm({ ...catForm, code: e.target.value })} /></Labeled>
            </div>
          </AddBar>
          <RecordList isEmpty={categories.length === 0} emptyTitle="No categories yet" emptyMessage="Create your first asset category to start classifying the register.">
            {categories.map((c) => (
              <RecordRow key={c.id} icon={Boxes} color="#4F46E5" title={`${c.name} (${c.code})`} meta={`Useful life ${c.usefulLifeYears || '—'} years · salvage ${c.salvagePercent ?? 0}%`} count={c._count?.assets || 0} />
            ))}
          </RecordList>
        </Flex>
      ),
    },
    locations: {
      icon: MapPin,
      label: 'Locations',
      color: '#0891B2',
      node: (
        <Flex vertical gap={16}>
          <AddBar
            label="location"
            disabled={!locForm.name || locForm.code.length < 2 || addLocation.isPending}
            pending={addLocation.isPending}
            onAdd={() => addLocation.mutate(locForm)}
          >
            <div style={fieldGrid}>
              <Labeled label="Location name"><Input placeholder="e.g. Mumbai Hub" value={locForm.name} onChange={(e) => setLocForm({ ...locForm, name: e.target.value })} /></Labeled>
              <Labeled label="Code"><Input placeholder="e.g. MUM" value={locForm.code} onChange={(e) => setLocForm({ ...locForm, code: e.target.value })} /></Labeled>
              <Labeled label="City"><Input placeholder="Optional" value={locForm.city} onChange={(e) => setLocForm({ ...locForm, city: e.target.value })} /></Labeled>
            </div>
          </AddBar>
          <RecordList isEmpty={locations.length === 0} emptyTitle="No locations yet" emptyMessage="Add an office, store room or data centre to anchor your assets.">
            {locations.map((l) => (
              <RecordRow key={l.id} icon={MapPin} color="#0891B2" title={`${l.name} (${l.code})`} meta={[l.building, l.floor, l.city].filter(Boolean).join(' · ') || 'No address details'} count={l._count?.assets || 0} />
            ))}
          </RecordList>
        </Flex>
      ),
    },
    models: {
      icon: Cpu,
      label: 'Models',
      color: '#7C3AED',
      node: (
        <Flex vertical gap={16}>
          <AddBar
            label="model"
            disabled={!modelForm.name || !modelForm.modelNumber || !modelForm.categoryId || addModel.isPending}
            pending={addModel.isPending}
            onAdd={() =>
              addModel.mutate({
                ...modelForm,
                defaultWarrantyMonths: modelForm.defaultWarrantyMonths === '' ? null : Number(modelForm.defaultWarrantyMonths),
              })
            }
          >
            <div style={fieldGrid}>
              <Labeled label="Model name"><Input placeholder="e.g. Latitude 5440" value={modelForm.name} onChange={(e) => setModelForm({ ...modelForm, name: e.target.value })} /></Labeled>
              <Labeled label="Model number"><Input placeholder="e.g. L5440" value={modelForm.modelNumber} onChange={(e) => setModelForm({ ...modelForm, modelNumber: e.target.value })} /></Labeled>
              <Labeled label="Manufacturer"><Input placeholder="e.g. Dell" value={modelForm.manufacturer} onChange={(e) => setModelForm({ ...modelForm, manufacturer: e.target.value })} /></Labeled>
              <Labeled label="Category">
                <Select
                  placeholder="Select category"
                  value={modelForm.categoryId || undefined}
                  onChange={(v) => setModelForm({ ...modelForm, categoryId: v })}
                  options={categories.map((c) => ({ value: c.id, label: c.name }))}
                />
              </Labeled>
              <Labeled label="Warranty (months)"><Input placeholder="12" type="number" value={modelForm.defaultWarrantyMonths} onChange={(e) => setModelForm({ ...modelForm, defaultWarrantyMonths: e.target.value })} /></Labeled>
            </div>
          </AddBar>
          <RecordList isEmpty={models.length === 0} emptyTitle="No enterprise models yet" emptyMessage="Create a model to standardise specs, warranty and depreciation defaults.">
            {models.map((m) => (
              <RecordRow
                key={m.id}
                icon={Cpu}
                color="#7C3AED"
                title={`${m.manufacturer ? `${m.manufacturer} ` : ''}${m.name} (${m.modelNumber})`}
                meta={`${m.category?.name || 'Uncategorised'}${m.status === 'RETIRED' ? ' · Retired' : ''}`}
                count={m._count?.assets || 0}
                action={
                  <Button size="small" onClick={() => toggleModel.mutate({ id: m.id, status: m.status === 'RETIRED' ? 'ACTIVE' : 'RETIRED' })}>
                    {m.status === 'RETIRED' ? 'Activate' : 'Retire'}
                  </Button>
                }
              />
            ))}
          </RecordList>
        </Flex>
      ),
    },
    departments: {
      icon: Building2,
      label: 'Departments',
      color: '#059669',
      node: (
        <Flex vertical gap={16}>
          <AddBar
            label="department"
            disabled={!depForm.name || depForm.code.length < 2 || addDepartment.isPending}
            pending={addDepartment.isPending}
            onAdd={() => addDepartment.mutate(depForm)}
          >
            <div style={fieldGrid}>
              <Labeled label="Department name"><Input placeholder="e.g. Finance" value={depForm.name} onChange={(e) => setDepForm({ ...depForm, name: e.target.value })} /></Labeled>
              <Labeled label="Code"><Input placeholder="e.g. FIN" value={depForm.code} onChange={(e) => setDepForm({ ...depForm, code: e.target.value })} /></Labeled>
              <Labeled label="Head of department"><Input placeholder="Optional" value={depForm.headName} onChange={(e) => setDepForm({ ...depForm, headName: e.target.value })} /></Labeled>
            </div>
          </AddBar>
          <RecordList isEmpty={departments.length === 0} emptyTitle="No departments yet" emptyMessage="Group custodians into departments for reporting and approvals.">
            {departments.map((d) => (
              <RecordRow key={d.id} icon={Building2} color="#059669" title={`${d.name} (${d.code})`} meta={d.headName ? `Head: ${d.headName}` : 'No department head'} />
            ))}
          </RecordList>
        </Flex>
      ),
    },
  };

  return (
    <Flex vertical gap={20}>
      <PageHeader eyebrow="Administration" title="System Settings" subtitle="Master classifications, enterprise models and physical site locations" />

      {errMsg && <Alert type="error" showIcon closable message={errMsg} onClose={() => setErrMsg('')} />}

      <Section flush>
        <Tabs
          activeKey={tab}
          onChange={setTab}
          style={{ padding: '0 20px' }}
          items={Object.entries(panels).map(([key, panel]) => {
            const Icon = panel.icon;
            const count = key === 'categories' ? categories.length : key === 'locations' ? locations.length : key === 'models' ? models.length : departments.length;
            return {
              key,
              label: (
                <Flex align="center" gap={7}>
                  <Icon size={15} />
                  {`${panel.label} (${count})`}
                </Flex>
              ),
            };
          })}
        />
        <div style={{ padding: 20 }}>{panels[tab].node}</div>
      </Section>
    </Flex>
  );
}
