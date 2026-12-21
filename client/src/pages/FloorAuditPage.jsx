import { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Col,
  Flex,
  Input,
  List,
  Progress,
  Row,
  Skeleton,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import { MapPin, Camera, Volume2, VolumeX, CheckCircle2, Printer, ArrowLeft, History } from 'lucide-react';
import api from '../services/api';
import CameraScanDialog from '../components/audits/CameraScanDialog';
import { EmptyState, PageHeader, Section, StatusChip } from '../components/ui';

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

const SEVERITY = { VERIFIED: 'success', MISLOCATED: 'warning' };

export default function FloorAuditPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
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
      message.info(`${code} already verified in this session`);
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
      message.error(err.response?.data?.message || 'Scan verification error');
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
      message.success(`Audit certified: ${res.data.audit.certificateNo}`);
    },
    onError: (err) => message.error(err.response?.data?.message || 'Failed to reconcile audit'),
  });

  if (!session) {
    return (
      <Flex vertical gap={20}>
        <PageHeader
          eyebrow="Operations"
          title="Physical Floor Audits"
          subtitle="Select a room or site location to start continuous barcode & camera reconciliation"
        />

        {sessionErr && <Alert type="error" showIcon message={sessionErr} />}

        {isLoading ? (
          <Row gutter={[16, 16]}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Col key={i} xs={24} sm={12} md={8}>
                <Card><Skeleton active paragraph={{ rows: 2 }} /></Card>
              </Col>
            ))}
          </Row>
        ) : locations.length === 0 ? (
          <Section>
            <EmptyState
              icon={MapPin}
              title="No locations configured"
              message="Add your offices, store rooms or server rooms in Settings, then come back to run a floor audit."
              action={<Button type="primary" onClick={() => navigate('/settings')}>Open Settings</Button>}
            />
          </Section>
        ) : (
          <Row gutter={[16, 16]}>
            {locations.map((loc) => {
              const audited = Boolean(loc.lastAudit);
              const gaps = audited ? Math.max(0, loc.lastAudit.totalExpected - loc.lastAudit.verifiedCount) : 0;
              return (
                <Col key={loc.id} xs={24} sm={12} md={8}>
                  <Card className="af-hover-card" style={{ height: '100%' }} styles={{ body: { display: 'flex', flexDirection: 'column', gap: 12, height: '100%' } }}>
                    <Flex justify="space-between" align="flex-start" gap={8}>
                      <div
                        style={{
                          width: 42,
                          height: 42,
                          borderRadius: 12,
                          background: 'linear-gradient(140deg, rgba(79,70,229,0.16) 0%, rgba(79,70,229,0.05) 100%)',
                          border: '1px solid rgba(79,70,229,0.18)',
                          color: '#4F46E5',
                          display: 'grid',
                          placeItems: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <MapPin size={19} />
                      </div>
                      <Tag style={{ marginInlineEnd: 0, borderRadius: 999, border: 'none', background: '#F1F5F9', color: '#475569', fontWeight: 600 }}>
                        {`${loc.activeAssetCount} assets`}
                      </Tag>
                    </Flex>
                    <div>
                      <Typography.Text strong style={{ display: 'block', fontSize: 16, lineHeight: 1.3 }}>{loc.name}</Typography.Text>
                      <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12, marginTop: 2 }}>
                        {[loc.building, loc.floor, loc.city].filter(Boolean).join(' · ') || loc.code}
                      </Typography.Text>
                    </div>
                    <Flex gap={8} align="center" wrap style={{ flex: 1 }}>
                      {audited ? (
                        <>
                          <StatusChip status={gaps === 0 ? 'COMPLIANT' : 'EXPIRING'} label={gaps === 0 ? 'Reconciled' : `${gaps} gaps`} />
                          <Typography.Text type="secondary" style={{ fontSize: 11.5 }}>
                            {`Last audit ${new Date(loc.lastAudit.completedAt).toLocaleDateString('en-IN')} · ${loc.lastAudit.verifiedCount}/${loc.lastAudit.totalExpected}`}
                          </Typography.Text>
                        </>
                      ) : (
                        <StatusChip status="PENDING" label="Never audited" />
                      )}
                    </Flex>
                    <Button type="primary" block loading={startingId === loc.id} onClick={() => startSession(loc.id)}>
                      {startingId === loc.id ? 'Starting...' : 'Start Floor Audit'}
                    </Button>
                  </Card>
                </Col>
              );
            })}
          </Row>
        )}
      </Flex>
    );
  }

  const totalExp = session.expected.length;
  const pct = totalExp > 0 ? Math.min(100, Math.round((verified.length / totalExp) * 100)) : 100;

  return (
    <Flex vertical gap={20}>
      <PageHeader
        eyebrow="Live reconciliation"
        title={session.location.name}
        subtitle={`${verified.length} of ${totalExp} expected assets verified (${pct}%)`}
        onBack={() => setSession(null)}
        actions={
          <Flex gap={8} className="no-print">
            <Button size="small" icon={audioOn ? <Volume2 size={15} /> : <VolumeX size={15} />} onClick={() => setAudioOn(!audioOn)}>
              {audioOn ? 'Sound On' : 'Muted'}
            </Button>
            <Button size="small" type="primary" ghost icon={<Camera size={15} />} onClick={() => setCameraOpen(true)}>
              Camera Scan
            </Button>
          </Flex>
        }
      />

      <Progress percent={pct} showInfo={false} strokeWidth={8} />

      <Card className="no-print" style={{ background: '#0F172A', borderColor: '#0F172A' }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const val = scanCode;
            setScanCode('');
            processScan(val);
          }}
        >
          <Flex gap={12} align="center">
            <Input
              ref={scanInputRef}
              placeholder="Scan barcode / QR or type Asset Code (e.g. KA-0001) and press Enter..."
              value={scanCode}
              onChange={(e) => setScanCode(e.target.value)}
              style={{ background: '#FFFFFF' }}
            />
            <Button type="primary" htmlType="submit" disabled={!scanCode.trim()} style={{ height: 40, flexShrink: 0 }}>
              Verify
            </Button>
          </Flex>
        </form>
        {lastScan && (
          <Alert
            type={SEVERITY[lastScan.status] || 'error'}
            showIcon
            message={lastScan.message}
            style={{ marginTop: 16 }}
          />
        )}
      </Card>

      <Card>
        <Tabs
          activeKey={String(tab)}
          onChange={(k) => setTab(Number(k))}
          items={[
            { key: '0', label: `Verified (${verified.length})` },
            { key: '1', label: `Mislocated (${mislocated.length})` },
            { key: '2', label: `Missing (${missing.length})` },
            { key: '3', label: `Unregistered (${unregistered.length})` },
          ]}
        />
        <div style={{ maxHeight: 300, overflowY: 'auto' }}>
          {tab === 0 && (
            verified.length === 0 ? (
              <Typography.Text type="secondary" style={{ display: 'block', padding: '24px 0', textAlign: 'center' }}>No assets scanned here yet.</Typography.Text>
            ) : (
              <List
                dataSource={verified}
                renderItem={(a) => (
                  <List.Item key={a.id} extra={<Tag color="success" bordered>Verified</Tag>}>
                    <List.Item.Meta title={`${a.assetCode} · ${a.name}`} description={a.assignedTo?.name || 'In Stock'} />
                  </List.Item>
                )}
              />
            )
          )}

          {tab === 1 && (
            mislocated.length === 0 ? (
              <Typography.Text type="secondary" style={{ display: 'block', padding: '24px 0', textAlign: 'center' }}>No mislocated items found.</Typography.Text>
            ) : (
              <List
                dataSource={mislocated}
                renderItem={(m) => (
                  <List.Item key={m.asset.id} extra={<Tag color="warning" bordered>Will Reconcile</Tag>}>
                    <List.Item.Meta
                      title={`${m.asset.assetCode} · ${m.asset.name}`}
                      description={`System says: ${m.currentLocation?.name || 'Unassigned'} (Will auto-move on finalize)`}
                    />
                  </List.Item>
                )}
              />
            )
          )}

          {tab === 2 && (
            missing.length === 0 ? (
              <Typography.Text type="secondary" style={{ display: 'block', padding: '24px 0', textAlign: 'center' }}>All expected items verified!</Typography.Text>
            ) : (
              <List
                dataSource={missing}
                renderItem={(a) => (
                  <List.Item key={a.id} extra={<Tag bordered>Pending Scan</Tag>}>
                    <List.Item.Meta title={`${a.assetCode} · ${a.name}`} description={`Holder: ${a.assignedTo?.name || 'In Stock'}`} />
                  </List.Item>
                )}
              />
            )
          )}

          {tab === 3 && (
            unregistered.length === 0 ? (
              <Typography.Text type="secondary" style={{ display: 'block', padding: '24px 0', textAlign: 'center' }}>No unknown tags scanned.</Typography.Text>
            ) : (
              <List
                dataSource={unregistered}
                renderItem={(code) => (
                  <List.Item key={code} extra={<Tag color="error" bordered>Unregistered</Tag>}>
                    <List.Item.Meta title={code} description="Tag not found in organization database" />
                  </List.Item>
                )}
              />
            )
          )}
        </div>
      </Card>

      <Card>
        {completedAudit ? (
          <Alert
            type="success"
            showIcon
            message={`Floor Audit Saved & Certified (${completedAudit.certificateNo}) · ${completedAudit.verifiedCount}/${completedAudit.totalExpected} verified.`}
            action={
              <Flex gap={8} className="no-print">
                <Button size="small" icon={<Printer size={14} />} onClick={() => window.print()}>Print</Button>
                <Button size="small" onClick={() => startSession(session.location.id)}>New Scan</Button>
              </Flex>
            }
          />
        ) : (
          <Flex gap={16} align="center" wrap="wrap" className="no-print">
            <Input
              placeholder="Audit remarks (e.g. Monthly server room check)..."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              style={{ flex: 1, minWidth: 220 }}
            />
            <Button
              type="primary"
              icon={<CheckCircle2 size={16} />}
              loading={reconcileMutation.isPending}
              onClick={() => reconcileMutation.mutate()}
            >
              {reconcileMutation.isPending ? 'Saving...' : `Finalize & Reconcile (${mislocated.length})`}
            </Button>
          </Flex>
        )}
      </Card>

      {(session.history || []).length > 0 && (
        <Card>
          <Flex align="center" gap={8} style={{ marginBottom: 8 }}>
            <History size={15} />
            <Typography.Text strong>Previous Audits for {session.location.name}</Typography.Text>
          </Flex>
          <List
            dataSource={session.history}
            renderItem={(h) => (
              <List.Item key={h.id}>
                <List.Item.Meta
                  title={`${h.certificateNo} · ${h.verifiedCount}/${h.totalExpected} verified`}
                  description={`${h.auditor?.name || 'Auditor'} · ${new Date(h.completedAt).toLocaleString('en-IN')}${h.remarks ? ` · ${h.remarks}` : ''}`}
                />
              </List.Item>
            )}
          />
        </Card>
      )}

      <CameraScanDialog open={cameraOpen} onClose={() => setCameraOpen(false)} onDetected={processScan} />
    </Flex>
  );
}
