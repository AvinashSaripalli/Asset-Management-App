import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import QRCode from 'qrcode';
import { Alert, Button, Col, Divider, Flex, Input, List, Row, Tag, Typography, message } from 'antd';
import { KeyRound, Laptop, MonitorSmartphone, ShieldCheck, Smartphone } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PageHeader, Section, StatCard, StatGrid } from '../components/ui';

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString();
}

export default function AccountSecurityPage() {
  const { user, refreshMe } = useAuth();
  const queryClient = useQueryClient();
  const [setup, setSetup] = useState(null);
  const [setupCode, setSetupCode] = useState('');
  const [disableForm, setDisableForm] = useState({ password: '', code: '' });
  const [regeneratePassword, setRegeneratePassword] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [errMsg, setErrMsg] = useState('');

  const toast = (text) => message.success(text);

  const { data: sessions = [] } = useQuery({
    queryKey: ['sessions'],
    queryFn: async () => (await api.get('/auth/sessions')).data.sessions,
  });

  const startSetup = useMutation({
    mutationFn: () => api.post('/auth/mfa/setup'),
    onSuccess: async ({ data }) => {
      const qr = await QRCode.toDataURL(data.otpauthUrl, { width: 220, margin: 1 });
      setSetup({ ...data, qr });
      setSetupCode('');
      setErrMsg('');
    },
    onError: (err) => setErrMsg(err.response?.data?.message || 'Failed to start MFA setup'),
  });

  const enableMfa = useMutation({
    mutationFn: (code) => api.post('/auth/mfa/enable', { code }),
    onSuccess: async ({ data }) => {
      setRecoveryCodes(data.recoveryCodes || []);
      setSetup(null);
      setSetupCode('');
      setErrMsg('');
      toast('Multi-factor authentication enabled');
      await refreshMe();
    },
    onError: (err) => setErrMsg(err.response?.data?.message || 'Failed to enable MFA'),
  });

  const disableMfa = useMutation({
    mutationFn: (payload) => api.post('/auth/mfa/disable', payload),
    onSuccess: async () => {
      setDisableForm({ password: '', code: '' });
      setErrMsg('');
      toast('Multi-factor authentication disabled');
      await refreshMe();
    },
    onError: (err) => setErrMsg(err.response?.data?.message || 'Failed to disable MFA'),
  });

  const regenerateCodes = useMutation({
    mutationFn: (password) => api.post('/auth/mfa/recovery-codes', { password }),
    onSuccess: ({ data }) => {
      setRecoveryCodes(data.recoveryCodes || []);
      setRegeneratePassword('');
      setErrMsg('');
      toast('Recovery codes regenerated');
    },
    onError: (err) => setErrMsg(err.response?.data?.message || 'Failed to regenerate recovery codes'),
  });

  const revokeSession = useMutation({
    mutationFn: (id) => api.delete(`/auth/sessions/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      toast('Session revoked');
    },
    onError: (err) => setErrMsg(err.response?.data?.message || 'Failed to revoke session'),
  });

  const revokeOthers = useMutation({
    mutationFn: () => api.post('/auth/sessions/revoke-all'),
    onSuccess: ({ data }) => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      toast(`${data.revoked} other session(s) revoked`);
    },
    onError: (err) => setErrMsg(err.response?.data?.message || 'Failed to revoke sessions'),
  });

  return (
    <Flex vertical gap={20}>
      <PageHeader eyebrow="Security" title="Account Security" subtitle="Multi-factor authentication and active sign-in sessions" />

      {errMsg && <Alert type="error" showIcon closable message={errMsg} onClose={() => setErrMsg('')} />}

      <StatGrid min={200}>
        <StatCard
          icon={ShieldCheck}
          label="Multi-factor auth"
          value={user?.mfaEnabled ? 'Enabled' : 'Off'}
          sub={user?.mfaEnabled ? 'Authenticator app active' : 'Add a second factor'}
          color={user?.mfaEnabled ? '#059669' : '#D97706'}
        />
        <StatCard
          icon={MonitorSmartphone}
          label="Active sessions"
          value={String(sessions.length)}
          sub={`${sessions.filter((s) => !s.current).length} other device(s)`}
          color="#0891B2"
        />
        <StatCard
          icon={KeyRound}
          label="Sign-in security"
          value={user?.mfaEnabled ? 'Strong' : 'Basic'}
          sub={user?.mfaEnabled ? 'Password + second factor' : 'Password only'}
          color={user?.mfaEnabled ? '#4F46E5' : '#DC2626'}
        />
      </StatGrid>

      <Row gutter={[20, 20]}>
        <Col xs={24} md={12}>
          <Section
            icon={ShieldCheck}
            title="Multi-factor authentication"
            action={<Tag color={user?.mfaEnabled ? 'success' : 'default'}>{user?.mfaEnabled ? 'Enabled' : 'Disabled'}</Tag>}
          >
            {!setup && (
              <Flex
                gap={12}
                align="flex-start"
                style={{
                  padding: '12px 14px',
                  borderRadius: 12,
                  marginBottom: 16,
                  background: user?.mfaEnabled ? '#ECFDF5' : '#FFFBEB',
                  border: `1px solid ${user?.mfaEnabled ? '#A7F3D0' : '#FDE68A'}`,
                }}
              >
                <ShieldCheck size={18} color={user?.mfaEnabled ? '#059669' : '#D97706'} style={{ marginTop: 1 }} />
                <div>
                  <Typography.Text strong style={{ display: 'block', fontSize: 13 }}>
                    {user?.mfaEnabled ? 'Your account is protected with MFA' : 'Your account has no second factor'}
                  </Typography.Text>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {user?.mfaEnabled
                      ? 'Sign-ins require your password and a code from your authenticator app.'
                      : 'Enable MFA to stay protected even if your password is compromised.'}
                  </Typography.Text>
                </div>
              </Flex>
            )}
            {recoveryCodes.length > 0 && (
              <Alert
                type="warning"
                showIcon
                style={{ marginBottom: 16 }}
                message="Save these recovery codes now. They will not be shown again."
                description={
                  <Flex vertical gap={8}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 4, fontFamily: 'monospace', fontSize: 13 }}>
                      {recoveryCodes.map((code) => (
                        <span
                          key={code}
                          style={{ padding: '4px 8px', borderRadius: 8, background: '#FFFFFF', border: '1px solid #FDE68A', fontFamily: 'ui-monospace, monospace' }}
                        >
                          {code}
                        </span>
                      ))}
                    </div>
                    <Button size="small" onClick={() => setRecoveryCodes([])} style={{ alignSelf: 'flex-start' }}>
                      I have saved these codes
                    </Button>
                  </Flex>
                }
              />
            )}

            {user?.mfaEnabled ? (
              <Flex vertical gap={16}>
                <Typography.Text type="secondary">
                  Authenticator codes are required at sign-in. To turn MFA off, confirm your password and a current code.
                </Typography.Text>
                <Flex gap={8} wrap="wrap">
                  <Input.Password
                    placeholder="Password"
                    value={disableForm.password}
                    onChange={(e) => setDisableForm({ ...disableForm, password: e.target.value })}
                    style={{ flex: 1, minWidth: 140 }}
                  />
                  <Input
                    placeholder="Code or recovery code"
                    value={disableForm.code}
                    onChange={(e) => setDisableForm({ ...disableForm, code: e.target.value })}
                    style={{ flex: 1, minWidth: 160 }}
                  />
                </Flex>
                <Button
                  danger
                  disabled={!disableForm.password || !disableForm.code || disableMfa.isPending}
                  onClick={() => disableMfa.mutate(disableForm)}
                >
                  Disable MFA
                </Button>

                <Divider style={{ margin: '4px 0' }} />
                <Typography.Text strong>Regenerate recovery codes</Typography.Text>
                <Flex gap={8}>
                  <Input.Password
                    placeholder="Password"
                    value={regeneratePassword}
                    onChange={(e) => setRegeneratePassword(e.target.value)}
                    style={{ flex: 1 }}
                  />
                  <Button
                    disabled={!regeneratePassword || regenerateCodes.isPending}
                    onClick={() => regenerateCodes.mutate(regeneratePassword)}
                  >
                    Regenerate
                  </Button>
                </Flex>
              </Flex>
            ) : setup ? (
              <Flex vertical gap={16} align="flex-start">
                <Typography.Text>
                  Scan this QR code with Google Authenticator, Microsoft Authenticator, or any TOTP app.
                </Typography.Text>
                <img src={setup.qr} alt="MFA QR code" width={220} height={220} />
                <Typography.Text type="secondary" style={{ fontSize: 12, wordBreak: 'break-all' }}>
                  Manual entry key: {setup.secret}
                </Typography.Text>
                <Input
                  placeholder="6-digit code"
                  value={setupCode}
                  onChange={(e) => setSetupCode(e.target.value)}
                  style={{ maxWidth: 220 }}
                />
                <Flex gap={8}>
                  <Button
                    type="primary"
                    disabled={setupCode.length < 6 || enableMfa.isPending}
                    onClick={() => enableMfa.mutate(setupCode)}
                  >
                    Enable MFA
                  </Button>
                  <Button
                    onClick={() => {
                      setSetup(null);
                      setSetupCode('');
                    }}
                  >
                    Cancel
                  </Button>
                </Flex>
              </Flex>
            ) : (
              <Flex vertical gap={12} align="flex-start">
                <Typography.Text type="secondary">
                  Add a second factor to protect your account even if your password is compromised.
                </Typography.Text>
                <Button type="primary" loading={startSetup.isPending} onClick={() => startSetup.mutate()}>
                  {startSetup.isPending ? 'Preparing...' : 'Set up MFA'}
                </Button>
              </Flex>
            )}
          </Section>
        </Col>

        <Col xs={24} md={12}>
          <Section
            icon={MonitorSmartphone}
            title="Active sessions"
            action={
              <Button
                size="small"
                onClick={() => revokeOthers.mutate()}
                disabled={sessions.filter((s) => !s.current).length === 0 || revokeOthers.isPending}
              >
                Revoke others
              </Button>
            }
          >
            <List
              dataSource={sessions}
              locale={{ emptyText: <Typography.Text type="secondary">No active sessions found.</Typography.Text> }}
              renderItem={(session) => {
                const DeviceIcon = /mobile|android|iphone|ipad/i.test(session.userAgent || '') ? Smartphone : Laptop;
                return (
                  <List.Item
                    key={session.id}
                    actions={
                      session.current
                        ? undefined
                        : [
                            <Typography.Link
                              key="revoke"
                              type="danger"
                              onClick={() => !revokeSession.isPending && revokeSession.mutate(session.id)}
                            >
                              Revoke
                            </Typography.Link>,
                          ]
                    }
                  >
                    <List.Item.Meta
                      avatar={
                        <div
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 10,
                            background: session.current ? '#EEF2FF' : '#F1F5F9',
                            color: session.current ? '#4F46E5' : '#64748B',
                            display: 'grid',
                            placeItems: 'center',
                          }}
                        >
                          <DeviceIcon size={16} />
                        </div>
                      }
                      title={
                        <Flex gap={8} align="center">
                          <Typography.Text strong>{session.userAgent || 'Unknown device'}</Typography.Text>
                          {session.current && <Tag color="blue">This device</Tag>}
                        </Flex>
                      }
                      description={
                        <span style={{ fontSize: 12 }}>
                          {`${session.ipAddress || 'unknown IP'} · Signed in ${formatDate(session.createdAt)} · Last active ${formatDate(session.lastUsedAt)}`}
                        </span>
                      }
                    />
                  </List.Item>
                );
              }}
            />
          </Section>
        </Col>
      </Row>
    </Flex>
  );
}
