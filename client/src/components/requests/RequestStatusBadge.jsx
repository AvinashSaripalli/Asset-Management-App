import { requestStatusOptions, requestStatusBadge } from '../../utils/options';

const badgeClasses = {
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  sky: 'bg-sky-50 text-sky-700 border-sky-200',
  violet: 'bg-violet-50 text-violet-700 border-violet-200',
  slate: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function RequestStatusBadge({ status }) {
  const label = requestStatusOptions.find((s) => s.value === status)?.label || status;
  const tone = requestStatusBadge(status);
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full border text-xs font-medium capitalize ${badgeClasses[tone] || badgeClasses.slate}`}>
      {label}
    </span>
  );
}
