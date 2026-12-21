import { humanize } from '../../utils/format';

const META = {
  AVAILABLE: { label: 'Available', tone: 'success' },
  ASSIGNED: { label: 'Issued', tone: 'purple' },
  RESERVED: { label: 'Reserved', tone: 'warning' },
  UNDER_REPAIR: { label: 'Under Repair', tone: 'danger' },
  RETURNED: { label: 'Returned', tone: 'info' },
  DISPOSED: { label: 'Disposed', tone: 'neutral' },
  LOST: { label: 'Missing', tone: 'danger' },
  ACTIVE: { label: 'Active', tone: 'success' },
  REVOKED: { label: 'Revoked', tone: 'neutral' },
  INACTIVE: { label: 'Inactive', tone: 'neutral' },
  PENDING: { label: 'Pending', tone: 'warning' },
  APPROVED: { label: 'Approved', tone: 'success' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
  COMPLETED: { label: 'Completed', tone: 'success' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
  OPEN: { label: 'Open', tone: 'info' },
  IN_PROGRESS: { label: 'In Progress', tone: 'warning' },
  ON_HOLD: { label: 'On Hold', tone: 'warning' },
  CLOSED: { label: 'Closed', tone: 'neutral' },
  EXITED: { label: 'Exited', tone: 'neutral' },
  RETIRED: { label: 'Retired', tone: 'neutral' },
  COMPLIANT: { label: 'Compliant', tone: 'success' },
  NEAR_CAPACITY: { label: 'Near capacity', tone: 'warning' },
  OVER_ALLOCATED: { label: 'Over allocated', tone: 'danger' },
  EXPIRING: { label: 'Expiring', tone: 'warning' },
  EXPIRED: { label: 'Expired', tone: 'danger' },
};

const TONES = {
  success: { bg: '#ECFDF5', fg: '#047857', dot: '#10B981', border: '#A7F3D0' },
  danger: { bg: '#FEF2F2', fg: '#B91C1C', dot: '#EF4444', border: '#FECACA' },
  warning: { bg: '#FFFBEB', fg: '#B45309', dot: '#F59E0B', border: '#FDE68A' },
  info: { bg: '#EFF6FF', fg: '#1D4ED8', dot: '#3B82F6', border: '#BFDBFE' },
  purple: { bg: '#F5F3FF', fg: '#6D28D9', dot: '#8B5CF6', border: '#DDD6FE' },
  neutral: { bg: '#F8FAFC', fg: '#475569', dot: '#94A3B8', border: '#E2E8F0' },
};

export default function StatusChip({ status, label, size = 'small', variant = 'soft' }) {
  const meta = META[status] || { label: humanize(status) || 'Unknown', tone: 'neutral' };
  const tone = TONES[meta.tone] || TONES.neutral;
  const outlined = variant === 'outlined';

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: size === 'small' ? '2px 9px' : '4px 11px',
        borderRadius: 999,
        background: outlined ? 'transparent' : tone.bg,
        border: `1px solid ${outlined ? tone.dot + '55' : tone.border}`,
        color: tone.fg,
        fontSize: size === 'small' ? 11.5 : 12.5,
        fontWeight: 600,
        lineHeight: 1.5,
        whiteSpace: 'nowrap',
      }}
    >
      <span style={{ width: 6, height: 6, borderRadius: 999, background: tone.dot, flexShrink: 0 }} />
      {label || meta.label}
    </span>
  );
}
