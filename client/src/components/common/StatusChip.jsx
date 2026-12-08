import { Chip } from '@mui/material';

const STATUS_MAP = {
  AVAILABLE: { label: 'Available', color: '#059669', bg: '#ECFDF5', border: '#A7F3D0' },
  ASSIGNED: { label: 'Issued', color: '#4F46E5', bg: '#EEF2FF', border: '#C7D2FE' },
  RESERVED: { label: 'Reserved', color: '#D97706', bg: '#FFFBEB', border: '#FDE68A' },
  UNDER_REPAIR: { label: 'Under Repair', color: '#DC2626', bg: '#FEF2F2', border: '#FECACA' },
  RETURNED: { label: 'Returned', color: '#0284C7', bg: '#F0F9FF', border: '#BAE6FD' },
  DISPOSED: { label: 'Disposed', color: '#475569', bg: '#F1F5F9', border: '#CBD5E1' },
  LOST: { label: 'Missing', color: '#B91C1C', bg: '#FEF2F2', border: '#FCA5A5' },
};

export default function StatusChip({ status, size = 'small' }) {
  const cfg = STATUS_MAP[status] || {
    label: status || 'Unknown',
    color: '#475569',
    bg: '#F1F5F9',
    border: '#E2E8F0',
  };

  return (
    <Chip
      size={size}
      label={
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              backgroundColor: cfg.color,
              flexShrink: 0,
            }}
          />
          {cfg.label}
        </span>
      }
      sx={{
        color: cfg.color,
        bgcolor: cfg.bg,
        border: `1px solid ${cfg.border}`,
        height: 24,
        fontWeight: 600,
        '& .MuiChip-label': { px: 1.25 },
      }}
    />
  );
}
