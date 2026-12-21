import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Card,
  Divider,
  Flex,
  Input,
  Modal,
  Progress,
  Select,
  Spin,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import { AlertTriangle, FileCheck2, KeyRound, Building, Plus, UserPlus, UserMinus, Search } from 'lucide-react';
import api from '../services/api';
import { EmptyState, PageHeader, SavedViewsBar, StatCard, StatGrid, StatusChip } from '../components/ui';
import { useMoney } from '../hooks/useMoney';
import useSavedViews from '../hooks/useSavedViews';
import { useAuth } from '../context/AuthContext';
import { PERMISSIONS, can } from '../permissions';

const Loading = () => (
  <Flex justify="center" style={{ padding: '40px 0' }}>
    <Spin />
  </Flex>
);

const PILL_TAG = { marginInlineEnd: 0, borderRadius: 999, border: 'none', background: '#F1F5F9', color: '#475569', fontWeight: 600 };

const CONTRACT_TONE = {
  ACTIVE: '#059669',
  EXPIRING: '#D97706',
  EXPIRED: '#DC2626',
  CANCELLED: '#64748B',
};

function EntityChip({ icon: Icon, color }) {
  return (
    <div
      style={{
        width: 40,
        height: 40,
        borderRadius: 12,
        background: `linear-gradient(140deg, ${color}1F 0%, ${color}0A 100%)`,
        border: `1px solid ${color}24`,
        color,
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0,
      }}
    >
      <Icon size={18} />
    </div>
  );
}

function InitialChip({ name, color = '#4F46E5' }) {
  return (
    <div
      style={{
        width: 40,
        height: 40,
        borderRadius: 12,
        background: `linear-gradient(140deg, ${color} 0%, ${color}BB 100%)`,
        color: '#fff',
        display: 'grid',
        placeItems: 'center',
        fontWeight: 800,
        fontSize: 15,
        flexShrink: 0,
      }}
    >
      {(name || '?').charAt(0).toUpperCase()}
    </div>
  );
}

