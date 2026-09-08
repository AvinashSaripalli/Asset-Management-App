import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';

export default function Pagination({ page, totalPages, total, onPageChange, label = 'items' }) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4 text-xs">
      <p className="text-slate-500">
        Showing page <span className="font-semibold text-slate-700">{page}</span> of{' '}
        <span className="font-semibold text-slate-700">{totalPages}</span>
        {typeof total === 'number' && (
          <>
            {' '}· {total.toLocaleString()} {label} total
          </>
        )}
      </p>
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page === 1}
          className="btn-secondary !px-2.5 !py-1.5 disabled:opacity-40"
          aria-label="Previous page"
        >
          <FiChevronLeft />
        </button>
        <span className="px-3 py-1.5 font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl">
          {page} / {totalPages}
        </span>
        <button
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page === totalPages}
          className="btn-secondary !px-2.5 !py-1.5 disabled:opacity-40"
          aria-label="Next page"
        >
          <FiChevronRight />
        </button>
      </div>
    </div>
  );
}