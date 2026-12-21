import { useState, useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Layout,
  Menu,
  Drawer,
  Grid,
  Select,
  Avatar,
  Tag,
  Button,
  Divider,
  Tooltip,
  Typography,
} from 'antd';
import {
  LayoutDashboard,
  Box as BoxIcon,
  Users,
  ShieldCheck,
  Settings,
  Search,
  LogOut,
  Building2,
  Menu as MenuIcon,
  ScanBarcode,
  BarChart3,
  KeyRound,
  FileCheck2,
  UserCheck,
  Inbox,
  Wrench,
  Boxes,
  Monitor,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { PERMISSIONS, can } from '../../permissions';
import CommandDialog from '../common/CommandDialog';
import NotificationBell from '../common/NotificationBell';

const { Header, Sider, Content } = Layout;
const DRAWER_WIDTH = 252;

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
      { label: 'Devices', to: '/devices', icon: Monitor, permission: PERMISSIONS.DEVICE_READ },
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

function matchesPath(item, pathname) {
  return item.to === '/' ? pathname === '/' : pathname.startsWith(item.to);
}

export default function AppShell() {
  const { user, activeOrg, logout, switchOrganization } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const screens = Grid.useBreakpoint();
  const isMobile = screens.md === false;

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

  const flatItems = NAV_GROUPS.flatMap((group) => group.items);
  const currentItem =
    flatItems
      .filter((item) => matchesPath(item, location.pathname))
      .sort((a, b) => b.to.length - a.to.length)[0] || flatItems[0];
  const currentLabel = currentItem?.label || 'Overview';

  const menuItems = NAV_GROUPS.map((group) => ({
    type: 'group',
    key: group.title,
    label: group.title,
    children: group.items.filter(canSee).map((item) => {
      const Icon = item.icon;
      return {
        key: item.to,
        icon: <Icon size={17} />,
        label:
          item.to === '/approvals' && pendingApprovals > 0 ? (
            <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              {item.label}
              <Tag color="warning" style={{ marginInlineEnd: 0, fontWeight: 700 }}>{pendingApprovals}</Tag>
            </span>
          ) : (
            item.label
          ),
      };
    }),
  })).filter((group) => group.children.length > 0);

  const roleStyle = ROLE_BADGE_COLORS[user?.role] || ROLE_BADGE_COLORS.EMPLOYEE;

  const sidebar = (
    <div
      style={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        background:
          'radial-gradient(580px 220px at 110% -5%, rgba(99,102,241,0.20), transparent 60%), linear-gradient(180deg, #0B1220 0%, #0F172A 55%, #111C33 100%)',
      }}
    >
      <div style={{ padding: '0 20px', height: 68, display: 'flex', alignItems: 'center', gap: 12, borderBottom: '1px solid rgba(148,163,184,0.12)', flexShrink: 0 }}>
        <div
          style={{
            width: 38,
            height: 38,
            borderRadius: 11,
            background: 'linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%)',
            boxShadow: '0 8px 20px rgba(79, 70, 229, 0.45)',
            color: '#fff',
            display: 'grid',
            placeItems: 'center',
            fontWeight: 800,
            fontSize: 13.5,
            letterSpacing: '-0.02em',
            flexShrink: 0,
          }}
        >
          AF
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 800, lineHeight: 1.2, letterSpacing: '-0.02em', fontSize: 15, color: '#F8FAFC' }}>AssetFlow</div>
          <div style={{ fontSize: 11.5, color: '#64748B', fontWeight: 600, letterSpacing: '0.02em' }}>Enterprise EAM</div>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 0' }}>
        <Menu
          mode="inline"
          theme="dark"
          selectedKeys={currentItem ? [currentItem.to] : []}
          items={menuItems}
          onClick={({ key }) => {
            navigate(key);
            setMobileOpen(false);
          }}
          style={{ border: 'none', background: 'transparent' }}
        />
      </div>

      <Divider style={{ margin: 0, borderColor: 'rgba(148,163,184,0.14)' }} />
      <div style={{ padding: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, background: 'rgba(148,163,184,0.08)', border: '1px solid rgba(148,163,184,0.14)' }}>
          <Avatar
            style={{
              background: 'linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%)',
              fontWeight: 700,
              flexShrink: 0,
              boxShadow: '0 4px 10px rgba(99,102,241,0.32)',
            }}
          >
            {user?.name?.charAt(0)}
          </Avatar>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', lineHeight: 1.3, color: '#F8FAFC' }}>
              {user?.name}
            </div>
            <Tag
              style={{
                marginTop: 4,
                marginInlineEnd: 0,
                fontSize: 9.5,
                lineHeight: '16px',
                fontWeight: 700,
                letterSpacing: '0.04em',
                backgroundColor: roleStyle.bg,
                color: roleStyle.color,
                borderColor: roleStyle.border,
              }}
            >
              {user?.role || 'USER'}
            </Tag>
          </div>
          <Tooltip title="Sign out">
            <Button type="text" size="small" icon={<LogOut size={16} />} onClick={logout} style={{ color: '#94A3B8' }} />
          </Tooltip>
        </div>
      </div>
    </div>
  );

  const orgOptions = (orgData || []).map((org) => ({
    value: org.id,
    label: `${org.name} ${org.isInternal ? '(HQ)' : '(Client)'}`,
  }));
  const orgValue = orgData?.some((org) => org.id === activeOrg?.id) ? activeOrg.id : undefined;

  return (
    <Layout style={{ minHeight: '100vh', background: '#F6F7FB' }}>
      {!isMobile ? (
        <Sider
          width={DRAWER_WIDTH}
          theme="dark"
          style={{ position: 'sticky', top: 0, height: '100vh', overflow: 'hidden' }}
        >
          {sidebar}
        </Sider>
      ) : (
        <Drawer
          placement="left"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          width={DRAWER_WIDTH}
          closable={false}
          styles={{ body: { padding: 0, background: '#0B1220' } }}
        >
          {sidebar}
        </Drawer>
      )}

      <Layout>
        <Header
          style={{
            position: 'sticky',
            top: 0,
            zIndex: 10,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            borderBottom: '1px solid #EEF1F6',
            background: 'rgba(255,255,255,0.82)',
            backdropFilter: 'blur(12px)',
            boxShadow: '0 1px 0 rgba(15,23,42,0.03)',
            paddingInline: isMobile ? 16 : 28,
          }}
        >
          {isMobile && (
            <Button type="text" icon={<MenuIcon size={20} />} onClick={() => setMobileOpen(true)} />
          )}

          <Typography.Text
            strong
            style={{
              fontSize: 16,
              letterSpacing: '-0.01em',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              minWidth: 0,
              flex: isMobile ? 1 : 'none',
            }}
          >
            {currentLabel}
          </Typography.Text>
          {!isMobile && <Divider type="vertical" style={{ height: 22, marginInline: 4 }} />}

          {!isMobile && (user?.isMspOperator && orgOptions.length > 0 ? (
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <Building2 size={16} color="#64748B" />
              <Select
                size="small"
                value={orgValue}
                onChange={switchOrganization}
                options={orgOptions}
                style={{ minWidth: 180, maxWidth: 280 }}
              />
            </span>
          ) : (
            <Tag icon={<Building2 size={14} />} style={{ maxWidth: 260, marginInlineEnd: 0 }}>
              {activeOrg?.name || 'Enterprise Workspace'}
            </Tag>
          ))}

          <span style={{ flex: 1 }} />

          <NotificationBell />

          <Button
            icon={<Search size={15} />}
            onClick={() => setCmdOpen(true)}
            style={{ background: '#F5F6FA', borderColor: '#E5E9F0', color: '#64748B' }}
          >
            <span style={{ display: screens.sm ? 'inline' : 'none' }}>Quick search...</span>
            <Tag style={{ marginInlineStart: 8, marginInlineEnd: 0, display: screens.sm ? 'inline' : 'none' }}>
              Ctrl+K
            </Tag>
          </Button>
        </Header>

        <Content
          style={{
            padding: isMobile ? 16 : 28,
            backgroundImage: 'radial-gradient(900px 320px at 12% -10%, rgba(99,102,241,0.07), transparent 60%)',
          }}
        >
          <div key={location.pathname} className="af-page-enter" style={{ width: '100%', maxWidth: 1400, margin: '0 auto' }}>
            <Outlet />
          </div>
        </Content>
      </Layout>

      <CommandDialog open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </Layout>
  );
}
