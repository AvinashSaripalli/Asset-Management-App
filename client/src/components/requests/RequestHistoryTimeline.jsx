import { FiClock } from 'react-icons/fi';
import { formatDateTime } from '../../utils/helpers';

export default function RequestHistoryTimeline({ history = [] }) {
  if (!history.length) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <FiClock /> No activity yet
      </div>
    );
  }

  return (
    <ol className="relative border-l border-slate-200 ml-3 space-y-4">
      {history.map((item) => (
        <li key={item.id} className="relative ml-6">
          <span className="absolute -left-[7px] mt-1.5 w-3.5 h-3.5 rounded-full bg-indigo-500 border-2 border-white shadow" />
          <p className="text-sm text-slate-700">{item.description}</p>
          <p className="text-xs text-slate-400 mt-0.5">
            {item.user?.name || 'System'} · {formatDateTime(item.createdAt)}
          </p>
        </li>
      ))}
    </ol>
  );
}
