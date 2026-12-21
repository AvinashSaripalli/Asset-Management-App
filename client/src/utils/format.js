export function fmtDateTime(v) {
  if (!v) return '-';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString();
}

export function fmtDate(v) {
  if (!v) return '-';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString();
}

export function ago(v) {
  if (!v) return '-';
  const s = Math.floor((Date.now() - new Date(v).getTime()) / 1000);
  if (Number.isNaN(s)) return '-';
  if (s < 90) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 90) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export function gb(n) {
  if (n == null || n === '') return '-';
  const v = Number(n);
  return Number.isNaN(v) ? String(n) : `${v} GB`;
}

export function pct(used, total) {
  if (!total) return 0;
  return Math.max(0, Math.min(100, Math.round((used / total) * 100)));
}

export function yn(v) {
  if (v === true) return 'Yes';
  if (v === false) return 'No';
  return '-';
}

export function humanize(v) {
  return String(v || '')
    .split(/[_-]/)
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w))
    .join(' ');
}
