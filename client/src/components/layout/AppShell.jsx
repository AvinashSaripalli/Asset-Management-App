import { useState, useEffect } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Box,
  Drawer,
  AppBar,
  Toolbar,
  Typography,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Button,
  Select,
  MenuItem,
  IconButton,
  Avatar,
  Chip,
  Divider,
} from '@mui/material';
import {
  LayoutDashboard,
  Box as BoxIcon,
  Users,
  ShieldCheck,
  Settings,
  Search,
  LogOut,
  Building2,
  Menu,
  ScanBarcode,
  BarChart3,
  KeyRound,
  FileCheck2,
  UserCheck,
  Inbox,
  Wrench,
  Boxes,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { PERMISSIONS, can } from '../../permissions';
import CommandDialog from '../common/CommandDialog';

const DRAWER_WIDTH = 248;

const ROLE_BADGE_COLORS = {
  ADMIN: { bg: '#EEF2FF', color: '#3730A3', border: '#C7D2FE' },
  IT: { bg: '#F0F9FF', color: '#0369A1', border: '#BAE6FD' },
  FINANCE: { bg: '#ECFDF5', color: '#047857', border: '#A7F3D0' },
  HR: { bg: '#FDF4FF', color: '#86198F', border: '#F5D0FE' },
  MANAGER: { bg: '#FFFBEB', color: '#B45309', border: '#FDE68A' },
  AUDITOR: { bg: '#F1F5F9', color: '#334155', border: '#CBD5E1' },
  EMPLOYEE: { bg: '#F8FAFC', color: '#475569', border: '#E2E8F0' },
};

const NAV_GROUPS = [
  {
    title: 'Workspace',
    items: [
      { label: 'Overview', to: '/', icon: LayoutDashboard, permission: PERMISSIONS.DASHBOARD_READ },
      { label: 'My Workspace', to: '/my-workspace', icon: UserCheck },
      { label: 'Assets', to: '/assets', icon: BoxIcon, permission: PERMISSIONS.ASSET_READ },
      { label: 'Work Orders', to: '/work-orders', icon: Wrench, permission: PERMISSIONS.ASSET_READ },
      { label: 'Inventory', to: '/inventory', icon: Boxes, permission: PERMISSIONS.ASSET_READ },
      { label: 'Approvals', to: '/approvals', icon: Inbox, permission: PERMISSIONS.APPROVAL_READ },
      { label: 'Contracts & Licenses', to: '/contracts-licenses', icon: FileCheck2, permission: PERMISSIONS.ASSET_READ },
      { label: 'People', to: '/people', icon: Users, permission: PERMISSIONS.PEOPLE_READ },
    ],
  },
  {
    title: 'Operations & Insights',
    items: [
      { label: 'Floor Audits', to: '/audits', icon: ScanBarcode, permission: PERMISSIONS.FLOOR_AUDIT_RUN },
      { label: 'Reports', to: '/reports', icon: BarChart3, permission: PERMISSIONS.REPORT_READ },
      { label: 'Audit Trail', to: '/audit-log', icon: ShieldCheck, permission: PERMISSIONS.AUDIT_LOG_READ },
    ],
  },
  {
    title: 'System',
    items: [
      { label: 'Settings', to: '/settings', icon: Settings, permission: PERMISSIONS.SETTINGS_MANAGE },
      { label: 'Account Security', to: '/account/security', icon: KeyRound },
    ],
  },
];

export default function AppShell() {
  const { user, activeOrg, logout, switchOrganization } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const location = useLocation();

  const { data: orgData } = useQuery({
    queryKey: ['organizations'],
    queryFn: async () => (await api.get('/organizations')).data.organizations,
    enabled: Boolean(user?.isMspOperator),
  });

  const { data: pendingApprovals = 0 } = useQuery({
    queryKey: ['approvals', 'pending-count'],
    queryFn: async () => (await api.get('/approvals/pending-count')).data.count,
    enabled: can(user, PERMISSIONS.APPROVAL_READ),
    refetchInterval: 60000,
  });

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const canSee = (item) => can(user, item.permission);

  const currentLabel =
    NAV_GROUPS.flatMap((group) => group.items).find((item) =>
      item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)
    )?.label || 'Overview';

  const drawerContent = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: '#FFFFFF' }}>
      <Box sx={{ px: 2.5, height: 64, display: 'flex', alignItems: 'center', gap: 1.5, borderBottom: '1px solid #E2E8F0' }}>
        <Box
          sx={{
            width: 34,
            height: 34,
            borderRadius: 2,
            background: 'linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)',
            boxShadow: '0 4px 10px rgba(79, 70, 229, 0.35)',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 800,
            fontSize: 13,
          }}
        >
          AF
        </Box>
        <Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
            AssetFlow
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            Enterprise EAM
          </Typography>
        </Box>
      </Box>

      <Box sx={{ flex: 1, overflowY: 'auto', px: 1.5, py: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
        {NAV_GROUPS.map((group) => {
          const items = group.items.filter(canSee);
          if (items.length === 0) return null;
          return (
            <Box key={group.title}>
              <Typography
                variant="caption"
                sx={{ px: 1.5, mb: 0.75, display: 'block', color: '#94A3B8', fontWeight: 700, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em' }}
              >
                {group.title}
              </Typography>
              <List disablePadding sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to);
                  return (
                    <ListItemButton
                      key={item.to}
                      component={NavLink}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      sx={{
                        borderRadius: 2,
                        py: 0.9,
                        px: 1.5,
                        borderLeft: active ? '3px solid #4F46E5' : '3px solid transparent',
                        transition: 'background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease',
                        bgcolor: active ? '#EEF2FF' : 'transparent',
                        color: active ? '#3730A3' : 'text.secondary',
                        '&:hover': { bgcolor: active ? '#EEF2FF' : '#F8FAFC', color: active ? '#3730A3' : 'primary.main' },
                      }}
                    >
                      <ListItemIcon sx={{ minWidth: 32, color: active ? 'secondary.main' : '#64748B' }}>
                        <Icon size={17} />
                      </ListItemIcon>
                      <ListItemText
                        primary={item.label}
                        primaryTypographyProps={{ fontSize: 13.5, fontWeight: active ? 600 : 500 }}
                      />
                      {item.to === '/approvals' && pendingApprovals > 0 && (
                        <Chip
                          label={pendingApprovals}
                          size="small"
                          color="warning"
                          sx={{ height: 20, fontSize: 11, fontWeight: 700, '& .MuiChip-label': { px: 0.75 } }}
                        />
                      )}
                    </ListItemButton>
                  );
                })}
              </List>
            </Box>
          );
        })}
      </Box>

      <Divider />
      <Box sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 1.25 }}>
        <Avatar sx={{ width: 34, height: 34, bgcolor: 'secondary.main', fontSize: 13, fontWeight: 700 }}>
          {user?.name?.charAt(0)}
        </Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="subtitle2" noWrap sx={{ lineHeight: 1.25 }}>
            {user?.name}
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.25 }}>
            <Chip
              size="small"
              label={user?.role || 'USER'}
              sx={{
                height: 18,
                fontSize: 10,
                fontWeight: 700,
                bgcolor: (ROLE_BADGE_COLORS[user?.role] || ROLE_BADGE_COLORS.EMPLOYEE).bg,
                color: (ROLE_BADGE_COLORS[user?.role] || ROLE_BADGE_COLORS.EMPLOYEE).color,
                border: `1px solid ${(ROLE_BADGE_COLORS[user?.role] || ROLE_BADGE_COLORS.EMPLOYEE).border}`,
                '& .MuiChip-label': { px: 0.75 },
              }}
            />
          </Box>
        </Box>
        <IconButton size="small" onClick={logout} title="Sign Out" sx={{ color: 'text.secondary', '&:hover': { color: 'error.main', bgcolor: '#FEF2F2' } }}>
          <LogOut size={16} />
        </IconButton>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        sx={{
          display: { xs: 'block', md: 'none' },
          '& .MuiDrawer-paper': { width: DRAWER_WIDTH, borderRight: '1px solid #E2E8F0', borderLeft: 'none' },
        }}
      >
        {drawerContent}
      </Drawer>

      <Drawer
        variant="permanent"
        sx={{
          display: { xs: 'none', md: 'block' },
          width: DRAWER_WIDTH,
          flexShrink: 0,
          '& .MuiDrawer-paper': { width: DRAWER_WIDTH, borderRight: '1px solid #E2E8F0', borderLeft: 'none' },
        }}
      >
        {drawerContent}
      </Drawer>

      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <AppBar
          position="sticky"
          color="inherit"
          sx={{ bgcolor: 'rgba(255,255,255,0.92)', backdropFilter: 'blur(8px)' }}
        >
          <Toolbar sx={{ gap: 1.5, minHeight: 64 }}>
            <IconButton onClick={() => setMobileOpen(true)} sx={{ display: { md: 'none' } }}>
              <Menu size={20} />
            </IconButton>

            <Typography variant="subtitle1" sx={{ fontWeight: 700, display: { xs: 'none', sm: 'block' } }}>
              {currentLabel}
            </Typography>
            <Divider orientation="vertical" flexItem sx={{ display: { xs: 'none', sm: 'block' }, my: 1.75 }} />

            {user?.isMspOperator && orgData?.length > 0 ? (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                <Building2 size={16} color="#64748B" />
                <Select
                  size="small"
                  value={orgData.some((o) => o.id === activeOrg?.id) ? activeOrg.id : ''}
                  onChange={(e) => switchOrganization(e.target.value)}
                  sx={{ minWidth: { xs: 140, sm: 230 }, maxWidth: { xs: 185, sm: 300 }, fontSize: 13, fontWeight: 600 }}
                >
                  {orgData.map((org) => (
                    <MenuItem key={org.id} value={org.id} sx={{ fontSize: 13 }}>
                      {org.name} {org.isInternal ? '(HQ)' : '(Client)'}
                    </MenuItem>
                  ))}
                </Select>
              </Box>
            ) : (
              <Chip
                icon={<Building2 size={14} />}
                label={activeOrg?.name || 'Enterprise Workspace'}
                variant="outlined"
                size="small"
                sx={{ maxWidth: { xs: 170, sm: 'none' } }}
              />
            )}

            <Box sx={{ flex: 1 }} />

            <Button
              variant="outlined"
              size="small"
              startIcon={<Search size={15} />}
              onClick={() => setCmdOpen(true)}
              sx={{ color: 'text.secondary', justifyContent: 'space-between', minWidth: { xs: 'auto', sm: 220 } }}
            >
              <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                Quick search...
              </Box>
              <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>
                Search
              </Box>
              <Chip
                label="Ctrl+K"
                size="small"
                sx={{ height: 20, fontSize: 10, ml: 2, display: { xs: 'none', sm: 'inline-flex' } }}
              />
            </Button>
          </Toolbar>
        </AppBar>

        <Box component="main" sx={{ flex: 1, p: { xs: 2, md: 3.5 }, maxWidth: 1380, width: '100%', mx: 'auto' }}>
          <Outlet />
        </Box>
      </Box>

      <CommandDialog open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </Box>
  );
}

