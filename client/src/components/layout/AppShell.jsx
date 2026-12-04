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
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { PERMISSIONS, can } from '../../permissions';
import CommandDialog from '../common/CommandDialog';

const DRAWER_WIDTH = 240;

const NAV_GROUPS = [
  {
    title: 'Workspace',
    items: [
      { label: 'Overview', to: '/', icon: LayoutDashboard, permission: PERMISSIONS.DASHBOARD_READ },
      { label: 'Assets', to: '/assets', icon: BoxIcon, permission: PERMISSIONS.ASSET_READ },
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

  const drawerContent = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: '#FFFFFF' }}>
      <Box sx={{ px: 2.5, height: 64, display: 'flex', alignItems: 'center', gap: 1.5, borderBottom: '1px solid #E2E8F0' }}>
        <Box
          sx={{
            width: 34,
            height: 34,
            borderRadius: 2,
            bgcolor: 'primary.main',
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
                        bgcolor: active ? '#EEF2FF' : 'transparent',
                        color: active ? '#3730A3' : 'text.secondary',
                        '&:hover': { bgcolor: active ? '#EEF2FF' : '#F8FAFC', color: active ? '#3730A3' : 'primary.main' },
                      }}
                    >
                      <ListItemIcon sx={{ minWidth: 32, color: active ? 'secondary.main' : 'inherit' }}>
                        <Icon size={17} />
                      </ListItemIcon>
                      <ListItemText
                        primary={item.label}
                        primaryTypographyProps={{ fontSize: 13.5, fontWeight: active ? 600 : 500 }}
                      />
                    </ListItemButton>
                  );
                })}
              </List>
            </Box>
          );
        })}
      </Box>

      <Divider />
      <Box sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Avatar sx={{ width: 32, height: 32, bgcolor: 'secondary.main', fontSize: 13, fontWeight: 700 }}>
          {user?.name?.charAt(0)}
        </Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="subtitle2" noWrap>
            {user?.name}
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }} noWrap>
            {user?.role}
          </Typography>
        </Box>
        <IconButton size="small" onClick={logout} title="Sign Out">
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
