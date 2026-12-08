import { Box, Typography, Chip, Stack } from '@mui/material';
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
    <Box sx={{ p: 1.5, borderRadius: 2, border: '1px solid #E2E8F0', bgcolor: '#F8FAFC', overflowX: 'auto' }}>
      <Stack direction="row" spacing={1} alignItems="stretch" sx={{ minWidth: 'max-content' }}>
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
          const bgcolor = isActive
            ? '#EEF2FF'
            : isDone
              ? '#ECFDF5'
              : isRejected
                ? '#FEF2F2'
                : '#FFFFFF';

          return (
            <Box
              key={step.key}
              sx={{
                px: 1.5,
                py: 1,
                borderRadius: 1.5,
                border: `1px solid ${borderColor}`,
                bgcolor,
                minWidth: 132,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
              }}
            >
              <Stack direction="row" spacing={0.5} alignItems="center">
                {isDone && <CheckCircle2 size={13} color="#059669" />}
                {isActive && <Clock3 size={13} color="#4F46E5" />}
                {isRejected && <XCircle size={13} color="#DC2626" />}
                {!isDone && !isActive && !isRejected && <Circle size={11} color="#94A3B8" />}
                <Typography
                  variant="caption"
                  sx={{
                    fontWeight: 700,
                    color: isActive ? '#3730A3' : isDone ? '#065F46' : isRejected ? '#991B1B' : 'text.secondary',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {idx + 1}. {step.label}
                </Typography>
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: 11, mt: 0.25 }} noWrap>
                {isActive ? `Waiting on: ${step.owner}` : step.owner}
              </Typography>
            </Box>
          );
        })}
      </Stack>
    </Box>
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

  return <Chip size="small" label={cfg.label} color={cfg.color} variant="outlined" />;
}
