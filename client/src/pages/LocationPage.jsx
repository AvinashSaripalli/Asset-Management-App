import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  fetchLocations,
  createLocation,
  updateLocation,
  deleteLocation,
} from '../features/locations/locationSlice';
import PageHeader from '../components/common/PageHeader';
import Modal from '../components/common/Modal';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { SkeletonTable } from '../components/common/Skeleton';
import { FiMapPin, FiPlus, FiEdit, FiTrash2, FiBox, FiHome } from 'react-icons/fi';
import toast from 'react-hot-toast';

const locationColors = [
  'from-emerald-500 to-teal-600',
  'from-sky-500 to-blue-600',
  'from-amber-500 to-orange-600',
  'from-violet-500 to-purple-600',
];

export default function LocationPage() {
  const dispatch = useDispatch();
  const { locations, loading } = useSelector((state) => state.locations);
  const { user } = useSelector((state) => state.auth);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formData, setFormData] = useState({ name: '', building: '', floor: '', room: '' });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const canManage = ['ADMIN', 'MANAGER'].includes(user?.role);
  const canDelete = user?.role === 'ADMIN';

  useEffect(() => {
    dispatch(fetchLocations());
  }, [dispatch]);

  const openCreate = () => {
    setEditing(null);
    setFormData({ name: '', building: '', floor: '', room: '' });
    setShowModal(true);
  };

  const openEdit = (loc) => {
    setEditing(loc);
    setFormData({
      name: loc.name,
      building: loc.building || '',
      floor: loc.floor || '',
      room: loc.room || '',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name) {
      toast.error('Location name is required');
      return;
    }

    let result;
    if (editing) {
      result = await dispatch(updateLocation({ id: editing.id, data: formData }));
    } else {
      result = await dispatch(createLocation(formData));
    }

    if (createLocation.fulfilled.match(result) || updateLocation.fulfilled.match(result)) {
      toast.success(editing ? 'Location updated' : 'Location created');
      setShowModal(false);
    } else {
      toast.error(result.payload || 'Failed to save location');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const result = await dispatch(deleteLocation(deleteTarget.id));
    setDeleting(false);
    setDeleteTarget(null);
    if (deleteLocation.fulfilled.match(result)) {
      toast.success('Location deleted');
    } else {
      toast.error(result.payload || 'Failed to delete');
    }
  };

  return (
    <div>
      <PageHeader
        title="Locations"
        subtitle="Track where your assets are stored"
        actions={
          canManage && (
            <button onClick={openCreate} className="btn-primary">
              <FiPlus className="text-base" /> Add Location
            </button>
          )
        }
      />

      <div className="card overflow-hidden">
        {loading ? (
          <SkeletonTable rows={5} columns={4} />
        ) : locations.length === 0 ? (
          <EmptyState
            icon={FiMapPin}
            title="No locations yet"
            message="Add locations to track where assets are stored"
            action={
              canManage && (
                <button onClick={openCreate} className="btn-primary">
                  <FiPlus className="text-base" /> Add Location
                </button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50 text-left text-[11px] text-slate-500 uppercase tracking-wider">
                  <th className="px-6 py-3.5 font-semibold">Location</th>
                  <th className="px-6 py-3.5 font-semibold">Building</th>
                  <th className="px-6 py-3.5 font-semibold">Floor</th>
                  <th className="px-6 py-3.5 font-semibold">Room</th>
                  <th className="px-6 py-3.5 font-semibold">Assets</th>
                  <th className="px-6 py-3.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {locations.map((loc, idx) => (
                  <tr key={loc.id} className="border-t border-slate-50 hover:bg-slate-50/60 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${locationColors[idx % locationColors.length]} flex items-center justify-center text-white shadow-sm`}>
                          <FiMapPin className="text-lg" />
                        </div>
                        <span className="font-medium text-slate-800">{loc.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-1.5 text-sm text-slate-600">
                        {loc.building && <FiHome className="text-slate-400" />}
                        {loc.building || '—'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-500">{loc.floor || '—'}</td>
                    <td className="px-6 py-4 text-sm text-slate-500">{loc.room || '—'}</td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 text-emerald-600 rounded-full text-xs font-medium">
                        <FiBox className="text-xs" />
                        {loc._count?.assets || 0}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-1">
                        {canManage && (
                          <button
                            onClick={() => openEdit(loc)}
                            className="p-2 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                            title="Edit"
                          >
                            <FiEdit />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => setDeleteTarget(loc)}
                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Delete"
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

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editing ? 'Edit Location' : 'Add Location'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Name *</label>
            <div className="relative">
              <FiMapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="input pl-10"
                placeholder="e.g. Head Office"
                autoFocus
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="label">Building</label>
              <input
                type="text"
                value={formData.building}
                onChange={(e) => setFormData({ ...formData, building: e.target.value })}
                className="input"
                placeholder="Bldg A"
              />
            </div>
            <div>
              <label className="label">Floor</label>
              <input
                type="text"
                value={formData.floor}
                onChange={(e) => setFormData({ ...formData, floor: e.target.value })}
                className="input"
                placeholder="5"
              />
            </div>
            <div>
              <label className="label">Room</label>
              <input
                type="text"
                value={formData.room}
                onChange={(e) => setFormData({ ...formData, room: e.target.value })}
                className="input"
                placeholder="501"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">{editing ? 'Update' : 'Create'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete location?"
        message={`This will delete "${deleteTarget?.name}". Assets at this location will become unassigned.`}
      />
    </div>
  );
}
