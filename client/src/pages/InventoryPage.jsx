import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Card, CardContent, Chip, Grid, MenuItem, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { Boxes, ArrowLeftRight, RotateCcw } from 'lucide-react';
import api from '../services/api';
import { DataGrid } from '@mui/x-data-grid';
import { useAuth } from '../context/AuthContext';
import { PERMISSIONS, can } from '../permissions';

export default function InventoryPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const canManage = can(user, PERMISSIONS.INVENTORY_MANAGE);
  const canMove = can(user, PERMISSIONS.ASSET_TRANSFER);
  const canAssign = can(user, PERMISSIONS.ASSET_ISSUE);
  const [tab, setTab] = useState(0);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [room, setRoom] = useState({ name: '', code: '', locationId: '' });
  const [item, setItem] = useState({ stockroomId: '', name: '', sku: '', quantityOnHand: 0, reorderPoint: 0 });
  const [movement, setMovement] = useState({ stockItemId: '', movementType: 'IN', quantity: 1, notes: '' });
  const [transfer, setTransfer] = useState({ assetId: '', toLocationId: '', notes: '' });
  const [loan, setLoan] = useState({ assetId: '', borrowerId: '', dueDate: '', notes: '' });

  const stockroomsQ = useQuery({ queryKey: ['stockrooms'], queryFn: () => api.get('/inventory/stockrooms').then((r) => r.data.stockrooms || []) });
  const itemsQ = useQuery({ queryKey: ['stock-items'], queryFn: () => api.get('/inventory/stock-items').then((r) => r.data.items || []) });
  const transfersQ = useQuery({ queryKey: ['transfers'], queryFn: () => api.get('/inventory/transfers').then((r) => r.data.transfers || []) });
  const loansQ = useQuery({ queryKey: ['loans'], queryFn: () => api.get('/inventory/loans').then((r) => r.data.loans || []) });
  const locationsQ = useQuery({ queryKey: ['locations'], queryFn: () => api.get('/locations').then((r) => r.data.locations || []) });
  const assetsQ = useQuery({ queryKey: ['assets-inventory'], queryFn: () => api.get('/assets?limit=200').then((r) => r.data.items || r.data.assets || []) });
  const usersQ = useQuery({ queryKey: ['users-loans'], queryFn: () => api.get('/users?status=ACTIVE').then((r) => r.data.users || r.data || []) });

  const stockrooms = stockroomsQ.data || [];
  const items = itemsQ.data || [];
  const transfers = transfersQ.data || [];
  const loans = loansQ.data || [];
  const locations = locationsQ.data || [];
  const assets = assetsQ.data || [];
  const users = Array.isArray(usersQ.data) ? usersQ.data : [];

  const invalidate = () => { qc.invalidateQueries({ queryKey: ['stockrooms'] }); qc.invalidateQueries({ queryKey: ['stock-items'] }); qc.invalidateQueries({ queryKey: ['transfers'] }); qc.invalidateQueries({ queryKey: ['loans'] }); qc.invalidateQueries({ queryKey: ['assets'] }); };
  const onErr = (err) => setMessage({ type: 'error', text: err.response?.data?.message || err.message });

  const createRoom = useMutation({ mutationFn: () => api.post('/inventory/stockrooms', { ...room, locationId: room.locationId || null }), onSuccess: () => { setRoom({ name: '', code: '', locationId: '' }); setMessage({ type: 'success', text: 'Stockroom created.' }); invalidate(); }, onError: onErr });
  const createItem = useMutation({ mutationFn: () => api.post('/inventory/stock-items', { ...item, quantityOnHand: Number(item.quantityOnHand), reorderPoint: Number(item.reorderPoint) }), onSuccess: () => { setItem({ stockroomId: '', name: '', sku: '', quantityOnHand: 0, reorderPoint: 0 }); setMessage({ type: 'success', text: 'Stock item created.' }); invalidate(); }, onError: onErr });
  const moveStock = useMutation({ mutationFn: () => api.post('/inventory/stock-movements', { ...movement, quantity: Number(movement.quantity) }), onSuccess: () => { setMovement({ stockItemId: '', movementType: 'IN', quantity: 1, notes: '' }); setMessage({ type: 'success', text: 'Stock movement recorded.' }); invalidate(); }, onError: onErr });
  const createTransfer = useMutation({ mutationFn: () => api.post('/inventory/transfers', transfer), onSuccess: () => { setTransfer({ assetId: '', toLocationId: '', notes: '' }); setMessage({ type: 'success', text: 'Transfer created (in transit).' }); invalidate(); }, onError: onErr });
  const receiveTransfer = useMutation({ mutationFn: (id) => api.post(`/inventory/transfers/${id}/receive`), onSuccess: () => { setMessage({ type: 'success', text: 'Transfer received and asset location updated.' }); invalidate(); }, onError: onErr });
  const createLoan = useMutation({ mutationFn: () => api.post('/inventory/loans', { ...loan, dueDate: loan.dueDate || null }), onSuccess: () => { setLoan({ assetId: '', borrowerId: '', dueDate: '', notes: '' }); setMessage({ type: 'success', text: 'Loaner checked out.' }); invalidate(); }, onError: onErr });
  const returnLoan = useMutation({ mutationFn: (id) => api.post(`/inventory/loans/${id}/return`), onSuccess: () => { setMessage({ type: 'success', text: 'Loaner returned.' }); invalidate(); }, onError: onErr });

  return (
    <Box>
      <Typography variant="h4" fontWeight={700} gutterBottom>Stockrooms & Transfers</Typography>
      <Typography variant="body2" color="text.secondary" mb={2}>Manage stockrooms, consumables, asset transfers, and loaners.</Typography>
      {message.text && <Alert severity={message.type || 'info'} sx={{ mb: 2 }} onClose={() => setMessage({ type: '', text: '' })}>{message.text}</Alert>}
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab icon={<Boxes size={18} />} iconPosition="start" label="Stock" />
        <Tab icon={<ArrowLeftRight size={18} />} iconPosition="start" label="Transfers" />
        <Tab icon={<RotateCcw size={18} />} iconPosition="start" label="Loaners" />
      </Tabs>

      {tab === 0 && (
        <Stack spacing={2}>
          {canManage && (
            <Card><CardContent>
              <Typography fontWeight={600} gutterBottom>Create Stockroom</Typography>
              <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
                <TextField label="Name" value={room.name} onChange={(e) => setRoom((p) => ({ ...p, name: e.target.value }))} size="small" />
                <TextField label="Code" value={room.code} onChange={(e) => setRoom((p) => ({ ...p, code: e.target.value }))} size="small" />
                <TextField select label="Location" value={room.locationId} onChange={(e) => setRoom((p) => ({ ...p, locationId: e.target.value }))} size="small" sx={{ minWidth: 180 }}>
                  <MenuItem value="">None</MenuItem>
                  {locations.map((l) => <MenuItem key={l.id} value={l.id}>{l.name}</MenuItem>)}
                </TextField>
                <Button variant="contained" onClick={() => createRoom.mutate()} disabled={!room.name || !room.code}>Create</Button>
              </Stack>
            </CardContent></Card>
          )}
          <Grid container spacing={2}>
            {stockrooms.map((s) => (
              <Grid key={s.id} size={{ xs: 12, md: 4 }}>
                <Card><CardContent>
                  <Typography fontWeight={700}>{s.name}</Typography>
                  <Typography variant="body2" color="text.secondary">{s.code} · {s.location?.name || 'No location'}</Typography>
                  <Chip size="small" label={`${s._count?.stockItems || 0} items`} sx={{ mt: 1 }} />
                </CardContent></Card>
              </Grid>
            ))}
          </Grid>
          {canManage && (
            <Card><CardContent>
              <Typography fontWeight={600} gutterBottom>Add Stock Item / Record Movement</Typography>
              <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} mb={2}>
                <TextField select label="Stockroom" value={item.stockroomId} onChange={(e) => setItem((p) => ({ ...p, stockroomId: e.target.value }))} size="small" sx={{ minWidth: 180 }}>
                  {stockrooms.map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
                </TextField>
                <TextField label="Item name" value={item.name} onChange={(e) => setItem((p) => ({ ...p, name: e.target.value }))} size="small" />
                <TextField label="SKU" value={item.sku} onChange={(e) => setItem((p) => ({ ...p, sku: e.target.value }))} size="small" />
                <TextField label="Qty" type="number" value={item.quantityOnHand} onChange={(e) => setItem((p) => ({ ...p, quantityOnHand: e.target.value }))} size="small" sx={{ width: 100 }} />
                <TextField label="Reorder" type="number" value={item.reorderPoint} onChange={(e) => setItem((p) => ({ ...p, reorderPoint: e.target.value }))} size="small" sx={{ width: 100 }} />
                <Button variant="contained" onClick={() => createItem.mutate()} disabled={!item.stockroomId || !item.name}>Add Item</Button>
              </Stack>
              <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
                <TextField select label="Item" value={movement.stockItemId} onChange={(e) => setMovement((p) => ({ ...p, stockItemId: e.target.value }))} size="small" sx={{ minWidth: 220 }}>
                  {items.map((i) => <MenuItem key={i.id} value={i.id}>{i.name} ({i.stockroom?.code}) qty {i.quantityOnHand}</MenuItem>)}
                </TextField>
                <TextField select label="Type" value={movement.movementType} onChange={(e) => setMovement((p) => ({ ...p, movementType: e.target.value }))} size="small" sx={{ width: 130 }}>
                  {['IN', 'OUT', 'ADJUST'].map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                </TextField>
                <TextField label="Quantity" type="number" value={movement.quantity} onChange={(e) => setMovement((p) => ({ ...p, quantity: e.target.value }))} size="small" sx={{ width: 110 }} />
                <TextField label="Notes" value={movement.notes} onChange={(e) => setMovement((p) => ({ ...p, notes: e.target.value }))} size="small" sx={{ minWidth: 220 }} />
                <Button variant="outlined" onClick={() => moveStock.mutate()} disabled={!movement.stockItemId}>Record</Button>
              </Stack>
            </CardContent></Card>
          )}          <DataGrid rows={items} loading={itemsQ.isLoading} getRowId={(r) => r.id} pageSizeOptions={[10]} initialState={{ pagination: { paginationModel: { pageSize: 10 } } }} sx={{ height: 420, bgcolor: 'white' }}
            columns={[
              { field: 'name', headerName: 'Item', flex: 1 },
              { field: 'stockroom', headerName: 'Stockroom', width: 160, valueGetter: (_v, row) => row.stockroom?.name || '—' },
              { field: 'quantityOnHand', headerName: 'Qty', width: 90 },
              { field: 'reorderPoint', headerName: 'Reorder', width: 100 },
              { field: 'sku', headerName: 'SKU', width: 140, valueGetter: (_v, row) => row.sku || '—' },
            ]} />
        </Stack>
      )}

      {tab === 1 && (
        <Stack spacing={2}>
          {canMove && (
            <Card><CardContent>
              <Typography fontWeight={600} gutterBottom>Create Transfer (In Transit)</Typography>
              <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
                <TextField select label="Asset" value={transfer.assetId} onChange={(e) => setTransfer((p) => ({ ...p, assetId: e.target.value }))} size="small" sx={{ minWidth: 260 }}>
                  {assets.map((a) => <MenuItem key={a.id} value={a.id}>{a.assetCode} â€” {a.name}</MenuItem>)}
                </TextField>
                <TextField select label="To location" value={transfer.toLocationId} onChange={(e) => setTransfer((p) => ({ ...p, toLocationId: e.target.value }))} size="small" sx={{ minWidth: 200 }}>
                  {locations.map((l) => <MenuItem key={l.id} value={l.id}>{l.name}</MenuItem>)}
                </TextField>
                <TextField label="Notes" value={transfer.notes} onChange={(e) => setTransfer((p) => ({ ...p, notes: e.target.value }))} size="small" sx={{ minWidth: 220 }} />
                <Button variant="contained" onClick={() => createTransfer.mutate()} disabled={!transfer.assetId || !transfer.toLocationId}>Create Transfer</Button>
              </Stack>
            </CardContent></Card>
          )}          <DataGrid rows={transfers} loading={transfersQ.isLoading} getRowId={(r) => r.id} pageSizeOptions={[10]} initialState={{ pagination: { paginationModel: { pageSize: 10 } } }} sx={{ height: 480, bgcolor: 'white' }}
            columns={[
              { field: 'asset', headerName: 'Asset', flex: 1, valueGetter: (_v, row) => `${row.asset?.assetCode || ''} ${row.asset?.name || ''}` },
              { field: 'fromLocation', headerName: 'From', width: 150, valueGetter: (_v, row) => row.fromLocation?.name || '—' },
              { field: 'toLocation', headerName: 'To', width: 150, valueGetter: (_v, row) => row.toLocation?.name || '—' },
              { field: 'status', headerName: 'Status', width: 130, renderCell: (p) => <Chip size="small" label={p.value} color={p.value === 'RECEIVED' ? 'success' : p.value === 'IN_TRANSIT' ? 'warning' : 'default'} /> },
              { field: 'actions', headerName: 'Action', width: 120, sortable: false, renderCell: (p) => p.row.status !== 'RECEIVED' && canMove ? <Button size="small" onClick={() => receiveTransfer.mutate(p.row.id)}>Receive</Button> : null },
            ]} />
        </Stack>
      )}

      {tab === 2 && (
        <Stack spacing={2}>
          {canAssign && (
            <Card><CardContent>
              <Typography fontWeight={600} gutterBottom>Checkout Loaner</Typography>
              <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
                <TextField select label="Asset" value={loan.assetId} onChange={(e) => setLoan((p) => ({ ...p, assetId: e.target.value }))} size="small" sx={{ minWidth: 260 }}>
                  {assets.filter((a) => ['AVAILABLE', 'RESERVED'].includes(a.status)).map((a) => <MenuItem key={a.id} value={a.id}>{a.assetCode} â€” {a.name}</MenuItem>)}
                </TextField>
                <TextField select label="Borrower" value={loan.borrowerId} onChange={(e) => setLoan((p) => ({ ...p, borrowerId: e.target.value }))} size="small" sx={{ minWidth: 220 }}>
                  {users.map((u) => <MenuItem key={u.id} value={u.id}>{u.name}</MenuItem>)}
                </TextField>
                <TextField label="Due date" type="date" value={loan.dueDate} onChange={(e) => setLoan((p) => ({ ...p, dueDate: e.target.value }))} size="small" InputLabelProps={{ shrink: true }} />
                <TextField label="Notes" value={loan.notes} onChange={(e) => setLoan((p) => ({ ...p, notes: e.target.value }))} size="small" sx={{ minWidth: 200 }} />
                <Button variant="contained" onClick={() => createLoan.mutate()} disabled={!loan.assetId || !loan.borrowerId}>Checkout</Button>
              </Stack>
            </CardContent></Card>
          )}          <DataGrid rows={loans} loading={loansQ.isLoading} getRowId={(r) => r.id} pageSizeOptions={[10]} initialState={{ pagination: { paginationModel: { pageSize: 10 } } }} sx={{ height: 480, bgcolor: 'white' }}
            columns={[
              { field: 'asset', headerName: 'Asset', flex: 1, valueGetter: (_v, row) => `${row.asset?.assetCode || ''} ${row.asset?.name || ''}` },
              { field: 'borrower', headerName: 'Borrower', width: 180, valueGetter: (_v, row) => row.borrower?.name || '—' },
              { field: 'dueDate', headerName: 'Due', width: 130, valueGetter: (_v, row) => row.dueDate ? new Date(row.dueDate).toLocaleDateString() : '—' },
              { field: 'status', headerName: 'Status', width: 120, renderCell: (p) => <Chip size="small" label={p.value} color={p.value === 'ACTIVE' ? 'warning' : 'success'} /> },
              { field: 'actions', headerName: 'Action', width: 120, sortable: false, renderCell: (p) => p.row.status === 'ACTIVE' && canAssign ? <Button size="small" onClick={() => returnLoan.mutate(p.row.id)}>Return</Button> : null },
            ]} />
        </Stack>
      )}
    </Box>
  );
}



