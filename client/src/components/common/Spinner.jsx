export default function Spinner({ size = 'md', label }) {
  const sizes = {
    sm: 'h-4 w-4',
    md: 'h-8 w-8',
    lg: 'h-12 w-12',
  };

  return (
    <div className="flex flex-col items-center justify-center gap-2.5">
      <div
        className={`${sizes[size]} rounded-full animate-spin border-[3px] border-indigo-100 border-t-indigo-600`}
        role="status"
        aria-label={label || 'Loading'}
      />
      {label && <p className="text-xs text-slate-400 font-medium">{label}</p>}
    </div>
  );
}