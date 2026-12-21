import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, Col, Flex, Input, Row, Segmented, Table, Tag, Typography } from 'antd';
import { Download, Printer, Search } from 'lucide-react';
import api from '../services/api';
import StatusChip from '../components/ui/StatusChip';
import { PageHeader, Section, StatCard } from '../components/ui';
import { useMoney } from '../hooks/useMoney';

const REPORT_TYPES = [
  { id: 'register', label: 'Asset Register' },
  { id: 'valuation', label: 'Valuation & Depreciation' },
  { id: 'repairs', label: 'Maintenance & TCO' },
  { id: 'warranty', label: 'Warranty Coverage' },
  { id: 'disposal', label: 'Disposal Register' },
];

const COLUMNS_BY_TYPE = {
  register: [
    { key: 'assetCode', label: 'Code' },
    { key: 'name', label: 'Equipment' },
    { key: 'category', label: 'Category' },
    { key: 'location', label: 'Location' },
    { key: 'holder', label: 'Custodian' },
    { key: 'status', label: 'Status' },
    { key: 'purchasePrice', label: 'Purchase Cost', money: true },
  ],
  valuation: [
    { key: 'assetCode', label: 'Code' },
    { key: 'name', label: 'Equipment' },
    { key: 'method', label: 'Method' },
    { key: 'purchaseDate', label: 'Purchased' },
    { key: 'purchasePrice', label: 'Purchase Cost', money: true },
    { key: 'depreciation', label: 'Depreciation', money: true },
    { key: 'bookValue', label: 'Book Value', money: true },
  ],
  repairs: [
    { key: 'assetCode', label: 'Code' },
    { key: 'name', label: 'Equipment' },
    { key: 'ticketCount', label: 'Tickets' },
    { key: 'purchasePrice', label: 'Purchase Cost', money: true },
    { key: 'repairSpend', label: 'Repair Spend', money: true },
    { key: 'tco', label: 'Total TCO', money: true },
    { key: 'flag', label: 'Health Flag' },
  ],
  warranty: [
    { key: 'assetCode', label: 'Code' },
    { key: 'name', label: 'Equipment' },
    { key: 'vendor', label: 'Vendor' },
    { key: 'warrantyEnd', label: 'Expiry Date' },
    { key: 'daysLeft', label: 'Remaining' },
    { key: 'coverageStatus', label: 'Status' },
  ],
  disposal: [
    { key: 'assetCode', label: 'Code' },
    { key: 'name', label: 'Equipment' },
    { key: 'method', label: 'Method' },
    { key: 'disposedAt', label: 'Date' },
    { key: 'purchasePrice', label: 'Original Cost', money: true },
    { key: 'salvageValue', label: 'Salvage', money: true },
    { key: 'notes', label: 'Notes' },
  ],
};

function renderCellValue(col, row, format) {
  const val = row[col.key];
  if (col.money) return format(val);
  if (col.key === 'status') return <StatusChip status={val} />;
  if (col.key === 'coverageStatus') {
    const color = val === 'Expired' ? 'error' : val === 'Expiring Soon' ? 'warning' : 'success';
    return <Tag color={color} bordered>{val}</Tag>;
  }
  if (col.key === 'flag') {
    return <Tag color={val === 'Replace Recommended' ? 'error' : 'success'} bordered>{val}</Tag>;
  }
  if (col.key === 'daysLeft') {
    const d = Number(val);
    return d < 0 ? `Expired (${Math.abs(d)}d ago)` : `${d} days`;
  }
  return String(val ?? '-');
}

export default function ReportsPage() {
  const { format } = useMoney();
  const [type, setType] = useState('register');
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['report', type],
    queryFn: async () => (await api.get(`/reports/${type}`)).data,
  });

  const cols = COLUMNS_BY_TYPE[type] || [];
  const rawRows = data?.rows || [];
  const filteredRows = search.trim()
    ? rawRows.filter((row) =>
        Object.values(row).some((v) => String(v ?? '').toLowerCase().includes(search.toLowerCase().trim()))
      )
    : rawRows;

  const exportCsv = () => {
    if (filteredRows.length === 0) return;
    const headers = cols.map((c) => c.label);
    const lines = filteredRows.map((row) =>
      cols.map((c) => `"${String(row[c.key] ?? '').replace(/"/g, '""')}"`).join(',')
    );
    const blob = new Blob([[headers.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `eam_${type}_report_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
  };

  const columns = cols.map((c) => ({
    title: c.label,
    dataIndex: c.key,
    key: c.key,
    render: (_, row) => renderCellValue(c, row, format),
    onCell: () => {
      if (c.key === 'assetCode') {
        return { style: { fontFamily: 'JetBrains Mono, monospace', fontWeight: 700, whiteSpace: 'nowrap' } };
      }
      if (c.money || c.key === 'warrantyEnd' || c.key === 'disposedAt') {
        return { style: { whiteSpace: 'nowrap' } };
      }
      return {};
    },
  }));

  return (
    <Flex vertical gap={20}>
      <PageHeader
        eyebrow="Analytics"
        title="Reports & Financial Valuation"
        subtitle="Audit-ready register, depreciation, repair spend, warranty, and disposal reports."
        actions={
          <Flex gap={12} className="no-print">
            <Button icon={<Printer size={15} />} onClick={() => window.print()}>
              Print
            </Button>
            <Button type="primary" icon={<Download size={15} />} disabled={filteredRows.length === 0} onClick={exportCsv}>
              Export CSV
            </Button>
          </Flex>
        }
      />

      <Flex gap={8} wrap="wrap" className="no-print" style={{ maxWidth: '100%', overflowX: 'auto', paddingBottom: 4 }}>
        <Segmented
          options={REPORT_TYPES.map((r) => ({ label: r.label, value: r.id }))}
          value={type}
          onChange={(value) => {
            setType(value);
            setSearch('');
          }}
        />
      </Flex>

      <Row gutter={[16, 16]}>
        {(data?.summary || []).map((card) => (
          <Col xs={24} sm={12} md={6} key={card.label}>
            <StatCard label={card.label} value={card.isCurrency ? format(card.value) : String(card.value ?? '-')} />
          </Col>
        ))}
      </Row>

      <Section flush style={{ overflow: 'hidden' }}>
        <Flex justify="space-between" align="center" gap={16} wrap="wrap" style={{ padding: '16px 18px', borderBottom: '1px solid #EEF1F6' }}>
          <Typography.Title level={5} style={{ margin: 0 }}>{data?.title || 'Report'}</Typography.Title>
          <Input
            className="no-print"
            allowClear
            placeholder="Filter report rows..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            prefix={<Search size={15} color="#64748B" />}
            style={{ width: '100%', maxWidth: 300 }}
          />
        </Flex>

        <Table
          rowKey="id"
          size="middle"
          loading={isLoading}
          dataSource={filteredRows}
          columns={columns}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: isLoading ? 'Generating report...' : 'No records match this report.' }}
          pagination={{ pageSize: 20, showSizeChanger: true, style: { padding: '0 16px 12px' } }}
        />
      </Section>
    </Flex>
  );
}
