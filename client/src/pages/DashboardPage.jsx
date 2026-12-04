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
} from '@mui/material';
import { Box as BoxIcon, Users, AlertTriangle, CheckCircle2, ArrowRight } from 'lucide-react';
import api from '../services/api';
import StatusChip from '../components/common/StatusChip';

const formatINR = (val) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val || 0);

export default function DashboardPage() {
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => (await api.get('/dashboard')).data,
  });

  if (isLoading) {
    return (
      <Box sx={{ display: 'grid', gap: 2 }}>
        <Skeleton variant="rounded" height={110} />
        <Skeleton variant="rounded" height={260} />
      </Box>
    );
  }

  const m = data?.metrics || {};
  const cards = [
    { label: 'Total Assets', value: m.totalAssets || 0, sub: `${formatINR(m.totalBookValue)} book value`, icon: BoxIcon },
    { label: 'Available in Stock', value: m.availableAssets || 0, sub: 'Ready for issue', icon: CheckCircle2 },
    { label: 'Issued to Staff', value: m.assignedAssets || 0, sub: `${m.totalUsers || 0} active personnel`, icon: Users },
    { label: 'Under Repair', value: m.underRepairAssets || 0, sub: 'Pending vendor / IT check', icon: AlertTriangle },
  ];

  const now = Date.now();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h4">Workspace Overview</Typography>
          <Typography variant="body2">Real-time asset custody, warranty alerts, and recent governance activity</Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
          <Button variant="outlined" onClick={() => navigate('/audits')}>
            Floor Audit
          </Button>
          <Button variant="outlined" onClick={() => navigate('/people')}>
            People
          </Button>
          <Button variant="contained" onClick={() => navigate('/assets?new=1')}>
            + Register Asset
          </Button>
        </Box>
      </Box>

      <Grid container spacing={2.5}>
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Grid size={{ xs: 12, sm: 6, lg: 3 }} key={card.label}>
              <Card>
                <CardContent sx={{ p: 2.5 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                    <Typography variant="subtitle2" color="text.secondary">
                      {card.label}
                    </Typography>
                    <Icon size={18} color="#64748B" />
                  </Box>
                  <Typography variant="h4">{card.value}</Typography>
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
      </Grid>
    </Box>
  );
}
