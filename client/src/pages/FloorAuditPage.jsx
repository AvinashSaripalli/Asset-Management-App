import { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid2 as Grid,
  Button,
  TextField,
  Chip,
  Stack,
  Tabs,
  Tab,
  List,
  ListItem,
  ListItemText,
  LinearProgress,
  Alert,
  Snackbar,
} from '@mui/material';
import { MapPin, Camera, Volume2, VolumeX, CheckCircle2, Printer, ArrowLeft, History } from 'lucide-react';
import api from '../services/api';
import CameraScanDialog from '../components/audits/CameraScanDialog';

function playTone(type) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type === 'VERIFIED' ? 'sine' : type === 'MISLOCATED' ? 'triangle' : 'sawtooth';
    osc.frequency.setValueAtTime(type === 'VERIFIED' ? 880 : type === 'MISLOCATED' ? 440 : 220, ctx.currentTime);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.22);
  } catch {
    // ignore audio block
  }
}

export default function FloorAuditPage() {
  const queryClient = useQueryClient();
  const scanInputRef = useRef(null);
  const [session, setSession] = useState(null);
  const [startingId, setStartingId] = useState(null);
  const [sessionErr, setSessionErr] = useState('');
  const [scanCode, setScanCode] = useState('');
  const [audioOn, setAudioOn] = useState(true);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [tab, setTab] = useState(0);
  const [verified, setVerified] = useState([]);
  const [mislocated, setMislocated] = useState([]);
  const [missing, setMissing] = useState([]);
  const [unregistered, setUnregistered] = useState([]);
  const [remarks, setRemarks] = useState('');
  const [lastScan, setLastScan] = useState(null);
  const [completedAudit, setCompletedAudit] = useState(null);
  const [toastMsg, setToastMsg] = useState('');

  const { data: locations = [], isLoading } = useQuery({
    queryKey: ['audit-locations'],
    queryFn: async () => (await api.get('/floor-audits/locations')).data.locations,
  });

  const startSession = async (locId) => {
    try {
      setSessionErr('');
      setStartingId(locId);
      const { data } = await api.get(`/floor-audits/session/${locId}`);
      setSession({ location: data.location, expected: data.expectedAssets, history: data.history });
      setVerified([]);
      setMislocated([]);
      setUnregistered([]);
      setMissing(data.expectedAssets);
      setRemarks('');
      setLastScan(null);
      setCompletedAudit(null);
      setTab(0);
      setTimeout(() => scanInputRef.current?.focus(), 100);
    } catch (err) {
      setSessionErr(err.response?.data?.message || 'Could not start audit session');
    } finally {
      setStartingId(null);
    }
  };

  const extractCode = (raw) => {
    const trimmed = String(raw || '').trim();
    const match = trimmed.match(/inspect=([a-f0-9-]+)/i);
    if (match) {
      const found = session?.expected.find((a) => a.id === match[1]);
      return found?.assetCode || trimmed;
    }
    return trimmed;
  };

  const processScan = async (raw) => {
    if (!session) return;
    const code = extractCode(raw);
    if (!code) return;

    if (verified.some((a) => [a.assetCode, a.tagNumber, a.serialNumber].some((k) => k?.toLowerCase() === code.toLowerCase()))) {
      setToastMsg(`${code} already verified in this session`);
      return;
    }

    try {
      const { data } = await api.post('/floor-audits/verify-scan', {
        locationId: session.location.id,
        code,
      });

      if (audioOn) playTone(data.status);
      setLastScan(data);

      if (data.status === 'VERIFIED') {
        setVerified((p) => [data.asset, ...p]);
        setMissing((p) => p.filter((a) => a.id !== data.asset.id));
        setTab(0);
      } else if (data.status === 'MISLOCATED') {
        if (!mislocated.some((m) => m.asset.id === data.asset.id)) {
          setMislocated((p) => [{ asset: data.asset, currentLocation: data.currentLocation }, ...p]);
        }
        setTab(1);
      } else {
        if (!unregistered.includes(code)) {
          setUnregistered((p) => [code, ...p]);
        }
        setTab(3);
      }
    } catch (err) {
      setToastMsg(err.response?.data?.message || 'Scan verification error');
    }
    scanInputRef.current?.focus();
  };

  const reconcileMutation = useMutation({
    mutationFn: () =>
      api.post('/floor-audits/reconcile', {
        locationId: session.location.id,
        mislocatedAssetIds: mislocated.map((m) => m.asset.id),
        summary: {
          totalExpected: session.expected.length,
          verifiedCount: verified.length,
          mislocatedCount: mislocated.length,
          missingCount: missing.length,
          unregisteredCount: unregistered.length,
        },
        remarks,
      }),
    onSuccess: (res) => {
      setCompletedAudit(res.data.audit);
      queryClient.invalidateQueries({ queryKey: ['audit-locations'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
      setToastMsg(`Audit certified: ${res.data.audit.certificateNo}`);
    },
  });

  if (!session) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        <Box>
          <Typography variant="h4">Physical Floor Audits</Typography>
          <Typography variant="body2">Select a room or site location to start continuous barcode & camera reconciliation</Typography>
        </Box>

        {sessionErr && <Alert severity="error">{sessionErr}</Alert>}

        {isLoading ? (
          <Typography variant="body2">Loading locations...</Typography>
        ) : locations.length === 0 ? (
          <Card sx={{ p: 4, textAlign: 'center' }}>
            <Typography variant="body2">No locations configured yet. Add site locations in Settings first.</Typography>
          </Card>
        ) : (
          <Grid container spacing={2}>
            {locations.map((loc) => (
              <Grid size={{ xs: 12, sm: 6, md: 4 }} key={loc.id}>
                <Card sx={{ height: '100%' }}>
                  <CardContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 1.5, height: '100%' }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
                      <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', minWidth: 0 }}>
                        <MapPin size={18} color="#4F46E5" style={{ flexShrink: 0, marginTop: 3 }} />
                        <Typography variant="h6" sx={{ lineHeight: 1.3 }}>{loc.name}</Typography>
                      </Box>
                      <Chip size="small" label={`${loc.activeAssetCount} assets`} variant="outlined" sx={{ flexShrink: 0 }} />
                    </Box>
                    <Typography variant="caption" color="text.secondary">
                      {[loc.building, loc.floor, loc.city].filter(Boolean).join(' · ') || loc.code}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>
                      {loc.lastAudit
                        ? `Last audit: ${new Date(loc.lastAudit.completedAt).toLocaleDateString('en-IN')} (${loc.lastAudit.verifiedCount}/${loc.lastAudit.totalExpected})`
                        : 'Never audited'}
                    </Typography>
                    <Button variant="contained" fullWidth disabled={startingId === loc.id} onClick={() => startSession(loc.id)}>
                      {startingId === loc.id ? 'Starting...' : 'Start Floor Audit'}
                    </Button>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        )}
      </Box>
    );
  }

  const totalExp = session.expected.length;
  const pct = totalExp > 0 ? Math.min(100, Math.round((verified.length / totalExp) * 100)) : 100;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Button className="no-print" variant="outlined" size="small" startIcon={<ArrowLeft size={15} />} onClick={() => setSession(null)}>
            Rooms
          </Button>
          <Box>
            <Typography variant="h5">{session.location.name}</Typography>
            <Typography variant="caption" color="text.secondary">
              {verified.length} of {totalExp} expected assets verified ({pct}%)
            </Typography>
          </Box>
        </Box>
        <Stack direction="row" spacing={1} className="no-print">
          <Button variant="outlined" size="small" startIcon={audioOn ? <Volume2 size={15} /> : <VolumeX size={15} />} onClick={() => setAudioOn(!audioOn)}>
            {audioOn ? 'Sound On' : 'Muted'}
          </Button>
          <Button variant="outlined" size="small" startIcon={<Camera size={15} />} onClick={() => setCameraOpen(true)}>
            Camera Scan
          </Button>
        </Stack>
      </Box>

      <LinearProgress variant="determinate" value={pct} sx={{ height: 8, borderRadius: 4 }} />

      {/* Fast Scan Input Bar */}
      <Card className="no-print" sx={{ p: 2.5, bgcolor: '#0F172A', color: '#FFFFFF' }}>
        <Box
          component="form"
          onSubmit={(e) => {
            e.preventDefault();
            const val = scanCode;
            setScanCode('');
            processScan(val);
          }}
          sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}
        >
          <TextField
            inputRef={scanInputRef}
            placeholder="Scan barcode / QR or type Asset Code (e.g. KA-0001) and press Enter..."
            value={scanCode}
            onChange={(e) => setScanCode(e.target.value)}
            fullWidth
            sx={{ '& .MuiOutlinedInput-root': { bgcolor: '#FFFFFF', color: '#0F172A' } }}
          />
          <Button
            type="submit"
            variant="contained"
            color="secondary"
            disabled={!scanCode.trim()}
            sx={{
              px: 3,
              height: 40,
              flexShrink: 0,
              '&.Mui-disabled': { bgcolor: '#334155', color: '#94A3B8' },
            }}
          >
            Verify
          </Button>
        </Box>
        {lastScan && (
          <Alert
            severity={lastScan.status === 'VERIFIED' ? 'success' : lastScan.status === 'MISLOCATED' ? 'warning' : 'error'}
            sx={{ mt: 2 }}
          >
            {lastScan.message}
          </Alert>
        )}
      </Card>

      {/* Triaged Lists */}
      <Card>
        <Tabs
          value={tab}
          onChange={(_e, v) => setTab(v)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ borderBottom: '1px solid #E2E8F0', px: 2 }}
        >
          <Tab label={`Verified (${verified.length})`} />
          <Tab label={`Mislocated (${mislocated.length})`} />
          <Tab label={`Missing (${missing.length})`} />
          <Tab label={`Unregistered (${unregistered.length})`} />
        </Tabs>

        <List sx={{ maxHeight: 300, overflowY: 'auto', px: 2 }}>
          {tab === 0 &&
            (verified.length === 0 ? (
              <Typography variant="body2" sx={{ py: 3, textAlign: 'center' }}>
                No assets scanned here yet.
              </Typography>
            ) : (
              verified.map((a) => (
                <ListItem key={a.id} divider disableGutters>
                  <ListItemText primary={`${a.assetCode} · ${a.name}`} secondary={a.assignedTo?.name || 'In Stock'} />
                  <Chip size="small" label="Verified" color="success" variant="outlined" />
                </ListItem>
              ))
            ))}

          {tab === 1 &&
            (mislocated.length === 0 ? (
              <Typography variant="body2" sx={{ py: 3, textAlign: 'center' }}>
                No mislocated items found.
              </Typography>
            ) : (
              mislocated.map((m) => (
                <ListItem key={m.asset.id} divider disableGutters>
                  <ListItemText
                    primary={`${m.asset.assetCode} · ${m.asset.name}`}
                    secondary={`System says: ${m.currentLocation?.name || 'Unassigned'} (Will auto-move on finalize)`}
                  />
                  <Chip size="small" label="Will Reconcile" color="warning" variant="outlined" />
                </ListItem>
              ))
            ))}

          {tab === 2 &&
            (missing.length === 0 ? (
              <Typography variant="body2" sx={{ py: 3, textAlign: 'center' }}>
                All expected items verified!
              </Typography>
            ) : (
              missing.map((a) => (
                <ListItem key={a.id} divider disableGutters>
                  <ListItemText primary={`${a.assetCode} · ${a.name}`} secondary={`Holder: ${a.assignedTo?.name || 'In Stock'}`} />
                  <Chip size="small" label="Pending Scan" variant="outlined" />
                </ListItem>
              ))
            ))}

          {tab === 3 &&
            (unregistered.length === 0 ? (
              <Typography variant="body2" sx={{ py: 3, textAlign: 'center' }}>
                No unknown tags scanned.
              </Typography>
            ) : (
              unregistered.map((code) => (
                <ListItem key={code} divider disableGutters>
                  <ListItemText primary={code} secondary="Tag not found in organization database" />
                  <Chip size="small" label="Unregistered" color="error" variant="outlined" />
                </ListItem>
              ))
            ))}
        </List>
      </Card>

      {/* Finalize & Certify */}
      <Card sx={{ p: 2.5 }}>
        {completedAudit ? (
          <Alert
            severity="success"
            action={
              <Stack direction="row" spacing={1} className="no-print">
                <Button size="small" color="inherit" startIcon={<Printer size={14} />} onClick={() => window.print()}>
                  Print
                </Button>
                <Button size="small" color="inherit" onClick={() => startSession(session.location.id)}>
                  New Scan
                </Button>
              </Stack>
            }
          >
            Floor Audit Saved & Certified ({completedAudit.certificateNo}) · {completedAudit.verifiedCount}/{completedAudit.totalExpected} verified.
          </Alert>
        ) : (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="center" className="no-print">
            <TextField
              placeholder="Audit remarks (e.g. Monthly server room check)..."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              fullWidth
            />
            <Button
              variant="contained"
              color="success"
              startIcon={<CheckCircle2 size={16} />}
              disabled={reconcileMutation.isPending}
              onClick={() => reconcileMutation.mutate()}
              sx={{ whiteSpace: 'nowrap', px: 3 }}
            >
              {reconcileMutation.isPending ? 'Saving...' : `Finalize & Reconcile (${mislocated.length})`}
            </Button>
          </Stack>
        )}
      </Card>

      {(session.history || []).length > 0 && (
        <Card sx={{ p: 2.5 }}>
          <Typography variant="subtitle2" sx={{ mb: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
            <History size={15} /> Previous Audits for {session.location.name}
          </Typography>
          <List disablePadding>
            {session.history.map((h) => (
              <ListItem key={h.id} disableGutters divider>
                <ListItemText
                  primary={`${h.certificateNo} · ${h.verifiedCount}/${h.totalExpected} verified`}
                  secondary={`${h.auditor?.name || 'Auditor'} · ${new Date(h.completedAt).toLocaleString('en-IN')}${h.remarks ? ` · ${h.remarks}` : ''}`}
                />
              </ListItem>
            ))}
          </List>
        </Card>
      )}

      <CameraScanDialog open={cameraOpen} onClose={() => setCameraOpen(false)} onDetected={processScan} />

      <Snackbar open={Boolean(toastMsg)} autoHideDuration={3000} onClose={() => setToastMsg('')}>
        <Alert severity="info" onClose={() => setToastMsg('')}>
          {toastMsg}
        </Alert>
      </Snackbar>
    </Box>
  );
}
