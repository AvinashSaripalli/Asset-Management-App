import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Card, CardContent, Typography, TextField, Button, Alert, Chip, Divider, Stack } from '@mui/material';
import { Shield, ShieldCheck, Users, BarChart3, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DEMO_ENABLED = import.meta.env.DEV;

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@example.com', pass: 'Admin@123' },
  { label: 'IT Lead', email: 'it@example.com', pass: 'It@12345' },
  { label: 'HR', email: 'hr@example.com', pass: 'Hr@12345' },
  { label: 'Finance', email: 'finance@example.com', pass: 'Finance@123' },
  { label: 'Manager', email: 'manager@example.com', pass: 'Manager@123' },
];

const HIGHLIGHTS = [
  { icon: ShieldCheck, title: 'Immutable audit trail', text: 'Every custody move and approval is hash-chained and verifiable.' },
  { icon: Users, title: 'Custody that follows people', text: 'Issue, return and exit clearance with manager and HR sign-off.' },
  { icon: BarChart3, title: 'Finance-ready reporting', text: 'Depreciation, book value and disposal evidence in one place.' },
];

export default function LoginPage() {
  const { login, verifyMfa } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState(DEMO_ENABLED ? 'admin@example.com' : '');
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
    <Box sx={{ minHeight: '100vh', display: 'flex', bgcolor: 'background.default' }}>
      {/* Brand panel */}
      <Box
        sx={{
          flex: 1.1,
          display: { xs: 'none', md: 'flex' },
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: 'linear-gradient(160deg, #0F172A 0%, #1E1B4B 55%, #312E81 100%)',
          color: '#fff',
          p: { md: 5, lg: 7 },
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <Box
          sx={{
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
        <Box
          sx={{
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

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, position: 'relative' }}>
          <Box
            sx={{
              width: 38,
              height: 38,
              borderRadius: 2,
              background: 'linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: 14,
              boxShadow: '0 8px 20px rgba(99,102,241,0.4)',
            }}
          >
            AF
          </Box>
          <Box>
            <Typography sx={{ fontWeight: 800, lineHeight: 1.2 }}>AssetFlow</Typography>
            <Typography variant="caption" sx={{ color: 'rgba(226,232,240,0.7)' }}>
              Enterprise Asset Management
            </Typography>
          </Box>
        </Box>

        <Box sx={{ position: 'relative', maxWidth: 520 }}>
          <Typography variant="h3" sx={{ mb: 2 }}>
            Every asset, every custodian, one clear chain of custody.
          </Typography>
          <Typography sx={{ color: 'rgba(226,232,240,0.75)', mb: 4, fontSize: '0.95rem', lineHeight: 1.7 }}>
            Procure, issue, repair, return and dispose with policy-driven approvals and a tamper-evident audit trail.
          </Typography>
          <Stack spacing={2.25}>
            {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
              <Box key={title} sx={{ display: 'flex', gap: 1.5 }}>
                <Box
                  sx={{
                    width: 34,
                    height: 34,
                    borderRadius: 2,
                    flexShrink: 0,
                    bgcolor: 'rgba(99,102,241,0.18)',
                    border: '1px solid rgba(129,140,248,0.35)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon size={17} color="#A5B4FC" />
                </Box>
                <Box>
                  <Typography sx={{ fontWeight: 700, fontSize: '0.9rem' }}>{title}</Typography>
                  <Typography variant="caption" sx={{ color: 'rgba(226,232,240,0.65)', lineHeight: 1.5 }}>
                    {text}
                  </Typography>
                </Box>
              </Box>
            ))}
          </Stack>
        </Box>

        <Typography variant="caption" sx={{ color: 'rgba(226,232,240,0.5)', position: 'relative' }}>
          Multi-tenant · Role-based access · Hash-chained audit
        </Typography>
      </Box>

      {/* Sign-in panel */}
      <Box
        sx={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: { xs: 2, sm: 4 },
        }}
      >
        <Box sx={{ width: '100%', maxWidth: 420 }}>
          <Box sx={{ display: { xs: 'flex', md: 'none' }, alignItems: 'center', gap: 1.5, mb: 3 }}>
            <Box
              sx={{
                width: 38,
                height: 38,
                borderRadius: 2,
                background: 'linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: 14,
              }}
            >
              AF
            </Box>
            <Box>
              <Typography sx={{ fontWeight: 800, lineHeight: 1.2 }}>AssetFlow</Typography>
              <Typography variant="caption" color="text.secondary">
                Enterprise Asset Management
              </Typography>
            </Box>
          </Box>

          <Card>
            <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 0.5 }}>
                <Shield size={20} color="#4F46E5" />
                <Typography variant="h5">{step === 'mfa' ? 'Two-factor verification' : 'Welcome back'}</Typography>
              </Box>
              <Typography variant="body2" sx={{ mb: 3 }}>
                {step === 'mfa'
                  ? 'Enter the 6-digit code from your authenticator app, or a recovery code.'
                  : 'Sign in with your corporate account to continue.'}
              </Typography>

              {error && (
                <Alert severity="error" sx={{ mb: 2 }}>
                  {error}
                </Alert>
              )}

              <Box
                component="form"
                onSubmit={step === 'mfa' ? handleVerify : handleSubmit}
                sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
              >
                {step === 'mfa' ? (
                  <>
                    <TextField
                      label="Verification code"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="123456 or ABCD-EFGH"
                      autoFocus
                      required
                      fullWidth
                    />
                    <Button type="submit" variant="contained" size="large" disabled={submitting} fullWidth>
                      {submitting ? 'Verifying...' : 'Verify & Sign In'}
                    </Button>
                    <Button
                      type="button"
                      variant="text"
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
                    <TextField
                      label="Corporate Email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      fullWidth
                    />
                    <TextField
                      label="Password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      fullWidth
                    />
                    <Button type="submit" variant="contained" size="large" disabled={submitting} fullWidth>
                      {submitting ? 'Signing in...' : 'Sign In'}
                    </Button>
                  </>
                )}
              </Box>

              {DEMO_ENABLED && (
                <>
                  <Divider sx={{ my: 3 }}>
                    <Typography variant="caption" color="text.secondary">
                      QUICK FILL OPERATORS
                    </Typography>
                  </Divider>

                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, justifyContent: 'center' }}>
                    {DEMO_ACCOUNTS.map((acc) => (
                      <Chip
                        key={acc.label}
                        label={acc.label}
                        variant="outlined"
                        size="small"
                        clickable
                        onClick={() => {
                          setEmail(acc.email);
                          setPassword(acc.pass);
                        }}
                      />
                    ))}
                  </Box>
                </>
              )}
            </CardContent>
          </Card>

          <Typography variant="caption" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.75, mt: 2.5, color: 'text.secondary' }}>
            <CheckCircle2 size={13} /> Protected by session hardening, CSRF and MFA
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}
