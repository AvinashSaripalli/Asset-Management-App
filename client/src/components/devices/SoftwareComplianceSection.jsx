import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button, Flex, Input, Select, Tabs, Tag, Typography, message } from 'antd';
import { ShieldAlert, PackageSearch, Plus, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { DataTable, EmptyState, Section } from '../ui';

const LICENSE_COLOR = {
  COMPLIANT: 'green',
  UNDER_LICENSED: 'red',
  UNLICENSED: 'default',
};

const SEVERITY_COLOR = {
  CRITICAL: 'red',
  HIGH: 'volcano',
  MEDIUM: 'orange',
  LOW: 'blue',
};

export default function SoftwareComplianceSection({ canManage }) {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [ruleForm, setRuleForm] = useState({ namePattern: '', severity: 'HIGH', reason: '' });

  const swQ = useQuery({
    queryKey: ['devices', 'software-inventory'],
    queryFn: async () => (await api.get('/devices/software/inventory')).data.items || [],
  });

  const rulesQ = useQuery({
    queryKey: ['devices', 'prohibited-software'],
    queryFn: async () => (await api.get('/devices/software/prohibited')).data.rules || [],
  });

  const addRuleMut = useMutation({
    mutationFn: (payload) => api.post('/devices/software/prohibited', payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['devices', 'prohibited-software'] });
      setRuleForm({ namePattern: '', severity: 'HIGH', reason: '' });
      message.success('Prohibited software rule added');
    },
    onError: (err) => message.error(err.response?.data?.message || 'Failed to add rule'),
  });

  const delRuleMut = useMutation({
    mutationFn: (id) => api.delete(`/devices/software/prohibited/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['devices', 'prohibited-software'] });
      message.success('Rule removed');
    },
  });

  const softwareRows = (swQ.data || []).filter((item) =>
    !search.trim() ? true : `${item.name} ${item.publisher || ''}`.toLowerCase().includes(search.trim().toLowerCase())
  );

  const swColumns = [
    {
      title: 'Application',
      dataIndex: 'name',
      render: (name, row) => (
        <div>
          <Typography.Text strong>{name}</Typography.Text>
          <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
            {row.publisher || 'Unknown publisher'}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: 'Versions',
      dataIndex: 'versions',
      render: (versions) => (versions?.length ? versions.slice(0, 3).join(', ') : '-'),
    },
    {
      title: 'Installs',
      dataIndex: 'installCount',
      width: 90,
    },
    {
      title: 'License Compliance',
      dataIndex: 'licenseStatus',
      render: (status, row) => (
        <Tag color={LICENSE_COLOR[status] || 'default'}>
          {status === 'COMPLIANT'
            ? `Compliant (${row.installCount}/${row.matchedLicense?.totalSeats})`
            : status === 'UNDER_LICENSED'
              ? `Under-Licensed (${row.installCount}/${row.matchedLicense?.totalSeats})`
              : 'Unmapped'}
        </Tag>
      ),
    },
  ];

  return (
    <Section icon={PackageSearch} title="Software Discovery & Compliance">
      <Tabs
        items={[
          {
            key: 'inventory',
            label: `Discovered Software (${(swQ.data || []).length})`,
            children: (
              <Flex vertical gap={12}>
                <Input
                  size="small"
                  placeholder="Filter discovered applications or publishers..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{ maxWidth: 340 }}
                />
                {softwareRows.length === 0 ? (
                  <EmptyState
                    icon={PackageSearch}
                    title="No discovered software yet"
                    description="Enrolled endpoint agents will populate installed applications here on their next snapshot."
                  />
                ) : (
                  <DataTable
                    rowKey="name"
                    columns={swColumns}
                    dataSource={softwareRows}
                    loading={swQ.isLoading}
                    pagination={{ pageSize: 10 }}
                  />
                )}
              </Flex>
            ),
          },
          {
            key: 'prohibited',
            label: (
              <Flex align="center" gap={6}>
                <ShieldAlert size={14} />
                {`Prohibited Apps (${(rulesQ.data || []).length})`}
              </Flex>
            ),
            children: (
              <Flex vertical gap={14}>
                {canManage && (
                  <Flex gap={8} wrap="wrap">
                    <Input
                      size="small"
                      placeholder="App name pattern (e.g. uTorrent, AnyDesk)"
                      value={ruleForm.namePattern}
                      onChange={(e) => setRuleForm({ ...ruleForm, namePattern: e.target.value })}
                      style={{ flex: 1, minWidth: 220 }}
                    />
                    <Select
                      size="small"
                      value={ruleForm.severity}
                      onChange={(v) => setRuleForm({ ...ruleForm, severity: v })}
                      style={{ width: 120 }}
                      options={['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((s) => ({ value: s, label: s }))}
                    />
                    <Input
                      size="small"
                      placeholder="Reason (optional)"
                      value={ruleForm.reason}
                      onChange={(e) => setRuleForm({ ...ruleForm, reason: e.target.value })}
                      style={{ flex: 1, minWidth: 200 }}
                    />
                    <Button
                      size="small"
                      type="primary"
                      icon={<Plus size={14} />}
                      disabled={!ruleForm.namePattern.trim() || addRuleMut.isPending}
                      onClick={() => addRuleMut.mutate(ruleForm)}
                    >
                      Add Rule
                    </Button>
                  </Flex>
                )}

                {(rulesQ.data || []).length === 0 ? (
                  <EmptyState
                    icon={ShieldAlert}
                    title="No prohibited software rules"
                    description="Add patterns like AnyDesk or uTorrent to trigger instant IT/Admin alerts when detected."
                  />
                ) : (
                  <Flex vertical gap={8}>
                    {(rulesQ.data || []).map((rule) => (
                      <Flex
                        key={rule.id}
                        justify="space-between"
                        align="center"
                        wrap="wrap"
                        gap={10}
                        style={{ padding: 12, borderRadius: 10, border: '1px solid #E2E8F0', background: '#FAFAFA' }}
                      >
                        <div>
                          <Flex align="center" gap={8}>
                            <Typography.Text strong>{rule.namePattern}</Typography.Text>
                            <Tag color={SEVERITY_COLOR[rule.severity] || 'default'}>{rule.severity}</Tag>
                            <Tag color={rule.affectedCount > 0 ? 'red' : 'green'}>
                              {rule.affectedCount} affected device(s)
                            </Tag>
                          </Flex>
                          {rule.reason && (
                            <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 2 }}>
                              {rule.reason}
                            </Typography.Text>
                          )}
                        </div>
                        {canManage && (
                          <Button
                            size="small"
                            danger
                            icon={<Trash2 size={13} />}
                            onClick={() => delRuleMut.mutate(rule.id)}
                          />
                        )}
                      </Flex>
                    ))}
                  </Flex>
                )}
              </Flex>
            ),
          },
        ]}
      />
    </Section>
  );
}
