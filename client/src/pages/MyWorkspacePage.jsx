import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Flex, Input, Modal, Select, Skeleton, Tag, Typography, message } from 'antd';
import { Laptop, CheckCircle2, Wrench, KeyRound, AlertTriangle, Inbox, ShieldAlert } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { EmptyState, PageHeader, Section, StatCard, StatGrid, StatusChip } from '../components/ui';
import ProcessChevron from '../components/common/ProcessChevron';

function SectionTitle({ icon: Icon, children }) {
  return (
    <Flex align="center" gap={6}>
      <Icon size={18} />
      <Typography.Text strong style={{ fontSize: 15 }}>{children}</Typography.Text>
    </Flex>
  );
}

export default function MyWorkspacePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [errorMsg, setErrorMsg] = useState('');
  const [issueAsset, setIssueAsset] = useState(null);
  const [issueForm, setIssueForm] = useState({ requestType: 'REPAIR', priority: 'MEDIUM', issue: '' });

  const { data, isLoading } = useQuery({
    queryKey: ['self-service', 'my-workspace'],
    queryFn: async () => (await api.get('/self-service/my-workspace')).data,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['self-service', 'my-workspace'] });
    queryClient.invalidateQueries({ queryKey: ['approvals'] });
  };

  const ackMutation = useMutation({
    mutationFn: (assetId) => api.post(`/self-service/assets/${assetId}/acknowledge`),
    onSuccess: () => {
      refresh();
      message.success('Physical receipt acknowledged');
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Unable to acknowledge receipt'),
  });

  const reportMutation = useMutation({
    mutationFn: ({ assetId, payload }) => api.post(`/self-service/assets/${assetId}/report-issue`, payload),
    onSuccess: () => {
      refresh();
      setIssueAsset(null);
      setIssueForm({ requestType: 'REPAIR', priority: 'MEDIUM', issue: '' });
      message.success('Request submitted to IT / Approvals');
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Unable to submit request'),
  });

  const assignedAssets = data?.assignedAssets || [];
  const assignedLicenses = data?.assignedLicenses || [];
  const myRequests = data?.myRequests || [];
  const recoveryClaims = data?.recoveryClaims || [];
  const pendingAcks = assignedAssets.filter((a) => !a.acknowledgedAt).length;
  const hasUnsettledClaims = recoveryClaims.some((c) => c.status === 'PENDING_SETTLEMENT');

  return (
    <Flex vertical gap={20}>
      <PageHeader
        eyebrow="Self-service"
        title="My Workspace"
        subtitle={`Signed in as ${user?.name} (${user?.role}) • Your equipment, custody acknowledgements and requests`}
      />

      {errorMsg && <Alert type="error" showIcon closable message={errorMsg} onClose={() => setErrorMsg('')} />}

      {hasUnsettledClaims && (
        <Alert
          type="warning"
          showIcon
          icon={<AlertTriangle size={18} />}
          message="You have unsettled recovery claim(s). Contact HR or Finance to resolve before offboarding."
        />
      )}

      <StatGrid>
        {isLoading ? (
          [0, 1, 2, 3].map((i) => <Skeleton.Button key={i} active block style={{ height: 88 }} />)
        ) : (
          <>
            <StatCard icon={Laptop} label="Assigned hardware" value={String(assignedAssets.length)} sub={pendingAcks ? `${pendingAcks} awaiting acknowledgement` : 'All receipts acknowledged'} />
            <StatCard icon={KeyRound} label="Software licenses" value={String(assignedLicenses.length)} sub="Seats assigned to you" color="#0891B2" />
            <StatCard icon={Inbox} label="My requests" value={String(myRequests.length)} sub="Submitted workflows" color="#D97706" />
            <StatCard icon={ShieldAlert} label="Recovery claims" value={String(recoveryClaims.length)} sub={hasUnsettledClaims ? 'Settlement pending' : 'No open settlements'} color={hasUnsettledClaims ? '#DC2626' : '#059669'} />
          </>
        )}
      </StatGrid>

      <Section title={<SectionTitle icon={Laptop}>My Assigned Hardware</SectionTitle>} action={<Tag>{assignedAssets.length}</Tag>}>
        {isLoading ? (
          <Skeleton active paragraph={{ rows: 3 }} />
        ) : assignedAssets.length === 0 ? (
          <EmptyState icon={Laptop} title="No hardware assigned" message="Equipment issued to you will appear here for acknowledgement." />
        ) : (
          <Flex vertical gap={10}>
            {assignedAssets.map((a) => (
              <Card key={a.id} size="small">
                <Flex justify="space-between" align="center" gap={12} wrap="wrap">
                  <div>
                    <Flex gap={8} align="center" wrap="wrap">
                      <Typography.Text strong style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>{a.assetCode}</Typography.Text>
                      <Typography.Text strong style={{ fontSize: 15 }}>{a.name}</Typography.Text>
                      <StatusChip status={a.status} />
                      {a.acknowledgedAt ? (
                        <StatusChip status="COMPLETED" label="Receipt acknowledged" />
                      ) : (
                        <StatusChip status="PENDING" label="Pending acknowledgement" />
                      )}
                    </Flex>
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      {a.category?.name || 'Equipment'} · {a.location?.name || 'Location -'} · Condition: {a.condition}
                    </Typography.Text>
                  </div>
                  <Flex gap={8}>
                    {!a.acknowledgedAt && (
                      <Button
                        size="small"
                        type="primary"
                        icon={<CheckCircle2 size={14} />}
                        loading={ackMutation.isPending}
                        disabled={ackMutation.isPending}
                        onClick={() => ackMutation.mutate(a.id)}
                      >
                        Acknowledge Receipt
                      </Button>
                    )}
                    <Button size="small" icon={<Wrench size={14} />} onClick={() => setIssueAsset(a)}>
                      Report Issue / Return
                    </Button>
                  </Flex>
                </Flex>
              </Card>
            ))}
          </Flex>
        )}
      </Section>

      <Section title={<SectionTitle icon={KeyRound}>My Software Licenses</SectionTitle>} action={<Tag>{assignedLicenses.length}</Tag>}>
        {isLoading ? (
          <Skeleton active paragraph={{ rows: 1 }} />
        ) : assignedLicenses.length === 0 ? (
          <EmptyState icon={KeyRound} title="No software seats" message="Licenses assigned to you will appear here." />
        ) : (
          <Flex gap={8} wrap="wrap">
            {assignedLicenses.map((la) => (
              <Tag key={la.id} style={{ marginInlineEnd: 0, borderRadius: 999, border: '1px solid #EEF1F6', background: '#F8FAFC', padding: '4px 12px' }}>
                {`${la.license?.name}${la.license?.publisher ? ` · ${la.license.publisher}` : ''}`}
              </Tag>
            ))}
          </Flex>
        )}
      </Section>

      <Section title={<SectionTitle icon={Inbox}>My Requests</SectionTitle>} action={<Tag>{myRequests.length}</Tag>}>
        {isLoading ? (
          <Skeleton active paragraph={{ rows: 3 }} />
        ) : myRequests.length === 0 ? (
          <EmptyState icon={Inbox} title="No requests yet" message="Requests you submit from an asset will be tracked here." />
        ) : (
          <Flex vertical gap={12}>
            {myRequests.map((req) => (
              <Card key={req.id} size="small">
                <Flex justify="space-between" align="center" gap={8} wrap="wrap" style={{ marginBottom: 8 }}>
                  <Typography.Text strong>{req.summary}</Typography.Text>
                  <StatusChip status={req.status} />
                </Flex>
                <ProcessChevron request={req} />
              </Card>
            ))}
          </Flex>
        )}
      </Section>

      <Modal
        open={Boolean(issueAsset)}
        onCancel={() => setIssueAsset(null)}
        title={`Report Issue / Request Return - ${issueAsset?.assetCode || ''}`}
        okText="Submit Request"
        cancelText="Cancel"
        confirmLoading={reportMutation.isPending}
        okButtonProps={{ disabled: !issueForm.issue.trim() || reportMutation.isPending }}
        onOk={() => reportMutation.mutate({ assetId: issueAsset.id, payload: issueForm })}
      >
        <Flex vertical gap={12} style={{ marginTop: 8 }}>
          <div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>Request Type</Typography.Text>
            <Select
              style={{ width: '100%' }}
              value={issueForm.requestType}
              onChange={(value) => setIssueForm({ ...issueForm, requestType: value })}
              options={[
                { value: 'REPAIR', label: 'Report Damage / Repair Needed' },
                { value: 'RETURN', label: 'Request Asset Return' },
              ]}
            />
          </div>
          {issueForm.requestType === 'REPAIR' && (
            <div>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>Priority</Typography.Text>
              <Select
                style={{ width: '100%' }}
                value={issueForm.priority}
                onChange={(value) => setIssueForm({ ...issueForm, priority: value })}
                options={['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((p) => ({ value: p, label: p }))}
              />
            </div>
          )}
          <div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>Details</Typography.Text>
            <Input.TextArea
              placeholder="Describe the issue or reason for return..."
              value={issueForm.issue}
              onChange={(e) => setIssueForm({ ...issueForm, issue: e.target.value })}
              autoSize={{ minRows: 3, maxRows: 6 }}
            />
          </div>
        </Flex>
      </Modal>
    </Flex>
  );
}
