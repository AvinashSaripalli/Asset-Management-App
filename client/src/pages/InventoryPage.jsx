import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Flex, Grid, Input, Modal, Select, Tabs, Tag, Typography } from 'antd';
import { ArrowLeftRight, Boxes, Plus, RotateCcw } from 'lucide-react';
import api from '../services/api';
import { DataTable, PageHeader, Section, StatCard, StatGrid, StatusChip, TablePager } from '../components/ui';
import { fmtDate } from '../utils/format';
import { useAuth } from '../context/AuthContext';
import { PERMISSIONS, can } from '../permissions';
import useClientPagination from '../hooks/useClientPagination';

function PagedList({ title, columns, rows, loading, empty, getRowKey, renderCard, action }) {
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  const { paged, count, page, pageSize, setPage, setPageSize } = useClientPagination(rows, 10);
  return (
    <Section title={`${title} (${rows.length})`} action={action}>
      {isMobile ? (
        <Flex vertical gap={10}>
          {paged.map((r) => <div key={getRowKey(r)}>{renderCard(r)}</div>)}
          {rows.length === 0 && <Typography.Text type="secondary">{empty}</Typography.Text>}
          {count > 0 && <TablePager count={count} page={page} pageSize={pageSize} setPage={setPage} setPageSize={setPageSize} />}
        </Flex>
      ) : (
        <>
          <DataTable columns={columns} rows={paged} loading={loading} getRowKey={getRowKey} empty={empty} />
          {count > 0 && <TablePager count={count} page={page} pageSize={pageSize} setPage={setPage} setPageSize={setPageSize} />}
        </>
      )}
    </Section>
  );
}

