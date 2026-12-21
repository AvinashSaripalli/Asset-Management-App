import { useState } from 'react';
import { Alert, Button, Col, Flex, Row, Tag, Typography } from 'antd';
import { Monitor, Package, Shield, Wifi, Inbox } from 'lucide-react';
import { ConfirmDialog, DataTable, EmptyState, KV, PageHeader, Section, StatCard, StatusChip } from '../components/ui';
import { ago, fmtDateTime, gb, yn } from '../utils/format';

const SAMPLE = [
  { code: 'KA-0001', name: 'AVINASH-PC', status: 'ACTIVE', sizeGb: 476.94, seen: new Date(Date.now() - 3 * 60 * 1000).toISOString() },
  { code: 'KA-0002', name: 'FIN-LAPTOP-02', status: 'ASSIGNED', sizeGb: 512, seen: new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString() },
  { code: 'KA-0003', name: 'HR-DESKTOP-01', status: 'UNDER_REPAIR', sizeGb: 256, seen: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString() },
];

export default function UiKitPage() {
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <Flex vertical gap={20}>
      <PageHeader
        eyebrow="Design system"
        title="UI Kit"
        subtitle="Shared Ant Design primitives used across the application."
        actions={<Button onClick={() => setConfirmOpen(true)}>Open confirm dialog</Button>}
      />

      <Row gutter={[12, 12]}>
        <Col xs={24} sm={12} lg={6}>
          <StatCard icon={Monitor} label="Devices" value="12" sub="Enrolled endpoints" />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard icon={Wifi} label="Active" value="10" sub="Reporting" color="#059669" />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard icon={Package} label="Assets" value="243" sub="In register" color="#0891B2" />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard icon={Shield} label="Compliance" value="86%" sub="Encryption + AV + TPM" color="#D97706" />
        </Col>
      </Row>

      <Section title="Status chips">
        <Flex gap={8} wrap="wrap">
          {['AVAILABLE', 'ASSIGNED', 'RESERVED', 'UNDER_REPAIR', 'RETURNED', 'DISPOSED', 'LOST', 'ACTIVE', 'REVOKED', 'PENDING', 'APPROVED', 'REJECTED', 'IN_PROGRESS'].map((s) => <StatusChip key={s} status={s} />)}
          <StatusChip status="CUSTOM_STATE" />
          <Tag bordered>Outlined</Tag>
        </Flex>
      </Section>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Section title="Key / value pairs">
            <Row gutter={[16, 16]}>
              <Col xs={24} sm={12}><KV label="Hostname" value="AVINASH-PC" /></Col>
              <Col xs={24} sm={12}><KV label="Serial number" value="PF3PGRQF" mono /></Col>
              <Col xs={24} sm={12}><KV label="Last seen" value={fmtDateTime(new Date())} /></Col>
              <Col xs={24} sm={12}><KV label="Uptime" value={ago(new Date(Date.now() - 3600 * 1000))} /></Col>
              <Col xs={24} sm={12}><KV label="Memory" value={gb(7.8)} /></Col>
              <Col xs={24} sm={12}><KV label="Domain joined" value={yn(false)} /></Col>
            </Row>
          </Section>
        </Col>

        <Col xs={24} lg={12}>
          <Section title="Typography">
            <Typography.Title level={2} style={{ marginTop: 0 }}>Page metric 2,481</Typography.Title>
            <Typography.Title level={3}>Page title</Typography.Title>
            <Typography.Title level={4}>Section title</Typography.Title>
            <Typography.Title level={5}>Card title</Typography.Title>
            <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>Subtitle</Typography.Text>
            <Typography.Paragraph>Body copy - the quick brown fox jumps over the lazy dog.</Typography.Paragraph>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>Caption / metadata</Typography.Text>
          </Section>
        </Col>
      </Row>

      <Section title="Data table" action={<Tag>{SAMPLE.length} rows</Tag>}>
        <DataTable
          columns={[
            { key: 'code', label: 'Asset code' },
            { key: 'name', label: 'Name' },
            { key: 'status', label: 'Status', render: (r) => <StatusChip status={r.status} /> },
            { key: 'sizeGb', label: 'Disk', render: (r) => gb(r.sizeGb) },
            { key: 'seen', label: 'Last seen', render: (r) => `${fmtDateTime(r.seen)} (${ago(r.seen)})` },
          ]}
          rows={SAMPLE}
        />
      </Section>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Section title="Empty state">
            <EmptyState icon={Inbox} title="No devices enrolled yet" message="Download an installer from the Devices page and run it on a Windows machine." action={<Button type="primary">Download installer</Button>} />
          </Section>
        </Col>
        <Col xs={24} lg={12}>
          <Section title="Alerts">
            <Flex vertical gap={12}>
              <Alert type="info" showIcon message="Informational message." />
              <Alert type="success" showIcon message="Snapshot received and stored." />
              <Alert type="warning" showIcon message="2 collector sections failed on this device." />
              <Alert type="error" showIcon message="Invalid or revoked device key." />
            </Flex>
          </Section>
        </Col>
      </Row>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => setConfirmOpen(false)}
        title="Revoke device?"
        message="The device will stop reporting until it is re-enrolled with a new installer."
        confirmText="Revoke device"
        danger
      />
    </Flex>
  );
}
