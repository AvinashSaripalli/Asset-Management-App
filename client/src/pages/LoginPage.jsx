import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Card, CardContent, Typography, TextField, Button, Alert, Chip, Divider } from '@mui/material';
import { Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DEMO_ENABLED = import.meta.env.DEV;

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@example.com', pass: 'Admin@123' },
  { label: 'IT Lead', email: 'it@example.com', pass: 'It@12345' },
  { label: 'HR', email: 'hr@example.com', pass: 'Hr@12345' },
  { label: 'Finance', email: 'finance@example.com', pass: 'Finance@123' },
  { label: 'Manager', email: 'manager@example.com', pass: 'Manager@123' },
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
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: 'background.default',
        p: 2,
      }}
    >
      <Card sx={{ maxWidth: 420, width: '100%' }}>
        <CardContent sx={{ p: 4 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3 }}>
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: 2,
                bgcolor: 'primary.main',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Shield size={20} />
            </Box>
            <Box>
              <Typography variant="h6">AssetFlow Enterprise</Typography>
              <Typography variant="body2">Sign in to manage inventory & custody</Typography>
            </Box>
          </Box>

          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          <Box component="form" onSubmit={step === 'mfa' ? handleVerify : handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {step === 'mfa' ? (
              <>
                <Alert severity="info">
                  Enter the 6-digit code from your authenticator app, or use a recovery code.
                </Alert>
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
    </Box>
  );
}
