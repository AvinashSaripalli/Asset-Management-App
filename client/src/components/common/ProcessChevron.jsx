import { Flex, Tag, Typography } from 'antd';
import { CheckCircle2, Clock3, XCircle, Circle } from 'lucide-react';

/**
 * ServiceNow-style horizontal stage chevron bar showing workflow progress and current owner.
 */
export default function ProcessChevron({ request }) {
  if (!request) return null;
  const stages = request.stages || [];

  const steps = [
    {
      key: 'submitted',
      label: 'Submitted',
      owner: request.requestedBy?.name || 'Requester',
      state: 'done',
    },
    ...stages.map((s) => {
      let state = 'pending';
      if (s.status === 'APPROVED') state = 'done';
      else if (s.status === 'REJECTED') state = 'rejected';
      else if (s.status === 'IN_REVIEW') state = 'active';
      else if (s.status === 'SKIPPED') state = 'done';
      return {
        key: s.id,
        label: s.name,
        owner: s.approverRoles?.join(' / ') || 'Approver',
        state,
      };
    }),
    {
      key: 'completed',
      label:
        request.status === 'REJECTED'
          ? 'Rejected'
          : request.status === 'CANCELLED'
            ? 'Cancelled'
            : request.status === 'APPROVED'
              ? 'Ready to Fulfill'
              : 'Executed',
      owner:
        request.status === 'APPROVED'
          ? request.subjectType === 'PROCUREMENT'
            ? 'Finance'
            : 'IT'
          : 'Closed',
      state:
        request.status === 'EXECUTED'
          ? 'done'
          : request.status === 'REJECTED' || request.status === 'CANCELLED'
            ? 'rejected'
            : request.status === 'APPROVED'
              ? 'active'
              : 'pending',
    },
  ];

  return (
    <div style={{ padding: 12, borderRadius: 8, border: '1px solid #E2E8F0', background: '#F8FAFC', overflowX: 'auto' }}>
      <Flex gap={8} align="stretch" style={{ minWidth: 'max-content' }}>
        {steps.map((step, idx) => {
          const isDone = step.state === 'done';
          const isActive = step.state === 'active';
          const isRejected = step.state === 'rejected';
          const borderColor = isActive
            ? '#4F46E5'
            : isDone
              ? '#A7F3D0'
              : isRejected
                ? '#FECACA'
                : '#E2E8F0';
          const background = isActive
            ? '#EEF2FF'
            : isDone
              ? '#ECFDF5'
              : isRejected
                ? '#FEF2F2'
                : '#FFFFFF';

          return (
            <div
              key={step.key}
              style={{
                padding: '8px 12px',
                borderRadius: 6,
                border: `1px solid ${borderColor}`,
                background,
                minWidth: 132,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
              }}
            >
              <Flex gap={4} align="center">
                {isDone && <CheckCircle2 size={13} color="#059669" />}
                {isActive && <Clock3 size={13} color="#4F46E5" />}
                {isRejected && <XCircle size={13} color="#DC2626" />}
                {!isDone && !isActive && !isRejected && <Circle size={11} color="#94A3B8" />}
                <Typography.Text
                  style={{
                    fontWeight: 700,
                    fontSize: 12,
                    color: isActive ? '#3730A3' : isDone ? '#065F46' : isRejected ? '#991B1B' : '#64748B',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {idx + 1}. {step.label}
                </Typography.Text>
              </Flex>
              <Typography.Text type="secondary" style={{ fontSize: 11, marginTop: 2, whiteSpace: 'nowrap' }}>
                {isActive ? `Waiting on: ${step.owner}` : step.owner}
              </Typography.Text>
            </div>
          );
        })}
      </Flex>
    </div>
  );
}

export function SlaChip({ slaState, elapsedHours, slaHours = 48 }) {
  if (!slaState || slaState === 'COMPLETED') return null;
  const cfg =
    slaState === 'BREACHED'
      ? { label: `SLA Breached (${elapsedHours}h / ${slaHours}h)`, color: 'error' }
      : slaState === 'AT_RISK'
        ? { label: `SLA At Risk (${elapsedHours}h / ${slaHours}h)`, color: 'warning' }
        : { label: `SLA On Track (${elapsedHours}h / ${slaHours}h)`, color: 'success' };

  return <Tag color={cfg.color} bordered>{cfg.label}</Tag>;
}
