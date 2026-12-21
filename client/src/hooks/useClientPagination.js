import { useMemo, useState } from 'react';

export default function useClientPagination(rows, initialPageSize = 10) {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSizeState] = useState(initialPageSize);
  const list = rows || [];
  const maxPage = Math.max(0, Math.ceil(list.length / pageSize) - 1);
  const current = Math.min(page, maxPage);
  const paged = useMemo(
    () => list.slice(current * pageSize, current * pageSize + pageSize),
    [list, current, pageSize]
  );

  const setPageSize = (size) => {
    setPageSizeState(size);
    setPage(0);
  };

  return { paged, count: list.length, page: current, pageSize, setPage, setPageSize };
}
