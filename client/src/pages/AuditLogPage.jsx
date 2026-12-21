import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Flex, Input, Segmented, Table, Tag } from 'antd';
import { Search, ShieldCheck } from 'lucide-react';
import api from '../services/api';
import { PageHeader, Section } from '../components/ui';

const ENTITY_FILTERS = [
  { id: '', label: 'All Events' },
  { id: 'ASSET', label: 'Assets & Custody' },
  { id: 'USER', label: 'People & Exit' },
  { id: 'LOCATION', label: 'Floor Audits' },
];

export default function AuditLogPage() {
  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verification, setVerification] = useState(null);
  const [verifyError, setVerifyError] = useState('');

  const { data: logs = [], isLoading } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: async () => (await api.get('/audit-logs')).data.logs,
  });

  const verifyIntegrity = async () => {
    setVerifying(true);
    setVerification(null);
    setVerifyError('');
    try {
      const { data } = await api.get('/audit-logs/verify');
      setVerification(data);
    } catch (error) {
      setVerifyError(error?.response?.data?.message || 'Unable to verify audit trail integrity.');
    } finally {
      setVerifying(false);
    }
  };

  const filtered = logs.filter((log) => {
    if (entityFilter && log.entityType !== entityFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      log.summary?.toLowerCase().includes(q) ||
      log.action?.toLowerCase().includes(q) ||
      log.actor?.name?.toLowerCase().includes(q)
    );
  });

  const columns = [
    {
      title: 'Timestamp',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (v) => (
        <span style={{ whiteSpace: 'nowrap', fontFamily: 'JetBrains Mono, monospace', fontSize: 12 }}>
          {new Date(v).toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      title: 'Action',
      dataIndex: 'action',
      key: 'action',
      render: (v) => <Tag bordered>{v}</Tag>,
    },
    {
      title: 'Actor',
      key: 'actor',
      render: (_, log) => <span style={{ whiteSpace: 'nowrap' }}>{log.actor?.name || 'System'}</span>,
    },
    { title: 'Summary', dataIndex: 'summary', key: 'summary' },
  ];

  return (
    <Flex vertical gap={20}>
      <PageHeader
        eyebrow="Compliance"
        title="Audit Trail"
        subtitle="Tamper-evident chronological record of custody, repairs, audits, and logins."
        actions={
          <Button icon={<ShieldCheck size={16} />} onClick={verifyIntegrity} disabled={verifying} loading={verifying}>
            {verifying ? 'Verifying...' : 'Verify Integrity'}
          </Button>
        }
      />

      {verification && (
        <Alert
          type={verification.valid ? 'success' : 'error'}
          showIcon
          message={
            verification.valid
              ? `Hash chain verified across ${verification.checked} chained event(s).`
              : `Integrity check failed: ${verification.problems.length} problem(s) across ${verification.checked} event(s).`
          }
        />
      )}
      {verifyError && <Alert type="error" showIcon message={verifyError} />}

      <Section flush style={{ overflow: 'hidden' }}>
        <Flex justify="space-between" align="center" gap={16} wrap="wrap" style={{ padding: '16px 18px', borderBottom: '1px solid #EEF1F6' }}>
          <Input
            allowClear
            placeholder="Filter by action, user, or summary..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            prefix={<Search size={15} color="#64748B" />}
            style={{ width: '100%', maxWidth: 340 }}
          />
          <div style={{ maxWidth: '100%', minWidth: 0, overflowX: 'auto' }}>
            <Segmented
              options={ENTITY_FILTERS.map((f) => ({ label: f.label, value: f.id }))}
              value={entityFilter}
              onChange={setEntityFilter}
            />
          </div>
        </Flex>

        <Table
          rowKey="id"
          size="middle"
          loading={isLoading}
          dataSource={filtered}
          columns={columns}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: 'No matching audit events found.' }}
          pagination={{ pageSize: 20, showSizeChanger: true, style: { padding: '0 16px 12px' } }}
        />
      </Section>
    </Flex>
  );
}
