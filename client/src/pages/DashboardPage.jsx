import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Flex, List, Progress, Row, Col, Skeleton, Tag, Typography } from 'antd';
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
  Monitor,
} from 'lucide-react';
import api from '../services/api';
import { Section, StatCard, StatusChip } from '../components/ui';
import { fmtDate, fmtDateTime } from '../utils/format';
import { useMoney } from '../hooks/useMoney';
import { useAuth } from '../context/AuthContext';
import { PERMISSIONS, can } from '../permissions';

function SectionTitle({ icon: Icon, children }) {
  return (
    <Flex align="center" gap={6}>
      <Icon size={18} />
      <Typography.Text strong style={{ fontSize: 15 }}>
        {children}
      </Typography.Text>
    </Flex>
  );
}

function ListEmpty({ children }) {
  return (
    <Typography.Text type="secondary" style={{ display: 'block', padding: '24px 0', textAlign: 'center' }}>
      {children}
    </Typography.Text>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { format } = useMoney();
  const { user, activeOrg } = useAuth();
  const dashboardQ = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => (await api.get('/dashboard')).data,
  });
  const { data: pendingApprovals = 0 } = useQuery({
    queryKey: ['approvals', 'pending-count'],
    queryFn: async () => (await api.get('/approvals/pending-count')).data.count,
    enabled: can(user, PERMISSIONS.APPROVAL_READ),
  });
  const devicesQ = useQuery({
    queryKey: ['agent-devices'],
    queryFn: async () => (await api.get('/agent-admin/devices')).data,
    enabled: can(user, PERMISSIONS.DEVICE_READ),
  });

  if (dashboardQ.isLoading) {
    return (
      <Flex vertical gap={16}>
        <Skeleton active paragraph={{ rows: 1 }} />
        <Row gutter={[12, 12]}>
          {[0, 1, 2, 3].map((i) => (
            <Col xs={24} sm={12} lg={6} key={i}>
              <Skeleton.Button active block style={{ height: 88 }} />
            </Col>
          ))}
        </Row>
        <Skeleton active paragraph={{ rows: 6 }} />
      </Flex>
    );
  }
  if (dashboardQ.isError) {
    return <Alert type="error" showIcon message={dashboardQ.error?.response?.data?.message || dashboardQ.error.message} />;
  }

  const data = dashboardQ.data || {};
  const m = data.metrics || {};
  const totalAssets = Number(m.totalAssets || 0);
  const availableAssets = Number(m.availableAssets || 0);
  const assignedAssets = Number(m.assignedAssets || 0);
  const underRepairAssets = Number(m.underRepairAssets || 0);
  const lostAssets = Number(data.statusCounts?.LOST || 0);
  const utilizationPct = totalAssets > 0 ? Math.round((assignedAssets / totalAssets) * 100) : 0;

  const devices = devicesQ.data?.items || [];
  const activeDevices = devices.filter((d) => d.status === 'ACTIVE').length;
  const staleDevices = devices.filter((d) => d.status === 'ACTIVE' && d.lastSeenAt && Date.now() - new Date(d.lastSeenAt).getTime() > 48 * 3600 * 1000).length;

  const statusTones = {
    AVAILABLE: '#10B981',
    ASSIGNED: '#4F46E5',
    IN_REPAIR: '#F59E0B',
    UNDER_MAINTENANCE: '#F59E0B',
    LOST: '#EF4444',
    RETIRED: '#94A3B8',
    DISPOSED: '#64748B',
  };
  const statusEntries = Object.entries(data.statusCounts || {})
    .map(([key, value]) => [key, Number(value) || 0])
    .filter(([, value]) => value > 0)
    .sort((a, b) => b[1] - a[1]);
  const statusTotal = statusEntries.reduce((sum, [, value]) => sum + value, 0);

  const now = Date.now();
  const firstName = user?.name?.split(' ')[0] || 'there';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  const dateLabel = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const heroStats = [
    can(user, PERMISSIONS.APPROVAL_READ) && { label: 'Pending approvals', value: pendingApprovals },
    { label: 'Needs attention', value: underRepairAssets + lostAssets },
    can(user, PERMISSIONS.DEVICE_READ) && { label: 'Devices online', value: activeDevices },
  ].filter(Boolean);

  return (
    <Flex vertical gap={20}>
      <div
        style={{
          position: 'relative',
          overflow: 'hidden',
          borderRadius: 22,
          padding: 'clamp(22px, 3.4vw, 30px)',
          color: '#fff',
          background: 'linear-gradient(120deg, #1E1B4B 0%, #4F46E5 52%, #7C3AED 100%)',
          boxShadow: '0 26px 55px -20px rgba(79, 70, 229, 0.6)',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            backgroundImage:
              'radial-gradient(620px 260px at 88% -30%, rgba(255,255,255,0.24), transparent 62%), radial-gradient(520px 240px at -5% 125%, rgba(14,165,233,0.38), transparent 62%)',
          }}
        />
        <div style={{ position: 'absolute', right: -60, top: -80, width: 260, height: 260, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.16)', pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', right: 40, top: -30, width: 130, height: 130, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.12)', pointerEvents: 'none' }} />

        <div style={{ position: 'relative' }}>
          <Flex justify="space-between" align="flex-start" gap={18} wrap>
            <div style={{ minWidth: 240 }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.72)' }}>
                {dateLabel}
              </div>
              <div style={{ fontSize: 'clamp(22px, 3vw, 30px)', fontWeight: 800, letterSpacing: '-0.03em', marginTop: 8, lineHeight: 1.15 }}>
                Good {greeting}, {firstName}
              </div>
              <div style={{ marginTop: 8, fontSize: 13.5, color: 'rgba(255,255,255,0.78)', fontWeight: 500 }}>
                {activeOrg?.name || 'Enterprise Workspace'} · Live custody, approvals and audit readiness
              </div>
            </div>
            <Flex gap={8} wrap>
              {can(user, PERMISSIONS.FLOOR_AUDIT_RUN) && (
                <Button
                  icon={<ScanBarcode size={16} />}
                  onClick={() => navigate('/audits')}
                  style={{ background: 'rgba(255,255,255,0.14)', borderColor: 'rgba(255,255,255,0.28)', color: '#fff', backdropFilter: 'blur(4px)' }}
                >
                  Floor Audit
                </Button>
              )}
              {can(user, PERMISSIONS.PEOPLE_READ) && (
                <Button
                  icon={<Users size={16} />}
                  onClick={() => navigate('/people')}
                  style={{ background: 'rgba(255,255,255,0.14)', borderColor: 'rgba(255,255,255,0.28)', color: '#fff', backdropFilter: 'blur(4px)' }}
                >
                  People
                </Button>
              )}
              {can(user, PERMISSIONS.ASSET_CREATE) && (
                <Button
                  icon={<Plus size={16} />}
                  onClick={() => navigate('/assets?new=1')}
                  style={{ background: '#FFFFFF', borderColor: '#FFFFFF', color: '#4338CA', fontWeight: 700, boxShadow: '0 10px 22px rgba(15,23,42,0.22)' }}
                >
                  Register Asset
                </Button>
              )}
            </Flex>
          </Flex>

          {heroStats.length > 0 && (
            <Flex gap={28} wrap style={{ marginTop: 26 }}>
              {heroStats.map((stat, index) => (
                <div
                  key={stat.label}
                  style={{
                    paddingLeft: index === 0 ? 0 : 28,
                    borderLeft: index === 0 ? 'none' : '1px solid rgba(255,255,255,0.18)',
                  }}
                >
                  <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.1 }}>{stat.value}</div>
                  <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.68)', marginTop: 6 }}>
                    {stat.label}
                  </div>
                </div>
              ))}
            </Flex>
          )}
        </div>
      </div>

      {pendingApprovals > 0 && can(user, PERMISSIONS.APPROVAL_READ) && (
        <Alert
          type="info"
          showIcon
          icon={<Inbox size={18} />}
          message={
            <span>
              <strong>{pendingApprovals} workflow request(s)</strong> awaiting your approval or physical inspection.
            </span>
          }
          action={
            <Button size="small" type="primary" onClick={() => navigate('/approvals')}>
              Review ({pendingApprovals})
            </Button>
          }
        />
      )}

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <StatCard icon={BoxIcon} label="Total Assets" value={String(totalAssets)} sub={`${format(m.totalBookValue)} book value`} />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard icon={CheckCircle2} label="Available in Stock" value={String(availableAssets)} sub="Ready for assignment" color="#059669" />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard icon={Users} label="Issued to Staff" value={String(assignedAssets)} sub={`${utilizationPct}% utilization • ${m.totalUsers || 0} staff`} color="#0891B2" />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard icon={AlertTriangle} label="Needs attention" value={String(underRepairAssets + lostAssets)} sub={`${underRepairAssets} in repair • ${lostAssets} missing`} color="#D97706" />
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Section title="Fleet Utilization">
            <Flex justify="space-between" align="center" style={{ marginBottom: 8 }}>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>Active custody vs. available stock pool</Typography.Text>
              <Tag color="purple" style={{ fontWeight: 700 }}>{utilizationPct}% Deployed</Tag>
            </Flex>
            <Progress percent={utilizationPct} showInfo={false} strokeColor="#6366F1" trailColor="#F1F5F9" strokeWidth={8} />
            <Flex gap={24} wrap="wrap" style={{ marginTop: 12 }}>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>Issued: <strong>{assignedAssets}</strong></Typography.Text>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>In Stock: <strong>{availableAssets}</strong></Typography.Text>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>Under Repair: <strong>{underRepairAssets}</strong></Typography.Text>
            </Flex>

            {statusEntries.length > 0 && (
              <>
                <div style={{ marginTop: 20, marginBottom: 8, fontSize: 10.5, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#94A3B8' }}>
                  Current status mix
                </div>
                <Flex gap={2} style={{ height: 10, borderRadius: 999, overflow: 'hidden', background: '#F1F5F9' }}>
                  {statusEntries.map(([key, value]) => (
                    <div
                      key={key}
                      title={`${key.replaceAll('_', ' ')}: ${value}`}
                      style={{ width: `${(value / statusTotal) * 100}%`, background: statusTones[key] || '#C7D2FE' }}
                    />
                  ))}
                </Flex>
                <Flex gap={16} wrap="wrap" style={{ marginTop: 10 }}>
                  {statusEntries.map(([key, value]) => (
                    <Flex key={key} align="center" gap={6}>
                      <span style={{ width: 8, height: 8, borderRadius: 999, background: statusTones[key] || '#C7D2FE' }} />
                      <Typography.Text style={{ fontSize: 11.5, color: '#64748B', fontWeight: 600, textTransform: 'capitalize' }}>
                        {key.replaceAll('_', ' ').toLowerCase()} <strong style={{ color: '#1E293B' }}>{value}</strong>
                      </Typography.Text>
                    </Flex>
                  ))}
                </Flex>
              </>
            )}
          </Section>
        </Col>

        <Col xs={24} lg={8}>
          <Section title={<SectionTitle icon={ShieldCheck}>Governance</SectionTitle>}>
            <Flex vertical gap={10}>
              <Tag color={user?.mfaEnabled ? 'success' : 'warning'} style={{ alignSelf: 'flex-start' }}>
                {user?.mfaEnabled ? 'MFA Active' : 'MFA Recommended'}
              </Tag>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                SHA-256 chained audit log • Segregation of duties active
              </Typography.Text>
              <Flex gap={8}>
                {can(user, PERMISSIONS.AUDIT_LOG_READ) && <Button size="small" onClick={() => navigate('/audit-log')}>Audit Trail</Button>}
                <Button size="small" onClick={() => navigate('/account/security')}>Account Security</Button>
              </Flex>
            </Flex>
          </Section>
        </Col>
      </Row>

      {can(user, PERMISSIONS.DEVICE_READ) && (
        <Section
          title={<SectionTitle icon={Monitor}>Device fleet</SectionTitle>}
          action={<Button size="small" onClick={() => navigate('/devices')}>Devices <ArrowRight size={14} /></Button>}
        >
          <Flex gap={28} wrap="wrap" style={{ marginBottom: 4 }}>
            <Typography.Text>Enrolled: <strong>{devices.length}</strong></Typography.Text>
            <Typography.Text>Active: <strong>{activeDevices}</strong></Typography.Text>
            <Typography.Text type={staleDevices ? 'warning' : 'secondary'}>Stale (&gt;48h): <strong>{staleDevices}</strong></Typography.Text>
          </Flex>
          {staleDevices > 0 && (
            <Alert type="warning" showIcon style={{ marginTop: 8 }} message={`${staleDevices} device(s) haven't reported in over 48 hours - check they are online or the agent is running.`} />
          )}
        </Section>
      )}

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Section title="Warranties Expiring Within 30 Days" action={<Button size="small" onClick={() => navigate('/reports')}>Report <ArrowRight size={14} /></Button>}>
            <List
              dataSource={data.expiringWarranties || []}
              locale={{ emptyText: <ListEmpty>No upcoming warranty expirations.</ListEmpty> }}
              renderItem={(a) => {
                const daysLeft = Math.ceil((new Date(a.warrantyEnd).getTime() - now) / 86400000);
                return (
                  <List.Item style={{ cursor: 'pointer' }} onClick={() => navigate(`/assets?inspect=${a.id}`)}>
                    <List.Item.Meta
                      title={<span style={{ fontWeight: 600, fontSize: 14 }}>{a.assetCode} - {a.name}</span>}
                      description={`Expires: ${fmtDate(a.warrantyEnd)}`}
                    />
                    <Flex gap={8} align="center">
                      <Tag color={daysLeft < 0 ? 'error' : 'warning'} bordered>{daysLeft < 0 ? 'Expired' : `${daysLeft}d left`}</Tag>
                      <StatusChip status={a.status} />
                    </Flex>
                  </List.Item>
                );
              }}
            />
          </Section>
        </Col>

        <Col xs={24} lg={12}>
          <Section title="Overdue Work Orders" action={<Button size="small" onClick={() => navigate('/work-orders')}>Work Orders <ArrowRight size={14} /></Button>}>
            <List
              dataSource={data.overdueWorkOrders || []}
              locale={{ emptyText: <ListEmpty>No overdue work orders.</ListEmpty> }}
              renderItem={(wo) => (
                <List.Item style={{ cursor: 'pointer' }} onClick={() => navigate('/work-orders')}>
                  <List.Item.Meta
                    title={<span style={{ fontWeight: 600, fontSize: 14 }}>{wo.asset?.assetCode || ''} - {wo.title}</span>}
                    description={`Due: ${fmtDate(wo.dueDate)}`}
                  />
                  <Tag color="error" bordered>{wo.priority || wo.status}</Tag>
                </List.Item>
              )}
            />
          </Section>
        </Col>

        <Col xs={24} lg={12}>
          <Section title="PM Plans Due (30 Days)" action={<Button size="small" onClick={() => navigate('/work-orders')}>Plans <ArrowRight size={14} /></Button>}>
            <List
              dataSource={data.dueMaintenancePlans || []}
              locale={{ emptyText: <ListEmpty>No maintenance plans due soon.</ListEmpty> }}
              renderItem={(p) => (
                <List.Item style={{ cursor: 'pointer' }} onClick={() => navigate('/work-orders')}>
                  <List.Item.Meta
                    title={<span style={{ fontWeight: 600, fontSize: 14 }}>{p.asset?.assetCode || ''} - {p.name}</span>}
                    description={`Next due: ${fmtDate(p.nextDueAt)} • every ${p.frequencyDays}d`}
                  />
                  <Tag color="warning" bordered>Due</Tag>
                </List.Item>
              )}
            />
          </Section>
        </Col>

        <Col xs={24} lg={12}>
          <Section title="Recent Activity" action={<Button size="small" onClick={() => navigate('/audit-log')}>Full Log <ArrowRight size={14} /></Button>}>
            <List
              dataSource={data.recentAudits || []}
              locale={{ emptyText: <ListEmpty>No recent activity recorded.</ListEmpty> }}
              renderItem={(log) => (
                <List.Item>
                  <List.Item.Meta
                    title={<span style={{ fontWeight: 500, fontSize: 13 }}>{log.summary}</span>}
                    description={<span style={{ fontSize: 12 }}>{log.actor?.name || 'System'} • {fmtDateTime(log.createdAt)}</span>}
                  />
                </List.Item>
              )}
            />
          </Section>
        </Col>
      </Row>
    </Flex>
  );
}
