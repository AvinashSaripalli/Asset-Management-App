import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Card, Divider, Flex, Grid, Input, Tag, Typography } from 'antd';
import { Shield, ShieldCheck, Users, BarChart3, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DEMO_ENABLED = import.meta.env.DEV;

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'avinashs@knadvisors.pro', pass: 'Admin@123' },
  { label: 'IT Lead', email: 'itsupport@knadvisors.pro', pass: 'It@12345' },
  { label: 'HR', email: 'avinashsaripalli2000@gmail.com', pass: 'Hr@12345' },
  { label: 'Finance', email: 'princeavinash2000@gmail.com', pass: 'Finance@123' },
  { label: 'Manager', email: 'sathishm@knadvisors.pro', pass: 'Manager@123' },
];

const HIGHLIGHTS = [
  { icon: ShieldCheck, title: 'Immutable audit trail', text: 'Every custody move and approval is hash-chained and verifiable.' },
  { icon: Users, title: 'Custody that follows people', text: 'Issue, return and exit clearance with manager and HR sign-off.' },
  { icon: BarChart3, title: 'Finance-ready reporting', text: 'Depreciation, book value and disposal evidence in one place.' },
];

function LogoMark({ size = 38, fontSize = 14 }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: 11,
        background: 'linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%)',
        color: '#fff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 800,
        fontSize,
        flexShrink: 0,
      }}
    >
      AF
    </div>
  );
}

