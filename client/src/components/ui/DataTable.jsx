import { Table } from 'antd';

export default function DataTable({
  columns,
  rows,
  empty = 'No data',
  loading = false,
  getRowKey,
  onRowClick,
  minWidth = 520,
  maxHeight,
  rowClassName,
  size = 'middle',
}) {
  const items = rows || [];
  const antdColumns = columns.map((c) => ({
    key: c.key,
    dataIndex: c.key,
    title: c.label,
    align: c.align,
    width: c.width,
    render: c.render ? (_value, record) => c.render(record) : (value) => (value ?? '-'),
  }));

  return (
    <Table
      size={size}
      rowKey={(record, index) => (getRowKey ? getRowKey(record, index) : record?.id ?? record?.key ?? index)}
      columns={antdColumns}
      dataSource={items}
      loading={loading}
      pagination={false}
      locale={{ emptyText: empty }}
      scroll={{ x: minWidth, ...(maxHeight ? { y: maxHeight } : {}) }}
      rowClassName={rowClassName}
      onRow={(record) => ({
        onClick: onRowClick ? () => onRowClick(record) : undefined,
        style: { cursor: onRowClick ? 'pointer' : undefined },
      })}
    />
  );
}
