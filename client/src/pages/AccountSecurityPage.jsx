import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import QRCode from 'qrcode';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid2 as Grid,
  TextField,
  Button,
  List,
  ListItem,
  ListItemText,
  Chip,
  Stack,
  Alert,
  Snackbar,
  Divider,
} from '@mui/material';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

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
  const [toastMsg, setToastMsg] = useState('');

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
      setToastMsg('Multi-factor authentication enabled');
      await refreshMe();
    },
    onError: (err) => setErrMsg(err.response?.data?.message || 'Failed to enable MFA'),
  });

  const disableMfa = useMutation({
    mutationFn: (payload) => api.post('/auth/mfa/disable', payload),
    onSuccess: async () => {
      setDisableForm({ password: '', code: '' });
      setErrMsg('');
      setToastMsg('Multi-factor authentication disabled');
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
      setToastMsg('Recovery codes regenerated');
    },
    onError: (err) => setErrMsg(err.response?.data?.message || 'Failed to regenerate recovery codes'),
  });

  const revokeSession = useMutation({
    mutationFn: (id) => api.delete(`/auth/sessions/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      setToastMsg('Session revoked');
    },
    onError: (err) => setErrMsg(err.response?.data?.message || 'Failed to revoke session'),
  });

  const revokeOthers = useMutation({
    mutationFn: () => api.post('/auth/sessions/revoke-all'),
    onSuccess: ({ data }) => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      setToastMsg(`${data.revoked} other session(s) revoked`);
    },
    onError: (err) => setErrMsg(err.response?.data?.message || 'Failed to revoke sessions'),
  });

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h4">Account Security</Typography>
        <Typography variant="body2">Multi-factor authentication and active sign-in sessions</Typography>
      </Box>

      {errMsg && (
        <Alert severity="error" onClose={() => setErrMsg('')}>
          {errMsg}
        </Alert>
      )}

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card>
            <CardContent sx={{ p: 2.5 }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
                <Typography variant="h6">Multi-Factor Authentication</Typography>
                <Chip
                  size="small"
                  color={user?.mfaEnabled ? 'success' : 'default'}
                  label={user?.mfaEnabled ? 'Enabled' : 'Disabled'}
                />
              </Stack>

              {recoveryCodes.length > 0 && (
                <Alert severity="warning" sx={{ mb: 2 }}>
                  <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    Save these recovery codes now. They will not be shown again.
                  </Typography>
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                      gap: 0.5,
                      fontFamily: 'monospace',
                      fontSize: 13,
                      mb: 1,
                    }}
                  >
                    {recoveryCodes.map((code) => (
                      <span key={code}>{code}</span>
                    ))}
                  </Box>
                  <Button size="small" onClick={() => setRecoveryCodes([])}>
                    I have saved these codes
                  </Button>
                </Alert>
              )}

              {user?.mfaEnabled ? (
                <Stack spacing={2}>
                  <Typography variant="body2" color="text.secondary">
                    Authenticator codes are required at sign-in. To turn MFA off, confirm your password and a current
                    code.
                  </Typography>
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                    <TextField
                      label="Password"
                      type="password"
                      value={disableForm.password}
                      onChange={(e) => setDisableForm({ ...disableForm, password: e.target.value })}
                      size="small"
                      fullWidth
                    />
                    <TextField
                      label="Code or recovery code"
                      value={disableForm.code}
                      onChange={(e) => setDisableForm({ ...disableForm, code: e.target.value })}
                      size="small"
                      fullWidth
                    />
                  </Stack>
                  <Button
                    variant="outlined"
                    color="error"
                    disabled={!disableForm.password || !disableForm.code || disableMfa.isPending}
                    onClick={() => disableMfa.mutate(disableForm)}
                  >
                    Disable MFA
                  </Button>

                  <Divider />
                  <Typography variant="subtitle2">Regenerate recovery codes</Typography>
                  <Stack direction="row" spacing={1}>
                    <TextField
                      label="Password"
                      type="password"
                      value={regeneratePassword}
                      onChange={(e) => setRegeneratePassword(e.target.value)}
                      size="small"
                      fullWidth
                    />
                    <Button
                      variant="outlined"
                      disabled={!regeneratePassword || regenerateCodes.isPending}
                      onClick={() => regenerateCodes.mutate(regeneratePassword)}
                      sx={{ whiteSpace: 'nowrap' }}
                    >
                      Regenerate
                    </Button>
                  </Stack>
                </Stack>
              ) : setup ? (
                <Stack spacing={2} alignItems="flex-start">
                  <Typography variant="body2">
                    Scan this QR code with Google Authenticator, Microsoft Authenticator, or any TOTP app.
                  </Typography>
                  <Box component="img" src={setup.qr} alt="MFA QR code" sx={{ width: 220, height: 220 }} />
                  <Typography variant="caption" color="text.secondary" sx={{ wordBreak: 'break-all' }}>
                    Manual entry key: {setup.secret}
                  </Typography>
                  <TextField
                    label="6-digit code"
                    value={setupCode}
                    onChange={(e) => setSetupCode(e.target.value)}
                    size="small"
                    fullWidth
                  />
                  <Stack direction="row" spacing={1}>
                    <Button
                      variant="contained"
                      disabled={setupCode.length < 6 || enableMfa.isPending}
                      onClick={() => enableMfa.mutate(setupCode)}
                    >
                      Enable MFA
                    </Button>
                    <Button
                      variant="text"
                      onClick={() => {
                        setSetup(null);
                        setSetupCode('');
                      }}
                    >
                      Cancel
                    </Button>
                  </Stack>
                </Stack>
              ) : (
                <Stack spacing={1.5} alignItems="flex-start">
                  <Typography variant="body2" color="text.secondary">
                    Add a second factor to protect your account even if your password is compromised.
                  </Typography>
                  <Button variant="contained" disabled={startSetup.isPending} onClick={() => startSetup.mutate()}>
                    {startSetup.isPending ? 'Preparing...' : 'Set up MFA'}
                  </Button>
                </Stack>
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Card>
            <CardContent sx={{ p: 2.5 }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
                <Typography variant="h6">Active Sessions</Typography>
                <Button
                  size="small"
                  onClick={() => revokeOthers.mutate()}
                  disabled={sessions.filter((s) => !s.current).length === 0 || revokeOthers.isPending}
                >
                  Revoke others
                </Button>
              </Stack>
              <List disablePadding>
                {sessions.map((session) => (
                  <ListItem key={session.id} disableGutters divider alignItems="flex-start">
                    <ListItemText
                      primary={
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                            {session.userAgent || 'Unknown device'}
                          </Typography>
                          {session.current && <Chip size="small" label="This device" color="primary" />}
                        </Stack>
                      }
                      secondary={`${session.ipAddress || 'unknown IP'} · Signed in ${formatDate(session.createdAt)} · Last active ${formatDate(session.lastUsedAt)}`}
                      secondaryTypographyProps={{ fontSize: 12 }}
                    />
                    {!session.current && (
                      <Button
                        size="small"
                        color="error"
                        disabled={revokeSession.isPending}
                        onClick={() => revokeSession.mutate(session.id)}
                      >
                        Revoke
                      </Button>
                    )}
                  </ListItem>
                ))}
                {sessions.length === 0 && (
                  <Typography variant="body2" color="text.secondary">
                    No active sessions found.
                  </Typography>
                )}
              </List>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Snackbar open={Boolean(toastMsg)} autoHideDuration={3000} onClose={() => setToastMsg('')}>
        <Alert severity="success" onClose={() => setToastMsg('')}>
          {toastMsg}
        </Alert>
      </Snackbar>
    </Box>
  );
}