export default function LoginPage() {
  const { login, verifyMfa } = useAuth();
  const navigate = useNavigate();
  const screens = Grid.useBreakpoint();
  const isMobile = screens.md === false;
  const [email, setEmail] = useState(DEMO_ENABLED ? 'avinashs@knadvisors.pro' : '');
  const [password, setPassword] = useState(DEMO_ENABLED ? 'Admin@123' : '');
  const [code, setCode] = useState('');
  const [step, setStep] = useState('credentials');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const result = await login(email, password);
      if (result?.mfaRequired) {
        setStep('mfa');
      } else {
        navigate('/');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await verifyMfa(code);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Verification failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', background: '#F8FAFC' }}>
      {/* Brand panel */}
      {!isMobile && (
      <div
        style={{
          flex: 1.1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: 'linear-gradient(160deg, #0F172A 0%, #1E1B4B 55%, #312E81 100%)',
          color: '#fff',
          padding: '56px',
          position: 'relative',
          overflow: 'hidden',
        }}
        className="login-brand-panel"
      >
        <div
          style={{
            position: 'absolute',
            width: 420,
            height: 420,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(99,102,241,0.35) 0%, rgba(99,102,241,0) 70%)',
            top: -140,
            right: -120,
            pointerEvents: 'none',
          }}
        />
        <div
          style={{
            position: 'absolute',
            width: 360,
            height: 360,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(139,92,246,0.25) 0%, rgba(139,92,246,0) 70%)',
            bottom: -120,
            left: -100,
            pointerEvents: 'none',
          }}
        />

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, position: 'relative' }}>
          <LogoMark />
          <div>
            <div style={{ fontWeight: 800, lineHeight: 1.2 }}>AssetFlow</div>
            <div style={{ fontSize: 12, color: 'rgba(226,232,240,0.7)' }}>Enterprise Asset Management</div>
          </div>
        </div>

        <div style={{ position: 'relative', maxWidth: 520 }}>
          <div style={{ fontWeight: 800, fontSize: 32, lineHeight: 1.15, letterSpacing: '-0.03em', marginBottom: 16 }}>
            Every asset, every custodian, one clear chain of custody.
          </div>
          <div style={{ color: 'rgba(226,232,240,0.75)', marginBottom: 32, fontSize: 15, lineHeight: 1.7 }}>
            Procure, issue, repair, return and dispose with policy-driven approvals and a tamper-evident audit trail.
          </div>
          <Flex vertical gap={18}>
            {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
              <Flex key={title} gap={12}>
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 8,
                    flexShrink: 0,
                    background: 'rgba(99,102,241,0.18)',
                    border: '1px solid rgba(129,140,248,0.35)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon size={17} color="#A5B4FC" />
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{title}</div>
                  <div style={{ fontSize: 12, color: 'rgba(226,232,240,0.65)', lineHeight: 1.5 }}>{text}</div>
                </div>
              </Flex>
            ))}
          </Flex>
        </div>

        <div style={{ fontSize: 12, color: 'rgba(226,232,240,0.5)', position: 'relative' }}>
          Multi-tenant · Role-based access · Hash-chained audit
        </div>
      </div>
      )}

      {/* Sign-in panel */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
        }}
      >
        <div style={{ width: '100%', maxWidth: 420 }}>
          <div style={{ display: isMobile ? 'flex' : 'none', alignItems: 'center', gap: 12, marginBottom: 24 }}>
            <LogoMark />
            <div>
              <div style={{ fontWeight: 800, lineHeight: 1.2 }}>AssetFlow</div>
              <div style={{ fontSize: 12, color: '#475569' }}>Enterprise Asset Management</div>
            </div>
          </div>

          <Card
            styles={{ body: { padding: 32 } }}
            style={{ borderRadius: 20, border: '1px solid #EEF1F6', boxShadow: '0 24px 60px rgba(15, 23, 42, 0.10)' }}
          >
            <Flex align="center" gap={10} style={{ marginBottom: 4 }}>
              <Shield size={20} color="#4F46E5" />
              <Typography.Title level={4} style={{ margin: 0 }}>
                {step === 'mfa' ? 'Two-factor verification' : 'Welcome back'}
              </Typography.Title>
            </Flex>
            <Typography.Text type="secondary">
              {step === 'mfa'
                ? 'Enter the 6-digit code from your authenticator app, or a recovery code.'
                : 'Sign in with your corporate account to continue.'}
            </Typography.Text>

            <div style={{ height: 20 }} />

            {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}

            <form onSubmit={step === 'mfa' ? handleVerify : handleSubmit}>
              <Flex vertical gap={16}>
                {step === 'mfa' ? (
                  <>
                    <Input
                      size="large"
                      placeholder="123456 or ABCD-EFGH"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      autoFocus
                      required
                    />
                    <Button type="primary" htmlType="submit" size="large" block loading={submitting}>
                      Verify &amp; Sign In
                    </Button>
                    <Button
                      type="text"
                      disabled={submitting}
                      onClick={() => {
                        setStep('credentials');
                        setCode('');
                        setError('');
                      }}
                    >
                      Back
                    </Button>
                  </>
                ) : (
                  <>
                    <Input
                      size="large"
                      type="email"
                      placeholder="Corporate Email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="username"
                      autoFocus
                      required
                    />
                    <Input.Password
                      size="large"
                      placeholder="Password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                      required
                    />
                    <Button type="primary" htmlType="submit" size="large" block loading={submitting}>
                      Sign In
                    </Button>
                  </>
                )}
              </Flex>
            </form>

            {DEMO_ENABLED && (
              <>
                <Divider style={{ margin: '24px 0', fontSize: 11, color: '#64748B' }}>QUICK FILL OPERATORS</Divider>
                <Flex wrap gap={8} justify="center">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <Tag
                      key={acc.label}
                      color="processing"
                      style={{ cursor: 'pointer', marginInlineEnd: 0 }}
                      onClick={() => {
                        setEmail(acc.email);
                        setPassword(acc.pass);
                      }}
                    >
                      {acc.label}
                    </Tag>
                  ))}
                </Flex>
              </>
            )}
          </Card>

          <Flex align="center" justify="center" gap={6} style={{ marginTop: 20, color: '#475569', fontSize: 12 }}>
            <CheckCircle2 size={13} /> Protected by session hardening, CSRF and MFA
          </Flex>
        </div>
      </div>
    </div>
  );
}
