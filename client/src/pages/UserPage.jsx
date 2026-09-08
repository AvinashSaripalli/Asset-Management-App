import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import API from '../services/api';
import PageHeader from '../components/common/PageHeader';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { SkeletonTable } from '../components/common/Skeleton';
import { FiUsers, FiTrash2, FiShield } from 'react-icons/fi';
import { formatDate } from '../utils/helpers';
import { roleOptions } from '../utils/options';
import toast from 'react-hot-toast';

export default function UserPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const { user: currentUser } = useSelector((state) => state.auth);

  const fetchUsers = async () => {
    try {
      const response = await API.get('/users');
      setUsers(response.data.data);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleRoleChange = async (userId, role) => {
    try {
      await API.put(`/users/${userId}/role`, { role });
      toast.success('User role updated');
      fetchUsers();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update role');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await API.delete(`/users/${deleteTarget.id}`);
      toast.success('User deleted');
      fetchUsers();
      setDeleteTarget(null);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete user');
    } finally {
      setDeleting(false);
    }
  };

  const roleColors = {
    ADMIN: 'bg-red-100 text-red-700',
    MANAGER: 'bg-amber-100 text-amber-700',
    HR: 'bg-pink-100 text-pink-700',
    IT: 'bg-sky-100 text-sky-700',
    ACCOUNTS: 'bg-violet-100 text-violet-700',
    VIEWER: 'bg-emerald-100 text-emerald-700',
  };

  const avatarColors = [
    'from-indigo-500 to-violet-600',
    'from-emerald-500 to-teal-600',
    'from-amber-500 to-orange-600',
    'from-sky-500 to-blue-600',
    'from-pink-500 to-rose-600',
  ];

  return (
    <div>
      <PageHeader
        title="Users"
        subtitle={
          <span className="inline-flex items-center gap-1.5">
            <FiShield className="text-indigo-500" />
            Manage user accounts and access levels
          </span>
        }
      />

      <div className="card overflow-hidden">
        {loading ? (
          <SkeletonTable rows={5} columns={4} />
        ) : users.length === 0 ? (
          <EmptyState icon={FiUsers} title="No users found" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50 text-left text-[11px] text-slate-500 uppercase tracking-wider">
                  <th className="px-6 py-3.5 font-semibold">User</th>
                  <th className="px-6 py-3.5 font-semibold">Role</th>
                  <th className="px-6 py-3.5 font-semibold">Assets Created</th>
                  <th className="px-6 py-3.5 font-semibold">Joined</th>
                  <th className="px-6 py-3.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u, idx) => (
                  <tr key={u.id} className="border-t border-slate-50 hover:bg-slate-50/60 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-full bg-gradient-to-br ${avatarColors[idx % avatarColors.length]} flex items-center justify-center text-white font-semibold text-sm shadow-sm`}>
                          {u.name?.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-slate-800">
                            {u.name}
                            {u.id === currentUser?.id && (
                              <span className="ml-2 text-[11px] px-1.5 py-0.5 bg-indigo-50 text-indigo-600 rounded-md font-medium">
                                you
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-slate-400">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        disabled={u.id === currentUser?.id}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border-0 focus:outline-none focus:ring-2 focus:ring-indigo-200 disabled:opacity-60 cursor-pointer ${roleColors[u.role]}`}
                      >
                        {roleOptions.map((r) => (
                          <option key={r.value} value={r.value}>{r.label}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-2.5 py-1 bg-indigo-50 text-indigo-600 rounded-full text-xs font-medium">
                        {u._count?.createdAssets || 0} assets
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-500">
                      {formatDate(u.createdAt)}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex justify-end">
                        {u.id !== currentUser?.id && (
                          <button
                            onClick={() => setDeleteTarget(u)}
                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Delete user"
                          >
                            <FiTrash2 />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete user?"
        message={`This will permanently delete "${deleteTarget?.name}" and revoke their access. This action cannot be undone.`}
      />
    </div>
  );
}
