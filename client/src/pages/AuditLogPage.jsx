import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchAuditLogs } from '../features/audit/auditSlice';
import PageHeader from '../components/common/PageHeader';
import EmptyState from '../components/common/EmptyState';
import { SkeletonTable } from '../components/common/Skeleton';
import { FiFileText, FiShield, FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import { formatDateTime } from '../utils/helpers';
import { ACTION_COLORS } from '../utils/constants';

const ENTITY_ICONS = {
  ASSET: 'bg-indigo-50 text-indigo-600',
  CATEGORY: 'bg-violet-50 text-violet-600',
  LOCATION: 'bg-emerald-50 text-emerald-600',
  USER: 'bg-sky-50 text-sky-600',
  MAINTENANCE: 'bg-amber-50 text-amber-600',
};

export default function AuditLogPage() {
  const dispatch = useDispatch();
  const { logs, pagination, loading } = useSelector((state) => state.audit);
  const [entityType, setEntityType] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    dispatch(fetchAuditLogs({ entityType, page, limit: 20 }));
  }, [dispatch, entityType, page]);

  const actionDot = {
    CREATE: 'bg-emerald-500',
    UPDATE: 'bg-blue-500',
    DELETE: 'bg-red-500',
    LOGIN: 'bg-purple-500',
    LOGOUT: 'bg-gray-500',
    MAINTENANCE: 'bg-amber-500',
  };

  return (
    <div>
      <PageHeader
        title="Audit Log"
        subtitle={
          <span className="inline-flex items-center gap-1.5">
            <FiShield className="text-indigo-500" />
            Complete history of actions in the system
          </span>
        }
      />

      <div className="card p-4 mb-4">
        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="w-full sm:w-64">
            <label className="label">Filter by entity</label>
            <select
              value={entityType}
              onChange={(e) => { setEntityType(e.target.value); setPage(1); }}
              className="input"
            >
              <option value="">All Entities</option>
              <option value="ASSET">Asset</option>
              <option value="CATEGORY">Category</option>
              <option value="LOCATION">Location</option>
              <option value="USER">User</option>
              <option value="MAINTENANCE">Maintenance</option>
            </select>
          </div>
          <p className="text-sm text-slate-400 mb-2.5">
            {pagination.total} total entries
          </p>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <SkeletonTable rows={6} columns={4} />
        ) : logs.length === 0 ? (
          <EmptyState icon={FiFileText} title="No audit logs found" message="No actions have been recorded matching your filters." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50 text-left text-[11px] text-slate-500 uppercase tracking-wider">
                  <th className="px-6 py-3.5 font-semibold">Action</th>
                  <th className="px-6 py-3.5 font-semibold">User</th>
                  <th className="px-6 py-3.5 font-semibold">Entity</th>
                  <th className="px-6 py-3.5 font-semibold">Timestamp</th>
                  <th className="px-6 py-3.5 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} className="border-t border-slate-50 hover:bg-slate-50/60 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${actionDot[log.action] || 'bg-slate-400'}`} />
                        <span className={`badge ${ACTION_COLORS[log.action] || 'bg-slate-100 text-slate-600'}`}>
                          {log.action}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-sm font-medium text-slate-800">{log.user?.name || 'System'}</p>
                      <p className="text-xs text-slate-400">{log.user?.email}</p>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${ENTITY_ICONS[log.entityType] || 'bg-slate-100 text-slate-600'}`}>
                        {log.entityType}
                      </span>
                      {log.entityId && (
                        <p className="text-xs text-slate-400 font-mono mt-1">{log.entityId.slice(0, 8)}...</p>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-500 whitespace-nowrap">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="px-6 py-4 max-w-xs">
                      {log.details && Object.keys(log.details).length > 0 ? (
                        <div className="bg-slate-50 border border-slate-100 rounded-lg p-2.5">
                          <pre className="text-[11px] text-slate-600 font-mono overflow-x-auto leading-relaxed">
                            {JSON.stringify(log.details, null, 2)}
                          </pre>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {pagination.totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4">
          <p className="text-sm text-slate-500">
            Page <span className="font-medium text-slate-700">{pagination.page}</span> of{' '}
            <span className="font-medium text-slate-700">{pagination.totalPages}</span>
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              className="btn-secondary !px-3 disabled:opacity-40"
            >
              <FiChevronLeft />
            </button>
            <span className="px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-xl">
              {pagination.page} / {pagination.totalPages}
            </span>
            <button
              onClick={() => setPage(Math.min(pagination.totalPages, page + 1))}
              disabled={page === pagination.totalPages}
              className="btn-secondary !px-3 disabled:opacity-40"
            >
              <FiChevronRight />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
