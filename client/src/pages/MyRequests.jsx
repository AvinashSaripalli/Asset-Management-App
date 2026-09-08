import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import {
  fetchMyRequests,
  processRequestAction,
} from '../features/requests/requestSlice';
import PageHeader from '../components/common/PageHeader';
import EmptyState from '../components/common/EmptyState';
import RequestStatusBadge from '../components/requests/RequestStatusBadge';
import RequestDetailModal from '../components/requests/RequestDetailModal';
import { SkeletonTable } from '../components/common/Skeleton';
import { FiInbox, FiPlus, FiUser, FiBriefcase, FiClock } from 'react-icons/fi';
import { formatDate } from '../utils/helpers';
import toast from 'react-hot-toast';

export default function MyRequests() {
  const dispatch = useDispatch();
  const { myRequests, loading, actionLoading } = useSelector((state) => state.requests);
  const { user } = useSelector((state) => state.auth);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    dispatch(fetchMyRequests());
  }, [dispatch]);

  const handleAction = async (action, payload) => {
    if (!selected) return;
    const result = await dispatch(processRequestAction({ id: selected.id, action, payload }));
    if (processRequestAction.fulfilled.match(result)) {
      toast.success('Request updated');
      setSelected(null);
      dispatch(fetchMyRequests());
    } else {
      toast.error(result.payload || 'Action failed');
    }
  };

  return (
    <div>
      <PageHeader
        title="My Requests"
        subtitle="Track every asset request you submitted or need to act on"
        actions={
          <Link to="/requests/new" className="btn-primary">
            <FiPlus className="text-base" /> New Request
          </Link>
        }
      />

      <div className="card overflow-hidden">
        {loading ? (
          <SkeletonTable rows={6} columns={5} />
        ) : myRequests.length === 0 ? (
          <EmptyState
            icon={FiInbox}
            title="No requests yet"
            message="Submit a new asset request to get started"
            action={
              <Link to="/requests/new" className="btn-primary">
                <FiPlus className="text-base" /> New Request
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50 text-left text-[11px] text-slate-500 uppercase tracking-wider">
                  <th className="px-6 py-3.5 font-semibold">Request</th>
                  <th className="px-6 py-3.5 font-semibold">Category</th>
                  <th className="px-6 py-3.5 font-semibold">Employee</th>
                  <th className="px-6 py-3.5 font-semibold">Status</th>
                  <th className="px-6 py-3.5 font-semibold">Submitted</th>
                  <th className="px-6 py-3.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {myRequests.map((r) => (
                  <tr key={r.id} className="border-t border-slate-50 hover:bg-slate-50/60 transition-colors">
                    <td className="px-6 py-4">
                      <p className="font-medium text-slate-800 text-sm">
                        {r.requestTypeLabel || r.requestType}
                      </p>
                      <p className="text-xs text-slate-400">{r.company}</p>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600">{r.categoryName || '—'}</td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-1.5 text-sm text-slate-600">
                        <FiUser className="text-slate-400" />
                        {r.assignedEmployee?.name || r.requester?.name || '—'}
                      </span>
                    </td>
                    <td className="px-6 py-4"><RequestStatusBadge status={r.status} /></td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-1.5 text-sm text-slate-500">
                        <FiClock className="text-slate-400" /> {formatDate(r.createdAt)}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex justify-end">
                        <button onClick={() => setSelected(r)} className="btn-secondary !py-2 !px-4 text-xs">
                          {r.status === 'employee_pending' ? 'Accept / Decline' : 'View'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && (
        <RequestDetailModal
          request={selected}
          user={user}
          onAction={handleAction}
          actionLoading={actionLoading}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
