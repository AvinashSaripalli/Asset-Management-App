import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Divider, Drawer, Flex, Grid, Input, Modal, Select, Skeleton, Tag, Typography } from 'antd';
import { ShieldCheck, Printer, CornerDownLeft, Clock, ExternalLink, AlertTriangle, CheckCircle2 } from 'lucide-react';
import api from '../../services/api';

const CONDITIONS = ['NEW', 'GOOD', 'FAIR', 'DAMAGED'];

function printNoDuesCertificate(cert) {
  const win = window.open('', '_blank', 'width=760,height=800');
  if (!win) return;
  win.document.write(`
    <html><head><title>No-Dues Certificate ${cert.certificateNumber}</title>
    <style>body{font-family:Inter,Arial,sans-serif;padding:40px;color:#0F172A}
    .hdr{border-bottom:2px solid #0F172A;padding-bottom:16px;margin-bottom:24px}
    .badge{display:inline-block;background:#ECFDF5;color:#059669;border:1px solid #A7F3D0;padding:4px 10px;border-radius:6px;font-weight:700;font-size:12px}
    table{width:100%;border-collapse:collapse;margin:20px 0}th,td{padding:10px;border:1px solid #E2E8F0;text-align:left;font-size:13px}
    th{background:#F8FAFC}</style></head><body>
    <div class="hdr">
      <div class="badge">CLEARED & SETTLED</div>
      <h1 style="margin:10px 0 4px">IT ASSET CLEARANCE (NO-DUES) CERTIFICATE</h1>
      <div style="color:#64748B;font-size:13px">${cert.organizationName} · Ref: ${cert.certificateNumber}</div>
    </div>
    <p>This certifies that <strong>${cert.employeeName}</strong> (${cert.employeeId || 'Staff'}, ${cert.department || 'General'}) has returned and settled all assigned company assets as of <strong>${new Date(cert.clearedAt).toLocaleString('en-IN')}</strong>.</p>
    <table><thead><tr><th>Asset Code</th><th>Equipment Reclaimed</th></tr></thead><tbody>
      ${cert.reclaimedAssets.length === 0 ? '<tr><td colspan="2">No pending hardware was held at exit.</td></tr>' : cert.reclaimedAssets.map((a) => `<tr><td>${a.assetCode}</td><td>${a.name}</td></tr>`).join('')}
    </tbody></table>
    <p style="font-size:13px;color:#475569"><strong>Remarks:</strong> ${cert.remarks}</p>
    <p style="margin-top:40px;font-size:13px"><strong>Approved By:</strong> ${cert.clearedBy}</p>
    </body></html>
  `);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 300);
}

function SectionTitle({ icon: Icon, children }) {
  return (
    <Flex align="center" gap={6} style={{ marginBottom: 10 }}>
      {Icon && <Icon size={14} />}
      <Typography.Text strong style={{ fontSize: 13 }}>{children}</Typography.Text>
    </Flex>
  );
}

