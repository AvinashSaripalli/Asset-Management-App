import { STATUS_META, STATUS_TONES } from '../../utils/statusBadges';

const humanize = (status) =>
  (status || '')
    .split(/[_-]/)
    .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : word))
    .join(' ');

export default function StatusBadge({ status, map, className = '', dot = false }) {
  const meta = map?.[status] || STATUS_META[status];
  const label = meta?.label || humanize(status);
  const tone = STATUS_TONES[meta?.tone] || STATUS_TONES.slate;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold whitespace-nowrap ${tone} ${className}`}
    >
      {dot && <span className="w-1.5 h-1.5 rounded-full bg-current opacity-60 flex-shrink-0" />}
      {label || 'Unknown'}
    </span>
  );
}