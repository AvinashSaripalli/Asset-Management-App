export default function Skeleton({ className = '', shimmer = false }) {
  return (
    <div className={`${shimmer ? 'skeleton-shimmer' : 'animate-pulse bg-slate-200/60 rounded-lg'} ${className}`} />
  );
}

export function SkeletonTable({ rows = 6, columns = 5 }) {
  return (
    <div className="p-6">
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-4">
            <Skeleton className="w-10 h-10 rounded-xl flex-shrink-0" />
            {Array.from({ length: columns }).map((_, j) => (
              <Skeleton key={j} className="h-4 flex-1" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonCard({ lines = 3 }) {
  return (
    <div className="card p-6 space-y-3">
      <Skeleton className="h-4 w-1/3" />
      <div className="space-y-2">
        {Array.from({ length: lines }).map((_, i) => (
          <Skeleton key={i} className="h-3 w-full" />
        ))}
      </div>
    </div>
  );
}
