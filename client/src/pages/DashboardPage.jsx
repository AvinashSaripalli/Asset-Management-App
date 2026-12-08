import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid2 as Grid,
  Button,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Chip,
  Skeleton,
  LinearProgress,
  Stack,
  Alert,
} from '@mui/material';
import {
  Box as BoxIcon,
  Users,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Inbox,
  ScanBarcode,
  Plus,
} from 'lucide-react';
import api from '../services/api';
import StatusChip from '../components/common/StatusChip';
import { useMoney } from '../hooks/useMoney';
import { useAuth } from '../context/AuthContext';
import { PERMISSIONS, can } from '../permissions';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { format } = useMoney();
  const { user, activeOrg } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => (await api.get('/dashboard')).data,
  });

  const { data: pendingApprovals = 0 } = useQuery({
    queryKey: ['approvals', 'pending-count'],
    queryFn: async () => (await api.get('/approvals/pending-count')).data.count,
    enabled: can(user, PERMISSIONS.APPROVAL_READ),
  });

  if (isLoading) {
    return (
      <Box sx={{ display: 'grid', gap: 2 }}>
        <Skeleton variant="rounded" height={88} />
        <Skeleton variant="rounded" height={120} />
        <Skeleton variant="rounded" height={260} />
      </Box>
    );
  }

  const m = data?.metrics || {};
  const totalAssets = Number(m.totalAssets || 0);
  const availableAssets = Number(m.availableAssets || 0);
  const assignedAssets = Number(m.assignedAssets || 0);
  const underRepairAssets = Number(m.underRepairAssets || 0);
  const utilizationPct = totalAssets > 0 ? Math.round((assignedAssets / totalAssets) * 100) : 0;

  const cards = [
    {
      label: 'Total Assets',
      value: totalAssets,
      sub: `${format(m.totalBookValue)} book value`,
      icon: BoxIcon,
      tint: '#EEF2FF',
      iconColor: '#4F46E5',
      onClick: () => navigate('/assets'),
    },
    {
      label: 'Available in Stock',
      value: availableAssets,
      sub: 'Ready for assignment',
      icon: CheckCircle2,
      tint: '#ECFDF5',
      iconColor: '#059669',
      onClick: () => navigate('/assets'),
    },
    {
      label: 'Issued to Staff',
      value: assignedAssets,
      sub: `${utilizationPct}% fleet utilization · ${m.totalUsers || 0} staff`,
      icon: Users,
      tint: '#F0F9FF',
      iconColor: '#0284C7',
      onClick: () => navigate('/people'),
    },
    {
      label: 'Under Repair',
      value: underRepairAssets,
      sub: 'Pending vendor / IT check',
      icon: AlertTriangle,
      tint: '#FFFBEB',
      iconColor: '#D97706',
      onClick: () => navigate('/assets'),
    },
  ];

  const now = Date.now();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h4">Workspace Overview</Typography>
          <Typography variant="body2">
            {activeOrg?.name || 'Enterprise Workspace'} · Live custody, lifecycle approvals, and audit readiness
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap' }}>
          {can(user, PERMISSIONS.FLOOR_AUDIT_RUN) && (
            <Button variant="outlined" startIcon={<ScanBarcode size={16} />} onClick={() => navigate('/audits')}>
              Floor Audit
            </Button>
          )}
          {can(user, PERMISSIONS.PEOPLE_READ) && (
            <Button variant="outlined" startIcon={<Users size={16} />} onClick={() => navigate('/people')}>
              People
            </Button>
          )}
          {can(user, PERMISSIONS.ASSET_CREATE) && (
            <Button variant="contained" startIcon={<Plus size={16} />} onClick={() => navigate('/assets?new=1')}>
              Register Asset
            </Button>
          )}
        </Box>
      </Box>

      {pendingApprovals > 0 && can(user, PERMISSIONS.APPROVAL_READ) && (
        <Alert
          severity="info"
          icon={<Inbox size={18} />}
          sx={{ border: '1px solid #BAE6FD', bgcolor: '#F0F9FF' }}
          action={
            <Button size="small" variant="contained" color="secondary" onClick={() => navigate('/approvals')}>
              Review ({pendingApprovals})
            </Button>
          }
        >
          <strong>{pendingApprovals} workflow request(s)</strong> awaiting your approval or physical inspection.
        </Alert>
      )}

      <Grid container spacing={2.5}>
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Grid size={{ xs: 12, sm: 6, lg: 3 }} key={card.label}>
              <Card
                onClick={card.onClick}
                sx={{
                  cursor: 'pointer',
                  '&:hover': { borderColor: '#CBD5E1', boxShadow: '0 4px 12px rgba(15, 23, 42, 0.06)' },
                }}
              >
                <CardContent sx={{ p: 2.5 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                    <Typography variant="subtitle2" color="text.secondary">
                      {card.label}
                    </Typography>
                    <Box
                      sx={{
                        width: 34,
                        height: 34,
                        borderRadius: 2,
                        bgcolor: card.tint,
                        color: card.iconColor,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Icon size={18} />
                    </Box>
                  </Box>
                  <Typography variant="h4" sx={{ fontVariantNumeric: 'tabular-nums', mb: 0.5 }}>
                    {card.value}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {card.sub}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          );
        })}
      </Grid>

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, md: 7 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                <Box>
                  <Typography variant="h6">Fleet Utilization</Typography>
                  <Typography variant="caption" color="text.secondary">
                    Active custody vs. available stock pool
                  </Typography>
                </Box>
                <Chip
                  size="small"
                  label={`${utilizationPct}% Deployed`}
                  sx={{ bgcolor: '#EEF2FF', color: '#3730A3', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}
                />
              </Box>
              <LinearProgress
                variant="determinate"
                value={utilizationPct}
                color="secondary"
                sx={{ height: 8, borderRadius: 4, bgcolor: '#F1F5F9', mb: 1.5 }}
              />
              <Stack direction="row" spacing={3} flexWrap="wrap" useFlexGap>
                <Typography variant="caption" color="text.secondary">
                  Issued: <strong>{assignedAssets}</strong>
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  In Stock: <strong>{availableAssets}</strong>
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Under Repair: <strong>{underRepairAssets}</strong>
                </Typography>
              </Stack>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, md: 5 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%', gap: 1.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
                <Box>
                  <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                    <ShieldCheck size={18} color="#059669" /> Governance & Security
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    SHA-256 chained audit log · Segregation of duties active
                  </Typography>
                </Box>
                <Chip
                  size="small"
                  label={user?.mfaEnabled ? 'MFA Active' : 'MFA Recommended'}
                  color={user?.mfaEnabled ? 'success' : 'warning'}
                  variant="outlined"
                />
              </Box>
              <Stack direction="row" spacing={1}>
                {can(user, PERMISSIONS.AUDIT_LOG_READ) && (
                  <Button size="small" variant="outlined" onClick={() => navigate('/audit-log')}>
                    Audit Trail
                  </Button>
                )}
                <Button size="small" variant="outlined" onClick={() => navigate('/account/security')}>
                  Account Security
                </Button>
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, lg: 6 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                <Typography variant="h6">Warranties Expiring Within 30 Days</Typography>
                <Button size="small" endIcon={<ArrowRight size={14} />} onClick={() => navigate('/reports')}>
                  Report
                </Button>
              </Box>
              <List disablePadding>
                {(data?.expiringWarranties || []).length === 0 ? (
                  <Typography variant="body2" sx={{ py: 3, textAlign: 'center' }}>
                    No upcoming warranty expirations.
                  </Typography>
                ) : (
                  data.expiringWarranties.map((a) => {
                    const daysLeft = Math.ceil((new Date(a.warrantyEnd).getTime() - now) / 86400000);
                    return (
                      <ListItemButton
                        key={a.id}
                        divider
                        sx={{ borderRadius: 1.5, px: 1 }}
                        onClick={() => navigate(`/assets?inspect=${a.id}`)}
                      >
                        <ListItemText
                          primary={`${a.assetCode} — ${a.name}`}
                          secondary={`Expires: ${new Date(a.warrantyEnd).toLocaleDateString('en-IN')}`}
                          primaryTypographyProps={{ fontWeight: 600, fontSize: 14 }}
                        />
                        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                          <Chip
                            size="small"
                            label={daysLeft < 0 ? 'Expired' : `${daysLeft}d left`}
                            color={daysLeft < 0 ? 'error' : 'warning'}
                            variant="outlined"
                          />
                          <StatusChip status={a.status} />
                        </Box>
                      </ListItemButton>
                    );
                  })
                )}
              </List>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, lg: 6 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                <Typography variant="h6">Recent Audit Activity</Typography>
                <Button size="small" endIcon={<ArrowRight size={14} />} onClick={() => navigate('/audit-log')}>
                  Full Log
                </Button>
              </Box>
              <List disablePadding>
                {(data?.recentAudits || []).length === 0 ? (
                  <Typography variant="body2" sx={{ py: 3, textAlign: 'center' }}>
                    No recent activity recorded.
                  </Typography>
                ) : (
                  data.recentAudits.map((log) => (
                    <ListItem key={log.id} disableGutters divider>
                      <ListItemText
                        primary={log.summary}
                        secondary={`${log.actor?.name || 'System'} · ${new Date(log.createdAt).toLocaleString('en-IN')}`}
                        primaryTypographyProps={{ fontWeight: 500, fontSize: 13 }}
                        secondaryTypographyProps={{ fontSize: 12 }}
                      />
                    </ListItem>
                  ))
                )}
              </List>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, lg: 6 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                <Typography variant="h6">Overdue Work Orders</Typography>
                <Button size="small" endIcon={<ArrowRight size={14} />} onClick={() => navigate('/work-orders')}>
                  Work Orders
                </Button>
              </Box>
              <List disablePadding>
                {(data?.overdueWorkOrders || []).length === 0 ? (
                  <Typography variant="body2" sx={{ py: 3, textAlign: 'center' }}>
                    No overdue work orders.
                  </Typography>
                ) : (
                  data.overdueWorkOrders.map((wo) => (
                    <ListItemButton key={wo.id} divider sx={{ borderRadius: 1.5, px: 1 }} onClick={() => navigate('/work-orders')}>
                      <ListItemText
                        primary={`${wo.asset?.assetCode || ''} - ${wo.title}`}
                        secondary={`Due: ${wo.dueDate ? new Date(wo.dueDate).toLocaleDateString('en-IN') : '-'}`}
                        primaryTypographyProps={{ fontWeight: 600, fontSize: 14 }}
                      />
                      <Chip size="small" label={wo.priority || wo.status} color="error" variant="outlined" />
                    </ListItemButton>
                  ))
                )}
              </List>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, lg: 6 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                <Typography variant="h6">PM Plans Due (30 Days)</Typography>
                <Button size="small" endIcon={<ArrowRight size={14} />} onClick={() => navigate('/work-orders')}>
                  Plans
                </Button>
              </Box>
              <List disablePadding>
                {(data?.dueMaintenancePlans || []).length === 0 ? (
                  <Typography variant="body2" sx={{ py: 3, textAlign: 'center' }}>
                    No maintenance plans due soon.
                  </Typography>
                ) : (
                  data.dueMaintenancePlans.map((p) => (
                    <ListItemButton key={p.id} divider sx={{ borderRadius: 1.5, px: 1 }} onClick={() => navigate('/work-orders')}>
                      <ListItemText
                        primary={`${p.asset?.assetCode || ''} - ${p.name}`}
                        secondary={`Next due: ${new Date(p.nextDueAt).toLocaleDateString('en-IN')} / every ${p.frequencyDays}d`}
                        primaryTypographyProps={{ fontWeight: 600, fontSize: 14 }}
                      />
                      <Chip size="small" label="Due" color="warning" variant="outlined" />
                    </ListItemButton>
                  ))
                )}
              </List>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