export default function PersonDrawer({ personId, onClose, onNotify }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const screens = Grid.useBreakpoint();
  const [exitMode, setExitMode] = useState(false);
  const [condition, setCondition] = useState('GOOD');
  const [remarks, setRemarks] = useState('');
  const [certificate, setCertificate] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [exitClearanceConfirmOpen, setExitClearanceConfirmOpen] = useState(false);
  const [returnTargetId, setReturnTargetId] = useState(null);
  const [settlingClaimId, setSettlingClaimId] = useState(null);
  const [settleResolution, setSettleResolution] = useState('DEDUCTED_IN_FNF');
  const [settleAmount, setSettleAmount] = useState('');
  const [settleNotes, setSettleNotes] = useState('');

  const { data: person, isLoading } = useQuery({
    queryKey: ['person-custody', personId],
    queryFn: async () => (await api.get(`/users/${personId}/custody`)).data.person,
    enabled: Boolean(personId),
  });

  useEffect(() => {
    setExitMode(false);
    setCertificate(null);
    setErrorMsg('');
    setRemarks('');
    setReturnTargetId(null);
    setSettlingClaimId(null);
  }, [personId]);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['users'] });
    queryClient.invalidateQueries({ queryKey: ['person-custody', personId] });
    queryClient.invalidateQueries({ queryKey: ['assets'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
  };

  const returnSingle = useMutation({
    mutationFn: (assetId) => api.post(`/assets/${assetId}/return`, { condition: 'GOOD', notes: `Returned by ${person?.name}` }),
    onSuccess: () => {
      refresh();
      onNotify?.('Asset checked back into IT stock');
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Return failed'),
  });

  const exitMutation = useMutation({
    mutationFn: (payload) => api.post(`/users/${personId}/exit-clearance`, payload),
    onSuccess: (res) => {
      refresh();
      setExitMode(false);
      setCertificate(res.data.noDuesCertificate);
      onNotify?.(`Exit clearance completed for ${res.data.user.name}`);
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Exit clearance failed'),
  });

  const settleClaimMutation = useMutation({
    mutationFn: ({ claimId, payload }) => api.post(`/approvals/recovery-claims/${claimId}/settle`, payload),
    onSuccess: () => {
      refresh();
      queryClient.invalidateQueries({ queryKey: ['approvals'] });
      setSettlingClaimId(null);
      setSettleAmount('');
      setSettleNotes('');
      setErrorMsg('');
      onNotify?.('Recovery claim settled');
    },
    onError: (err) => setErrorMsg(err.response?.data?.message || 'Failed to settle recovery claim'),
  });

  const pendingClaims = (person?.recoveryClaimsHeld || []).filter((c) => c.status === 'PENDING_SETTLEMENT');

  return (
    <>
      <Drawer
        open={Boolean(personId)}
        onClose={onClose}
        width={screens.sm ? 460 : '100%'}
        title={
          <div style={{ minWidth: 0 }}>
            <Typography.Text style={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: 700, color: '#4F46E5', fontSize: 12, display: 'block' }}>
              {person?.employeeId || 'CUSTODIAN'}
            </Typography.Text>
            <Typography.Text strong style={{ fontSize: 16, display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {person?.name || 'Loading...'}
            </Typography.Text>
          </div>
        }
        styles={{ body: { padding: 20 } }}
      >
        {isLoading || !person ? (
          <Flex vertical gap={16}>
            <Skeleton.Button active block style={{ height: 45 }} />
            <Skeleton.Button active block style={{ height: 110 }} />
          </Flex>
        ) : (
          <Flex vertical gap={18}>
            <Flex justify="space-between" align="flex-start" gap={8}>
              <div style={{ minWidth: 0 }}>
                <Typography.Text style={{ display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {person.email}
                </Typography.Text>
                <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                  {[person.department, person.designation, person.phone].filter(Boolean).join(' · ') || 'Staff'}
                </Typography.Text>
              </div>
              <Tag color={person.status === 'EXITED' ? 'default' : 'success'} bordered>{person.status}</Tag>
            </Flex>

            {errorMsg && <Alert type="error" showIcon message={errorMsg} />}

            {certificate && (
              <Alert
                type="success"
                showIcon
                message={`No-Dues Cleared (${certificate.certificateNumber})`}
                action={
                  <Button size="small" icon={<Printer size={14} />} onClick={() => printNoDuesCertificate(certificate)}>
                    Print Slip
                  </Button>
                }
              />
            )}

            {person.status !== 'EXITED' && !exitMode && (
              <Button danger icon={<ShieldCheck size={16} />} onClick={() => setExitMode(true)}>
                Process HR Exit Clearance
              </Button>
            )}

            {exitMode && (
              <div style={{ padding: 16, borderRadius: 8, background: '#FEF2F2', border: '1px solid #FECACA' }}>
                <Typography.Text strong style={{ display: 'block', color: '#B91C1C', marginBottom: 4 }}>
                  Exit Clearance Gatekeeper
                </Typography.Text>
                <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12, marginBottom: 12 }}>
                  {person.assignedAssets.length > 0
                    ? `${person.assignedAssets.length} active asset(s) will be reclaimed back to Available stock upon clearance.`
                    : 'Zero active hardware held. Ready to issue No-Dues Clearance.'}
                </Typography.Text>
                {pendingClaims.length > 0 && (
                  <Alert
                    type="error"
                    showIcon
                    style={{ marginBottom: 12 }}
                    message={`Exit clearance is blocked: ${pendingClaims.length} unsettled recovery claim(s) must be settled or waived first.`}
                  />
                )}
                <Flex vertical gap={12}>
                  {person.assignedAssets.length > 0 && (
                    <Select
                      value={condition}
                      onChange={setCondition}
                      style={{ width: '100%' }}
                      options={CONDITIONS.map((c) => ({ value: c, label: c }))}
                    />
                  )}
                  <Input placeholder="Clearance Remarks" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
                  <Flex gap={8}>
                    <Button block onClick={() => setExitMode(false)}>Cancel</Button>
                    <Button
                      danger
                      type="primary"
                      block
                      disabled={exitMutation.isPending || !condition || pendingClaims.length > 0}
                      loading={exitMutation.isPending}
                      onClick={() => setExitClearanceConfirmOpen(true)}
                    >
                      {exitMutation.isPending ? 'Clearing...' : 'Reclaim & Clear Exit'}
                    </Button>
                  </Flex>
                </Flex>
              </div>
            )}

            <Modal
              open={exitClearanceConfirmOpen}
              title="Confirm Exit Clearance"
              okText="Yes"
              cancelText="No"
              onOk={() => {
                setExitClearanceConfirmOpen(false);
                exitMutation.mutate({ reclaimAll: true, condition, remarks });
              }}
              onCancel={() => setExitClearanceConfirmOpen(false)}
            >
              <p>Process HR exit clearance for this employee?</p>
              <p style={{ color: '#64748B' }}>This will reclaim all assigned assets and issue a No-Dues certificate.</p>
            </Modal>

            <Modal
              open={Boolean(returnTargetId)}
              title="Confirm Return"
              okText="Yes"
              cancelText="No"
              confirmLoading={returnSingle.isPending}
              onOk={() => {
                const id = returnTargetId;
                setReturnTargetId(null);
                returnSingle.mutate(id);
              }}
              onCancel={() => setReturnTargetId(null)}
            >
              <p>Return this asset to IT stock?</p>
            </Modal>

            <Divider style={{ margin: 0 }} />

            <div>
              <SectionTitle>Currently Held Equipment ({person.assignedAssets.length})</SectionTitle>
              {person.assignedAssets.length === 0 ? (
                <Typography.Text type="secondary" style={{ fontSize: 13 }}>No company assets assigned.</Typography.Text>
              ) : (
                <Flex vertical gap={8}>
                  {person.assignedAssets.map((a) => (
                    <Flex
                      key={a.id}
                      justify="space-between"
                      align="center"
                      gap={8}
                      style={{ padding: 12, borderRadius: 8, border: '1px solid #E2E8F0' }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <Typography.Text strong style={{ display: 'block', fontSize: 13 }}>
                          {a.assetCode} · {a.name}
                        </Typography.Text>
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          {a.category?.name} · Condition: {a.condition}
                        </Typography.Text>
                      </div>
                      <Flex gap={4} style={{ flexShrink: 0 }}>
                        <Button
                          type="text"
                          size="small"
                          title="Open Asset Details"
                          icon={<ExternalLink size={14} />}
                          onClick={() => {
                            onClose();
                            navigate(`/assets?inspect=${a.id}`);
                          }}
                        />
                        <Button
                          size="small"
                          icon={<CornerDownLeft size={13} />}
                          disabled={returnSingle.isPending || !condition}
                          onClick={() => setReturnTargetId(a.id)}
                        >
                          Return
                        </Button>
                      </Flex>
                    </Flex>
                  ))}
                </Flex>
              )}
            </div>

            {(person.recoveryClaimsHeld || []).length > 0 && (
              <>
                <Divider style={{ margin: 0 }} />
                <div>
                  <SectionTitle icon={AlertTriangle}>Recovery & Shortage Claims ({person.recoveryClaimsHeld.length})</SectionTitle>
                  <Flex vertical gap={8}>
                    {person.recoveryClaimsHeld.map((claim) => {
                      const isPending = claim.status === 'PENDING_SETTLEMENT';
                      const isSettling = settlingClaimId === claim.id;
                      return (
                        <div
                          key={claim.id}
                          style={{
                            padding: 12,
                            borderRadius: 8,
                            border: `1px solid ${isPending ? '#FCD34D' : '#E2E8F0'}`,
                            background: isPending ? '#FFFBEB' : '#FAFAFA',
                          }}
                        >
                          <Flex justify="space-between" align="center" gap={8} style={{ marginBottom: 4 }}>
                            <Typography.Text strong style={{ fontSize: 12 }}>
                              {claim.claimType.replaceAll('_', ' ')} · {claim.asset?.assetCode}
                            </Typography.Text>
                            <Tag color={isPending ? 'warning' : claim.status === 'WAIVED' ? 'default' : 'success'} bordered>
                              {claim.status.replaceAll('_', ' ')}
                            </Tag>
                          </Flex>
                          <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                            {claim.asset?.name} · Estimated ₹{Number(claim.estimatedAmount || 0).toLocaleString('en-IN')}
                          </Typography.Text>
                          {claim.missingItems?.length > 0 && (
                            <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                              Missing: {claim.missingItems.join(', ')}
                            </Typography.Text>
                          )}
                          {claim.notes && (
                            <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12, marginTop: 2 }}>
                              {claim.notes}
                            </Typography.Text>
                          )}
                          {!isPending && (
                            <Flex align="center" gap={4} style={{ marginTop: 4, color: '#059669' }}>
                              <CheckCircle2 size={12} />
                              <Typography.Text style={{ fontSize: 12, color: '#059669' }}>
                                Settled ₹{Number(claim.settledAmount || 0).toLocaleString('en-IN')}
                                {claim.settledBy ? ` by ${claim.settledBy.name}` : ''}
                                {claim.settlementNotes ? ` · ${claim.settlementNotes}` : ''}
                              </Typography.Text>
                            </Flex>
                          )}
                          {isPending && !isSettling && (
                            <div style={{ marginTop: 8 }}>
                              <Button
                                size="small"
                                style={{ borderColor: '#D97706', color: '#D97706' }}
                                onClick={() => {
                                  setSettlingClaimId(claim.id);
                                  setSettleResolution('DEDUCTED_IN_FNF');
                                  setSettleAmount(String(claim.estimatedAmount ?? 0));
                                  setSettleNotes('');
                                }}
                              >
                                Settle Claim
                              </Button>
                            </div>
                          )}
                          {isPending && isSettling && (
                            <Flex vertical gap={8} style={{ marginTop: 10 }}>
                              <Select
                                size="small"
                                value={settleResolution}
                                onChange={setSettleResolution}
                                style={{ width: '100%' }}
                                options={[
                                  { value: 'DEDUCTED_IN_FNF', label: 'Deducted in FnF' },
                                  { value: 'PAID_REPLACED', label: 'Paid / Replaced' },
                                  { value: 'WAIVED', label: 'Waived' },
                                ]}
                              />
                              {settleResolution !== 'WAIVED' && (
                                <Input
                                  size="small"
                                  type="number"
                                  placeholder="Settled Amount (₹)"
                                  value={settleAmount}
                                  onChange={(e) => setSettleAmount(e.target.value)}
                                />
                              )}
                              <Input
                                size="small"
                                placeholder="Settlement Notes"
                                value={settleNotes}
                                onChange={(e) => setSettleNotes(e.target.value)}
                              />
                              <Flex gap={8}>
                                <Button size="small" block onClick={() => setSettlingClaimId(null)}>Cancel</Button>
                                <Button
                                  size="small"
                                  type="primary"
                                  block
                                  style={{ background: '#D97706' }}
                                  disabled={settleClaimMutation.isPending}
                                  loading={settleClaimMutation.isPending}
                                  onClick={() =>
                                    settleClaimMutation.mutate({
                                      claimId: claim.id,
                                      payload: {
                                        resolution: settleResolution,
                                        settledAmount: settleResolution === 'WAIVED' ? 0 : Number(settleAmount || 0),
                                        settlementNotes: settleNotes.trim() || null,
                                      },
                                    })
                                  }
                                >
                                  {settleClaimMutation.isPending ? 'Saving...' : 'Confirm'}
                                </Button>
                              </Flex>
                            </Flex>
                          )}
                        </div>
                      );
                    })}
                  </Flex>
                </div>
              </>
            )}

            {(person.custodyHeld || []).length > 0 && (
              <>
                <Divider style={{ margin: 0 }} />
                <div>
                  <SectionTitle icon={Clock}>Custody History</SectionTitle>
                  <Flex vertical gap={8}>
                    {person.custodyHeld.map((ev) => (
                      <div key={ev.id} style={{ padding: 10, borderRadius: 8, border: '1px solid #F1F5F9', background: '#FAFAFA' }}>
                        <Flex justify="space-between">
                          <Typography.Text strong style={{ fontSize: 12 }}>
                            {ev.eventType} · {ev.asset?.assetCode}
                          </Typography.Text>
                          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                            {new Date(ev.createdAt).toLocaleDateString('en-IN')}
                          </Typography.Text>
                        </Flex>
                        <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                          {ev.asset?.name} · By {ev.performedBy?.name}
                        </Typography.Text>
                      </div>
                    ))}
                  </Flex>
                </div>
              </>
            )}
          </Flex>
        )}
      </Drawer>
    </>
  );
}