export default function ContractsLicensesPage() {
  const { user } = useAuth();
  const { format } = useMoney();
  const queryClient = useQueryClient();
  const canManage = can(user, PERMISSIONS.SETTINGS_MANAGE);
  const canIssue = can(user, PERMISSIONS.ASSET_ISSUE);

  const [tab, setTab] = useState('licenses');
  const [search, setSearch] = useState('');
  const [viewId, setViewId] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const { views, saveView, removeView } = useSavedViews('assetflow.contracts.views');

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

  const q = search.trim().toLowerCase();
  const matches = (values) => !q || values.filter(Boolean).some((v) => String(v).toLowerCase().includes(q));
  const renewTime = (d) => (d ? new Date(d).getTime() : Number.MAX_SAFE_INTEGER);
  const sortedLicenses = licenses.filter((l) => matches([l.name, l.publisher])).sort((a, b) => renewTime(a.renewalDate) - renewTime(b.renewalDate));
  const sortedContracts = contracts
    .filter((c) => matches([c.title, c.contractNumber, c.vendor?.name]))
    .sort((a, b) => (a.daysRemaining ?? Number.MAX_SAFE_INTEGER) - (b.daysRemaining ?? Number.MAX_SAFE_INTEGER));
  const filteredVendors = vendors.filter((v) => matches([v.name, v.contactName, v.contactEmail]));

  const createVendorMut = useMutation({
    mutationFn: (payload) => api.post('/governance/vendors', payload),
    onSuccess: () => {
      refreshAll();
      setVendorOpen(false);
      setVendorForm({ name: '', contactName: '', contactEmail: '', contactPhone: '', slaTier: 'STANDARD' });
      message.success('Vendor registered');
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Failed to add vendor'),
  });

  const createContractMut = useMutation({
    mutationFn: (payload) => api.post('/governance/contracts', payload),
    onSuccess: () => {
      refreshAll();
      setContractOpen(false);
      setContractForm({ vendorId: '', contractNumber: '', title: '', contractType: 'AMC', startDate: '', endDate: '', annualCost: '', noticeDays: 30 });
      message.success('Contract added');
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Failed to add contract'),
  });

  const createLicenseMut = useMutation({
    mutationFn: (payload) => api.post('/governance/licenses', payload),
    onSuccess: () => {
      refreshAll();
      setLicenseOpen(false);
      setLicenseForm({ name: '', publisher: '', vendorId: '', contractId: '', licenseType: 'PER_USER', totalSeats: 10, costPerSeat: '', renewalDate: '' });
      message.success('Software license created');
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Failed to add license'),
  });

  const assignSeatMut = useMutation({
    mutationFn: ({ licenseId, payload }) => api.post(`/governance/licenses/${licenseId}/assign`, payload),
    onSuccess: () => {
      refreshAll();
      setAssignTarget(null);
      setAssignForm({ userId: '', notes: '' });
      message.success('License seat assigned');
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Failed to assign seat'),
  });

  const revokeSeatMut = useMutation({
    mutationFn: ({ licenseId, assignmentId }) => api.post(`/governance/licenses/${licenseId}/revoke/${assignmentId}`),
    onSuccess: () => {
      refreshAll();
      message.success('License seat reclaimed');
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Failed to reclaim seat'),
  });

  return (
    <Flex vertical gap={20}>
      <PageHeader
        eyebrow="Governance"
        title="Contracts & Software Licenses"
        subtitle="Govern software seat compliance, AMC/warranty renewals, and vendor SLAs."
        actions={canManage && (
          <>
            <Button icon={<Plus size={16} />} onClick={() => setVendorOpen(true)}>Add Vendor</Button>
            <Button icon={<Plus size={16} />} onClick={() => setContractOpen(true)}>Add Contract</Button>
            <Button type="primary" icon={<Plus size={16} />} onClick={() => setLicenseOpen(true)}>Add License</Button>
          </>
        )}
      />

      {errorMsg && <Alert type="error" showIcon closable message={errorMsg} onClose={() => setErrorMsg('')} />}

      <StatGrid>
        <StatCard icon={KeyRound} label="Software licenses" value={String(licenses.length)} sub="Tracked entitlements" />
        <StatCard icon={FileCheck2} label="Contracts" value={String(contracts.length)} sub="AMC, warranty & leases" color="#0891B2" />
        <StatCard icon={Building} label="Vendors" value={String(vendors.length)} sub="Registered suppliers" color="#059669" />
        <StatCard
          icon={AlertTriangle}
          label="Seat compliance"
          value={String(licenses.filter((l) => l.complianceStatus === 'OVER_ALLOCATED').length)}
          sub="Over-allocated licenses"
          color="#DC2626"
        />
      </StatGrid>

      <Card styles={{ body: { paddingTop: 0 } }}>
        <Tabs
          activeKey={tab}
          onChange={setTab}
          items={[
            { key: 'licenses', label: <Flex align="center" gap={6}><KeyRound size={15} /> {`Software & SaaS (${licenses.length})`}</Flex> },
            { key: 'contracts', label: <Flex align="center" gap={6}><FileCheck2 size={15} /> {`AMC & Contracts (${contracts.length})`}</Flex> },
            { key: 'vendors', label: <Flex align="center" gap={6}><Building size={15} /> {`Vendors (${vendors.length})`}</Flex> },
          ]}
        />

        <Flex gap={8} align="center" wrap="wrap" style={{ marginBottom: 16 }}>
          <Input
            size="small"
            placeholder="Search this tab..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setViewId(''); }}
            prefix={<Search size={16} color="#64748B" />}
            style={{ flex: 1, minWidth: 220 }}
          />
          <SavedViewsBar
            views={views}
            viewId={viewId}
            onApply={(id) => {
              setViewId(id);
              setSearch(views.find((v) => v.id === id)?.filters?.search || '');
            }}
            onSave={(name) => {
              const id = saveView(name, { search });
              setViewId(id);
            }}
            onDelete={(id) => {
              removeView(id);
              setViewId('');
            }}
            allLabel="All"
          />
          <div style={{ flex: 1 }} />
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Licenses and contracts are sorted by renewal urgency
          </Typography.Text>
        </Flex>

        {tab === 'licenses' && (
          licensesLoading ? (
            <Loading />
          ) : sortedLicenses.length === 0 ? (
            <EmptyState icon={KeyRound} title="No software licenses yet" message="Add a license to track seat allocations and renewals." />
          ) : (
            <Flex vertical gap={12}>
              {sortedLicenses.map((lic) => {
                const pct = lic.totalSeats > 0 ? Math.min(100, Math.round((lic.usedSeats / lic.totalSeats) * 100)) : 0;
                return (
                  <div key={lic.id} className="af-hover-card" style={{ padding: 16, borderRadius: 14, border: '1px solid #EEF1F6', background: '#FFFFFF' }}>
                    <Flex justify="space-between" gap={12} align="flex-start" wrap="wrap">
                      <Flex gap={12} align="flex-start" style={{ minWidth: 0 }}>
                        <EntityChip icon={KeyRound} color="#4F46E5" />
                        <div style={{ minWidth: 0 }}>
                          <Flex gap={8} align="center" wrap="wrap">
                            <Typography.Text strong style={{ fontSize: 15.5 }}>{lic.name}</Typography.Text>
                            <Tag style={PILL_TAG}>{lic.licenseType.replaceAll('_', ' ')}</Tag>
                            <StatusChip status={lic.complianceStatus} />
                          </Flex>
                          <Typography.Text type="secondary" style={{ display: 'block', marginTop: 2, fontSize: 12 }}>
                            {lic.publisher || 'Unknown publisher'} · {format(lic.costPerSeat)} / seat
                            {lic.renewalDate ? ` · Renews ${new Date(lic.renewalDate).toLocaleDateString('en-IN')}` : ''}
                          </Typography.Text>
                        </div>
                      </Flex>
                      <Flex gap={14} align="center" wrap>
                        <div style={{ textAlign: 'right' }}>
                          <Typography.Text strong style={{ display: 'block', fontSize: 15 }}>
                            {`${lic.usedSeats} / ${lic.totalSeats}`}
                          </Typography.Text>
                          <Typography.Text type="secondary" style={{ fontSize: 11 }}>seats used</Typography.Text>
                        </div>
                        {canIssue && (
                          <Button
                            size="small"
                            icon={<UserPlus size={14} />}
                            disabled={lic.availableSeats <= 0}
                            onClick={() => setAssignTarget(lic)}
                          >
                            Assign Seat
                          </Button>
                        )}
                      </Flex>
                    </Flex>
                    <Flex justify="space-between" style={{ marginTop: 12, fontSize: 11.5, color: '#64748B', fontWeight: 600 }}>
                      <span>{`${pct}% allocated`}</span>
                      <span style={{ color: lic.availableSeats <= 0 ? '#B91C1C' : '#64748B' }}>
                        {lic.availableSeats >= 0
                          ? `${lic.availableSeats} seat(s) available`
                          : `${Math.abs(lic.availableSeats)} seat(s) over capacity`}
                      </span>
                    </Flex>
                    <Progress
                      percent={pct}
                      showInfo={false}
                      strokeWidth={6}
                      strokeColor={lic.complianceStatus === 'OVER_ALLOCATED' ? '#EF4444' : lic.complianceStatus === 'NEAR_CAPACITY' ? '#F59E0B' : '#4F46E5'}
                      trailColor="#F1F5F9"
                      style={{ marginTop: 4 }}
                    />
                    {lic.assignments.length > 0 && (
                      <>
                        <Divider style={{ margin: '10px 0' }} />
                        <Flex gap={6} wrap="wrap">
                          {lic.assignments.map((a) => (
                            <Tag
                              key={a.id}
                              closable={canIssue}
                              closeIcon={canIssue ? <UserMinus size={13} /> : undefined}
                              onClose={(e) => {
                                e.preventDefault();
                                if (canIssue) revokeSeatMut.mutate({ licenseId: lic.id, assignmentId: a.id });
                              }}
                              style={{ ...PILL_TAG, background: '#F8FAFC', border: '1px solid #EEF1F6' }}
                            >
                              {a.user?.name || a.asset?.assetCode || 'Assigned'}
                            </Tag>
                          ))}
                        </Flex>
                      </>
                    )}
                  </div>
                );
              })}
            </Flex>
          )
        )}

        {tab === 'contracts' && (
          contractsLoading ? (
            <Loading />
          ) : sortedContracts.length === 0 ? (
            <EmptyState icon={FileCheck2} title="No contracts yet" message="Add AMC, warranty or lease contracts to track renewals." />
          ) : (
            <Flex vertical gap={10}>
              {sortedContracts.map((c) => {
                const tone = CONTRACT_TONE[c.computedStatus] || '#64748B';
                const urgency = c.daysRemaining < 0 ? 'EXPIRED' : c.daysRemaining <= 30 ? 'EXPIRING' : 'ACTIVE';
                const urgencyLabel = c.daysRemaining < 0 ? `${Math.abs(c.daysRemaining)}d overdue` : `${c.daysRemaining}d left`;
                return (
                  <div key={c.id} className="af-hover-card" style={{ padding: 16, borderRadius: 14, border: '1px solid #EEF1F6', background: '#FFFFFF' }}>
                    <Flex justify="space-between" gap={14} align="flex-start" wrap="wrap">
                      <Flex gap={12} align="flex-start" style={{ minWidth: 0 }}>
                        <EntityChip icon={FileCheck2} color={tone} />
                        <div style={{ minWidth: 0 }}>
                          <Flex gap={8} align="center" wrap="wrap">
                            <Typography.Text strong style={{ fontSize: 15.5 }}>{c.title}</Typography.Text>
                            <StatusChip status={c.computedStatus} />
                            <Tag style={PILL_TAG}>{c.contractType.replaceAll('_', ' ')}</Tag>
                          </Flex>
                          <Flex gap={12} align="center" wrap style={{ marginTop: 3 }}>
                            <Typography.Text type="secondary" style={{ fontSize: 12, fontFamily: 'JetBrains Mono, monospace' }}>{c.contractNumber}</Typography.Text>
                            <Flex align="center" gap={5}>
                              <Building size={12} color="#94A3B8" />
                              <Typography.Text type="secondary" style={{ fontSize: 12 }}>{c.vendor?.name} · {c.vendor?.slaTier} SLA</Typography.Text>
                            </Flex>
                            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                              {`Ends ${new Date(c.endDate).toLocaleDateString('en-IN')}`}
                            </Typography.Text>
                          </Flex>
                        </div>
                      </Flex>
                      <Flex vertical align="flex-end" gap={6}>
                        <Typography.Text strong style={{ fontSize: 15 }}>
                          {format(c.annualCost)}
                          <span style={{ fontSize: 11, fontWeight: 500, color: '#94A3B8' }}> /yr</span>
                        </Typography.Text>
                        <StatusChip status={urgency} label={urgencyLabel} />
                      </Flex>
                    </Flex>
                  </div>
                );
              })}
            </Flex>
          )
        )}

        {tab === 'vendors' && (
          vendorsLoading ? (
            <Loading />
          ) : filteredVendors.length === 0 ? (
            <EmptyState icon={Building} title="No vendors yet" message="Register vendors to attach contracts and licenses." />
          ) : (
            <Flex vertical gap={10}>
              {filteredVendors.map((v) => (
                <Flex
                  key={v.id}
                  className="af-hover-card"
                  justify="space-between"
                  align="center"
                  wrap="wrap"
                  gap={12}
                  style={{ padding: 16, borderRadius: 14, border: '1px solid #EEF1F6', background: '#FFFFFF' }}
                >
                  <Flex gap={12} align="center" style={{ minWidth: 0 }}>
                    <InitialChip name={v.name} color={v.slaTier === 'GOLD' ? '#D97706' : v.slaTier === 'SILVER' ? '#64748B' : '#4F46E5'} />
                    <div style={{ minWidth: 0 }}>
                      <Flex gap={8} align="center" wrap="wrap">
                        <Typography.Text strong style={{ fontSize: 15.5 }}>{v.name}</Typography.Text>
                        <Tag color={v.slaTier === 'GOLD' ? 'warning' : 'default'} style={PILL_TAG}>{`${v.slaTier} SLA`}</Tag>
                      </Flex>
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        {[v.contactName, v.contactEmail, v.contactPhone].filter(Boolean).join(' · ') || 'No contact info'}
                      </Typography.Text>
                    </div>
                  </Flex>
                  <Flex gap={6} wrap="wrap">
                    <Tag style={PILL_TAG}>{`${v._count?.contracts || 0} contracts`}</Tag>
                    <Tag style={PILL_TAG}>{`${v._count?.licenses || 0} licenses`}</Tag>
                  </Flex>
                </Flex>
              ))}
            </Flex>
          )
        )}
      </Card>

      <Modal
        open={vendorOpen}
        onCancel={() => setVendorOpen(false)}
        title="Register Vendor"
        okText="Save Vendor"
        confirmLoading={createVendorMut.isPending}
        okButtonProps={{ disabled: !vendorForm.name.trim() || createVendorMut.isPending }}
        onOk={() => createVendorMut.mutate(vendorForm)}
      >
        <Flex vertical gap={12} style={{ marginTop: 8 }}>
          <Input placeholder="Vendor Name" value={vendorForm.name} onChange={(e) => setVendorForm({ ...vendorForm, name: e.target.value })} />
          <Select
            value={vendorForm.slaTier}
            onChange={(v) => setVendorForm({ ...vendorForm, slaTier: v })}
            options={['GOLD', 'SILVER', 'STANDARD'].map((t) => ({ value: t, label: t }))}
          />
          <Input placeholder="Contact Name" value={vendorForm.contactName} onChange={(e) => setVendorForm({ ...vendorForm, contactName: e.target.value })} />
          <Input placeholder="Contact Email" value={vendorForm.contactEmail} onChange={(e) => setVendorForm({ ...vendorForm, contactEmail: e.target.value })} />
          <Input placeholder="Contact Phone" value={vendorForm.contactPhone} onChange={(e) => setVendorForm({ ...vendorForm, contactPhone: e.target.value })} />
        </Flex>
      </Modal>

      <Modal
        open={contractOpen}
        onCancel={() => setContractOpen(false)}
        title="Add AMC / Vendor Contract"
        okText="Save Contract"
        width={620}
        confirmLoading={createContractMut.isPending}
        okButtonProps={{ disabled: !contractForm.vendorId || !contractForm.contractNumber || !contractForm.title || !contractForm.startDate || !contractForm.endDate || createContractMut.isPending }}
        onOk={() => createContractMut.mutate(contractForm)}
      >
        <Flex vertical gap={12} style={{ marginTop: 8 }}>
          <Select
            value={contractForm.vendorId || undefined}
            onChange={(v) => setContractForm({ ...contractForm, vendorId: v })}
            placeholder="Vendor"
            options={vendors.map((v) => ({ value: v.id, label: v.name }))}
          />
          <Flex gap={12}>
            <Input placeholder="Contract Number" value={contractForm.contractNumber} onChange={(e) => setContractForm({ ...contractForm, contractNumber: e.target.value })} style={{ flex: 1 }} />
            <Select
              value={contractForm.contractType}
              onChange={(v) => setContractForm({ ...contractForm, contractType: v })}
              style={{ flex: 1 }}
              options={['AMC', 'WARRANTY', 'LEASE', 'SAAS_AGREEMENT', 'SUPPORT'].map((t) => ({ value: t, label: t.replaceAll('_', ' ') }))}
            />
          </Flex>
          <Input placeholder="Title / Scope" value={contractForm.title} onChange={(e) => setContractForm({ ...contractForm, title: e.target.value })} />
          <Flex gap={12}>
            <Input type="date" placeholder="Start Date" value={contractForm.startDate} onChange={(e) => setContractForm({ ...contractForm, startDate: e.target.value })} style={{ flex: 1 }} />
            <Input type="date" placeholder="End Date" value={contractForm.endDate} onChange={(e) => setContractForm({ ...contractForm, endDate: e.target.value })} style={{ flex: 1 }} />
          </Flex>
          <Flex gap={12}>
            <Input type="number" placeholder="Annual Cost" value={contractForm.annualCost} onChange={(e) => setContractForm({ ...contractForm, annualCost: e.target.value })} style={{ flex: 1 }} />
            <Input type="number" placeholder="Renewal Notice (Days)" value={contractForm.noticeDays} onChange={(e) => setContractForm({ ...contractForm, noticeDays: e.target.value })} style={{ flex: 1 }} />
          </Flex>
        </Flex>
      </Modal>

      <Modal
        open={licenseOpen}
        onCancel={() => setLicenseOpen(false)}
        title="Add Software / SaaS License"
        okText="Save License"
        width={620}
        confirmLoading={createLicenseMut.isPending}
        okButtonProps={{ disabled: !licenseForm.name.trim() || createLicenseMut.isPending }}
        onOk={() => createLicenseMut.mutate(licenseForm)}
      >
        <Flex vertical gap={12} style={{ marginTop: 8 }}>
          <Input placeholder="Software Name (e.g. Microsoft 365 Business)" value={licenseForm.name} onChange={(e) => setLicenseForm({ ...licenseForm, name: e.target.value })} />
          <Flex gap={12}>
            <Input placeholder="Publisher" value={licenseForm.publisher} onChange={(e) => setLicenseForm({ ...licenseForm, publisher: e.target.value })} style={{ flex: 1 }} />
            <Select
              value={licenseForm.licenseType}
              onChange={(v) => setLicenseForm({ ...licenseForm, licenseType: v })}
              style={{ flex: 1 }}
              options={['PER_USER', 'PER_DEVICE', 'SITE', 'SUBSCRIPTION'].map((t) => ({ value: t, label: t.replaceAll('_', ' ') }))}
            />
          </Flex>
          <Flex gap={12}>
            <Input type="number" placeholder="Total Seats" value={licenseForm.totalSeats} onChange={(e) => setLicenseForm({ ...licenseForm, totalSeats: e.target.value })} style={{ flex: 1 }} />
            <Input type="number" placeholder="Cost Per Seat" value={licenseForm.costPerSeat} onChange={(e) => setLicenseForm({ ...licenseForm, costPerSeat: e.target.value })} style={{ flex: 1 }} />
          </Flex>
          <Input type="date" placeholder="Renewal Date (optional)" value={licenseForm.renewalDate} onChange={(e) => setLicenseForm({ ...licenseForm, renewalDate: e.target.value })} />
        </Flex>
      </Modal>

      <Modal
        open={Boolean(assignTarget)}
        onCancel={() => setAssignTarget(null)}
        title={`Assign Seat — ${assignTarget?.name || ''}`}
        okText="Assign Seat"
        confirmLoading={assignSeatMut.isPending}
        okButtonProps={{ disabled: !assignForm.userId || assignSeatMut.isPending }}
        onOk={() => assignSeatMut.mutate({ licenseId: assignTarget.id, payload: assignForm })}
      >
        <Flex vertical gap={12} style={{ marginTop: 8 }}>
          <Select
            value={assignForm.userId || undefined}
            onChange={(v) => setAssignForm({ ...assignForm, userId: v })}
            placeholder="Staff Member"
            showSearch
            optionFilterProp="label"
            options={users.filter((u) => u.status === 'ACTIVE').map((u) => ({ value: u.id, label: `${u.name} (${u.email})` }))}
          />
          <Input placeholder="Notes (optional)" value={assignForm.notes} onChange={(e) => setAssignForm({ ...assignForm, notes: e.target.value })} />
        </Flex>
      </Modal>
    </Flex>
  );
}