export default function InventoryPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const canManage = can(user, PERMISSIONS.INVENTORY_MANAGE);
  const canMove = can(user, PERMISSIONS.ASSET_TRANSFER);
  const canAssign = can(user, PERMISSIONS.ASSET_ISSUE);
  const [tab, setTab] = useState(0);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [roomOpen, setRoomOpen] = useState(false);
  const [itemOpen, setItemOpen] = useState(false);
  const [movementOpen, setMovementOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [loanOpen, setLoanOpen] = useState(false);
  const [room, setRoom] = useState({ name: '', code: '', locationId: '' });
  const [item, setItem] = useState({ stockroomId: '', name: '', sku: '', quantityOnHand: 0, reorderPoint: 0 });
  const [movement, setMovement] = useState({ stockItemId: '', movementType: 'IN', quantity: 1, notes: '' });
  const [transfer, setTransfer] = useState({ assetId: '', toLocationId: '', notes: '' });
  const [loan, setLoan] = useState({ assetId: '', borrowerId: '', dueDate: '', notes: '' });

  const stockroomsQ = useQuery({ queryKey: ['stockrooms'], queryFn: () => api.get('/inventory/stockrooms').then((r) => r.data.stockrooms || []) });
  const itemsQ = useQuery({ queryKey: ['stock-items'], queryFn: () => api.get('/inventory/stock-items').then((r) => r.data.items || []) });
  const transfersQ = useQuery({ queryKey: ['transfers'], queryFn: () => api.get('/inventory/transfers').then((r) => r.data.transfers || []) });
  const loansQ = useQuery({ queryKey: ['loans'], queryFn: () => api.get('/inventory/loans').then((r) => r.data.loans || []) });
  const locationsQ = useQuery({ queryKey: ['locations'], queryFn: () => api.get('/locations').then((r) => r.data.data || r.data.locations || []) });
  const assetsQ = useQuery({ queryKey: ['assets-inventory'], queryFn: () => api.get('/assets?limit=200').then((r) => r.data.items || r.data.assets || []) });
  const usersQ = useQuery({ queryKey: ['users-loans'], queryFn: () => api.get('/users?status=ACTIVE').then((r) => r.data.users || r.data || []) });

  const stockrooms = stockroomsQ.data || [];
  const items = itemsQ.data || [];
  const transfers = transfersQ.data || [];
  const loans = loansQ.data || [];
  const locations = Array.isArray(locationsQ.data) ? locationsQ.data : [];
  const assets = assetsQ.data || [];
  const users = Array.isArray(usersQ.data) ? usersQ.data : [];

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['stockrooms'] });
    qc.invalidateQueries({ queryKey: ['stock-items'] });
    qc.invalidateQueries({ queryKey: ['transfers'] });
    qc.invalidateQueries({ queryKey: ['loans'] });
    qc.invalidateQueries({ queryKey: ['assets'] });
  };
  const onErr = (err) => setMessage({ type: 'error', text: err.response?.data?.message || err.message });

  const createRoom = useMutation({ mutationFn: () => api.post('/inventory/stockrooms', { ...room, locationId: room.locationId || null }), onSuccess: () => { setRoom({ name: '', code: '', locationId: '' }); setRoomOpen(false); setMessage({ type: 'success', text: 'Stockroom created.' }); invalidate(); }, onError: onErr });
  const createItem = useMutation({ mutationFn: () => api.post('/inventory/stock-items', { ...item, quantityOnHand: Number(item.quantityOnHand), reorderPoint: Number(item.reorderPoint) }), onSuccess: () => { setItem({ stockroomId: '', name: '', sku: '', quantityOnHand: 0, reorderPoint: 0 }); setItemOpen(false); setMessage({ type: 'success', text: 'Stock item created.' }); invalidate(); }, onError: onErr });
  const moveStock = useMutation({ mutationFn: () => api.post('/inventory/stock-movements', { ...movement, quantity: Number(movement.quantity) }), onSuccess: () => { setMovement({ stockItemId: '', movementType: 'IN', quantity: 1, notes: '' }); setMovementOpen(false); setMessage({ type: 'success', text: 'Stock movement recorded.' }); invalidate(); }, onError: onErr });
  const createTransfer = useMutation({ mutationFn: () => api.post('/inventory/transfers', transfer), onSuccess: () => { setTransfer({ assetId: '', toLocationId: '', notes: '' }); setTransferOpen(false); setMessage({ type: 'success', text: 'Transfer created (in transit).' }); invalidate(); }, onError: onErr });
  const receiveTransfer = useMutation({ mutationFn: (id) => api.post(`/inventory/transfers/${id}/receive`), onSuccess: () => { setMessage({ type: 'success', text: 'Transfer received and asset location updated.' }); invalidate(); }, onError: onErr });
  const createLoan = useMutation({ mutationFn: () => api.post('/inventory/loans', { ...loan, dueDate: loan.dueDate || null }), onSuccess: () => { setLoan({ assetId: '', borrowerId: '', dueDate: '', notes: '' }); setLoanOpen(false); setMessage({ type: 'success', text: 'Loaner checked out.' }); invalidate(); }, onError: onErr });
  const returnLoan = useMutation({ mutationFn: (id) => api.post(`/inventory/loans/${id}/return`), onSuccess: () => { setMessage({ type: 'success', text: 'Loaner returned.' }); invalidate(); }, onError: onErr });

  const inTransit = transfers.filter((t) => t.status !== 'RECEIVED').length;
  const activeLoans = loans.filter((l) => l.status === 'ACTIVE').length;

  return (
    <Flex vertical gap={20}>
      <PageHeader eyebrow="Warehouse" title="Stockrooms & Transfers" subtitle="Manage stockrooms, consumables, asset transfers and loaners." />

      {message.text && <Alert type={message.type || 'info'} showIcon closable message={message.text} onClose={() => setMessage({ type: '', text: '' })} />}

      <StatGrid min={200}>
        <StatCard icon={Boxes} label="Stockrooms" value={String(stockrooms.length)} sub="Storage locations" />
        <StatCard icon={Boxes} label="Stock items" value={String(items.length)} sub="Tracked SKUs" color="#0891B2" />
        <StatCard icon={ArrowLeftRight} label="In transit" value={String(inTransit)} sub="Transfers pending receipt" color="#D97706" />
        <StatCard icon={RotateCcw} label="Active loans" value={String(activeLoans)} sub="Loaners checked out" color="#4F46E5" />
      </StatGrid>

      <Tabs
        activeKey={String(tab)}
        onChange={(k) => setTab(Number(k))}
        items={[
          { key: '0', label: <Flex align="center" gap={6}><Boxes size={16} /> Stock</Flex> },
          { key: '1', label: <Flex align="center" gap={6}><ArrowLeftRight size={16} /> Transfers</Flex> },
          { key: '2', label: <Flex align="center" gap={6}><RotateCcw size={16} /> Loaners</Flex> },
        ]}
      />

      {tab === 0 && (
        <Flex vertical gap={16}>
          <Section
            title={`Stockrooms (${stockrooms.length})`}
            action={canManage ? <Button size="small" icon={<Plus size={14} />} onClick={() => setRoomOpen(true)}>New Stockroom</Button> : null}
          >
            {stockrooms.length === 0 ? (
              <Typography.Text type="secondary">No stockrooms yet. Create one to start storing items.</Typography.Text>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
                {stockrooms.map((s) => (
                  <div key={s.id} className="af-hover-card" style={{ padding: 16, borderRadius: 12, border: '1px solid #EEF1F6', background: '#FFFFFF' }}>
                    <Typography.Text strong style={{ display: 'block' }}>{s.name}</Typography.Text>
                    <Typography.Text type="secondary" style={{ fontSize: 13 }}>{s.code} • {s.location?.name || 'No location'}</Typography.Text>
                    <Tag style={{ marginTop: 8 }}>{`${s._count?.stockItems || 0} items`}</Tag>
                  </div>
                ))}
              </div>
            )}
          </Section>

          <PagedList
            title="Stock items"
            rows={items}
            loading={itemsQ.isLoading}
            getRowKey={(r) => r.id}
            empty="No stock items yet."
            action={canManage ? (
              <Flex gap={8}>
                <Button size="small" onClick={() => setMovementOpen(true)}>Record Movement</Button>
                <Button size="small" type="primary" icon={<Plus size={14} />} onClick={() => setItemOpen(true)}>Add Item</Button>
              </Flex>
            ) : null}
            columns={[
              { key: 'name', label: 'Item' },
              { key: 'stockroom', label: 'Stockroom', render: (r) => r.stockroom?.name || '-' },
              { key: 'quantityOnHand', label: 'Qty', render: (r) => <Tag color={r.reorderPoint != null && r.quantityOnHand <= r.reorderPoint ? 'warning' : 'default'} bordered>{r.quantityOnHand ?? 0}</Tag> },
              { key: 'reorderPoint', label: 'Reorder' },
              { key: 'sku', label: 'SKU', render: (r) => r.sku || '-' },
            ]}
            renderCard={(r) => (
              <div style={{ padding: 12, borderRadius: 12, border: '1px solid #EEF1F6' }}>
                <Flex justify="space-between" align="center" gap={8}>
                  <div style={{ minWidth: 0 }}>
                    <Typography.Text strong style={{ display: 'block' }} ellipsis>{r.name}</Typography.Text>
                    <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }} ellipsis>{r.stockroom?.name || 'No stockroom'} • {r.sku || 'No SKU'}</Typography.Text>
                  </div>
                  <Tag color={r.reorderPoint != null && r.quantityOnHand <= r.reorderPoint ? 'warning' : 'default'} bordered>{`Qty ${r.quantityOnHand ?? 0}`}</Tag>
                </Flex>
              </div>
            )}
          />
        </Flex>
      )}

      {tab === 1 && (
        <Flex vertical gap={16}>
          <PagedList
            title="Transfers"
            rows={transfers}
            loading={transfersQ.isLoading}
            getRowKey={(r) => r.id}
            empty="No transfers yet."
            action={canMove ? <Button size="small" type="primary" icon={<Plus size={14} />} onClick={() => setTransferOpen(true)}>New Transfer</Button> : null}
            columns={[
              { key: 'asset', label: 'Asset', render: (r) => `${r.asset?.assetCode || ''} ${r.asset?.name || ''}`.trim() || '-' },
              { key: 'fromLocation', label: 'From', render: (r) => r.fromLocation?.name || '-' },
              { key: 'toLocation', label: 'To', render: (r) => r.toLocation?.name || '-' },
              { key: 'status', label: 'Status', render: (r) => <StatusChip status={r.status} /> },
              { key: 'actions', label: 'Action', render: (r) => (r.status !== 'RECEIVED' && canMove ? <Button size="small" onClick={() => receiveTransfer.mutate(r.id)}>Receive</Button> : null) },
            ]}
            renderCard={(r) => (
              <div style={{ padding: 12, borderRadius: 12, border: '1px solid #EEF1F6' }}>
                <Flex justify="space-between" align="center" gap={8}>
                  <div style={{ minWidth: 0 }}>
                    <Typography.Text strong style={{ display: 'block' }} ellipsis>{`${r.asset?.assetCode || ''} ${r.asset?.name || ''}`.trim() || 'Asset'}</Typography.Text>
                    <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }} ellipsis>{r.fromLocation?.name || '-'} → {r.toLocation?.name || '-'}</Typography.Text>
                  </div>
                  <StatusChip status={r.status} />
                </Flex>
                {r.status !== 'RECEIVED' && canMove && <Button size="small" style={{ marginTop: 8 }} onClick={() => receiveTransfer.mutate(r.id)}>Receive</Button>}
              </div>
            )}
          />
        </Flex>
      )}

      {tab === 2 && (
        <Flex vertical gap={16}>
          <PagedList
            title="Loans"
            rows={loans}
            loading={loansQ.isLoading}
            getRowKey={(r) => r.id}
            empty="No loans yet."
            action={canAssign ? <Button size="small" type="primary" icon={<Plus size={14} />} onClick={() => setLoanOpen(true)}>Checkout Loaner</Button> : null}
            columns={[
              { key: 'asset', label: 'Asset', render: (r) => `${r.asset?.assetCode || ''} ${r.asset?.name || ''}`.trim() || '-' },
              { key: 'borrower', label: 'Borrower', render: (r) => r.borrower?.name || '-' },
              { key: 'dueDate', label: 'Due', render: (r) => fmtDate(r.dueDate) },
              { key: 'status', label: 'Status', render: (r) => <StatusChip status={r.status} /> },
              { key: 'actions', label: 'Action', render: (r) => (r.status === 'ACTIVE' && canAssign ? <Button size="small" onClick={() => returnLoan.mutate(r.id)}>Return</Button> : null) },
            ]}
            renderCard={(r) => (
              <div style={{ padding: 12, borderRadius: 12, border: '1px solid #EEF1F6' }}>
                <Flex justify="space-between" align="center" gap={8}>
                  <div style={{ minWidth: 0 }}>
                    <Typography.Text strong style={{ display: 'block' }} ellipsis>{`${r.asset?.assetCode || ''} ${r.asset?.name || ''}`.trim() || 'Asset'}</Typography.Text>
                    <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }} ellipsis>{r.borrower?.name || 'Borrower'} • due {fmtDate(r.dueDate)}</Typography.Text>
                  </div>
                  <StatusChip status={r.status} />
                </Flex>
                {r.status === 'ACTIVE' && canAssign && <Button size="small" style={{ marginTop: 8 }} onClick={() => returnLoan.mutate(r.id)}>Return</Button>}
              </div>
            )}
          />
        </Flex>
      )}

      <Modal open={roomOpen} onCancel={() => setRoomOpen(false)} title="Create Stockroom" okText="Create" confirmLoading={createRoom.isPending} okButtonProps={{ disabled: !room.name || !room.code || createRoom.isPending }} onOk={() => createRoom.mutate()}>
        <Flex vertical gap={12} style={{ marginTop: 8 }}>
          <Input placeholder="Stockroom name" value={room.name} onChange={(e) => setRoom((p) => ({ ...p, name: e.target.value }))} />
          <Input placeholder="Code" value={room.code} onChange={(e) => setRoom((p) => ({ ...p, code: e.target.value }))} />
          <Select value={room.locationId || undefined} onChange={(v) => setRoom((p) => ({ ...p, locationId: v }))} placeholder="Location (optional)" options={locations.map((l) => ({ value: l.id, label: l.name }))} />
        </Flex>
      </Modal>

      <Modal open={itemOpen} onCancel={() => setItemOpen(false)} title="Add Stock Item" okText="Add item" confirmLoading={createItem.isPending} okButtonProps={{ disabled: !item.stockroomId || !item.name || createItem.isPending }} onOk={() => createItem.mutate()}>
        <Flex vertical gap={12} style={{ marginTop: 8 }}>
          <Select value={item.stockroomId || undefined} onChange={(v) => setItem((p) => ({ ...p, stockroomId: v }))} placeholder="Stockroom" options={stockrooms.map((s) => ({ value: s.id, label: s.name }))} />
          <Input placeholder="Item name" value={item.name} onChange={(e) => setItem((p) => ({ ...p, name: e.target.value }))} />
          <Flex gap={12}>
            <Input placeholder="SKU" value={item.sku} onChange={(e) => setItem((p) => ({ ...p, sku: e.target.value }))} style={{ flex: 1 }} />
            <Input placeholder="Quantity" type="number" value={item.quantityOnHand} onChange={(e) => setItem((p) => ({ ...p, quantityOnHand: e.target.value }))} style={{ flex: 1 }} />
            <Input placeholder="Reorder point" type="number" value={item.reorderPoint} onChange={(e) => setItem((p) => ({ ...p, reorderPoint: e.target.value }))} style={{ flex: 1 }} />
          </Flex>
        </Flex>
      </Modal>

      <Modal open={movementOpen} onCancel={() => setMovementOpen(false)} title="Record Stock Movement" okText="Record" confirmLoading={moveStock.isPending} okButtonProps={{ disabled: !movement.stockItemId || moveStock.isPending }} onOk={() => moveStock.mutate()}>
        <Flex vertical gap={12} style={{ marginTop: 8 }}>
          <Select
            value={movement.stockItemId || undefined}
            onChange={(v) => setMovement((p) => ({ ...p, stockItemId: v }))}
            placeholder="Item"
            options={items.map((i) => ({ value: i.id, label: `${i.name} (${i.stockroom?.code}) qty ${i.quantityOnHand}` }))}
          />
          <Flex gap={12}>
            <Select value={movement.movementType} onChange={(v) => setMovement((p) => ({ ...p, movementType: v }))} style={{ width: 140 }} options={['IN', 'OUT', 'ADJUST'].map((t) => ({ value: t, label: t }))} />
            <Input placeholder="Quantity" type="number" value={movement.quantity} onChange={(e) => setMovement((p) => ({ ...p, quantity: e.target.value }))} style={{ flex: 1 }} />
          </Flex>
          <Input placeholder="Notes" value={movement.notes} onChange={(e) => setMovement((p) => ({ ...p, notes: e.target.value }))} />
        </Flex>
      </Modal>

      <Modal open={transferOpen} onCancel={() => setTransferOpen(false)} title="Create Transfer" okText="Create transfer" confirmLoading={createTransfer.isPending} okButtonProps={{ disabled: !transfer.assetId || !transfer.toLocationId || createTransfer.isPending }} onOk={() => createTransfer.mutate()}>
        <Flex vertical gap={12} style={{ marginTop: 8 }}>
          <Select
            value={transfer.assetId || undefined}
            onChange={(v) => setTransfer((p) => ({ ...p, assetId: v }))}
            placeholder="Asset"
            showSearch
            optionFilterProp="label"
            options={assets.map((a) => ({ value: a.id, label: `${a.assetCode} - ${a.name}` }))}
          />
          <Select value={transfer.toLocationId || undefined} onChange={(v) => setTransfer((p) => ({ ...p, toLocationId: v }))} placeholder="To location" options={locations.map((l) => ({ value: l.id, label: l.name }))} />
          <Input placeholder="Notes" value={transfer.notes} onChange={(e) => setTransfer((p) => ({ ...p, notes: e.target.value }))} />
        </Flex>
      </Modal>

      <Modal open={loanOpen} onCancel={() => setLoanOpen(false)} title="Checkout Loaner" okText="Checkout" confirmLoading={createLoan.isPending} okButtonProps={{ disabled: !loan.assetId || !loan.borrowerId || createLoan.isPending }} onOk={() => createLoan.mutate()}>
        <Flex vertical gap={12} style={{ marginTop: 8 }}>
          <Select
            value={loan.assetId || undefined}
            onChange={(v) => setLoan((p) => ({ ...p, assetId: v }))}
            placeholder="Asset"
            showSearch
            optionFilterProp="label"
            options={assets.filter((a) => ['AVAILABLE', 'RESERVED'].includes(a.status)).map((a) => ({ value: a.id, label: `${a.assetCode} - ${a.name}` }))}
          />
          <Select
            value={loan.borrowerId || undefined}
            onChange={(v) => setLoan((p) => ({ ...p, borrowerId: v }))}
            placeholder="Borrower"
            showSearch
            optionFilterProp="label"
            options={users.map((u) => ({ value: u.id, label: u.name }))}
          />
          <Flex gap={12}>
            <Input type="date" value={loan.dueDate} onChange={(e) => setLoan((p) => ({ ...p, dueDate: e.target.value }))} style={{ flex: 1 }} />
            <Input placeholder="Notes" value={loan.notes} onChange={(e) => setLoan((p) => ({ ...p, notes: e.target.value }))} style={{ flex: 1 }} />
          </Flex>
        </Flex>
      </Modal>
    </Flex>
  );
}
