import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { createAssetRequest } from '../features/requests/requestSlice';
import { fetchCategories } from '../features/categories/categorySlice';
import { fetchAssetMeta } from '../features/assets/assetSlice';
import API from '../services/api';
import PageHeader from '../components/common/PageHeader';
import { FiSend, FiBox, FiUser, FiBriefcase, FiTag } from 'react-icons/fi';
import toast from 'react-hot-toast';

export default function NewRequest() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const { categories } = useSelector((state) => state.categories);
  const { meta } = useSelector((state) => state.assets);

  const companies = meta?.companies || [];

  const [users, setUsers] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    requestType: 'new_asset_assignment',
    company: '',
    categoryId: '',
    assignedEmployeeId: user?.id || '',
    quantity: 1,
    estimatedCost: '',
    requesterComment: '',
  });

  useEffect(() => {
    dispatch(fetchCategories());
    dispatch(fetchAssetMeta());
    API.get('/users/directory')
      .then((res) => setUsers(res.data.data))
      .catch(() => {});
  }, [dispatch]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.company) return toast.error('Please select a company');
    if (!form.categoryId) return toast.error('Please select an asset category');

    setSubmitting(true);
    const payload = {
      requestType: form.requestType,
      company: form.company,
      categoryId: form.categoryId,
      assignedEmployeeId: form.assignedEmployeeId || null,
      quantity: form.quantity || 1,
      estimatedCost: form.estimatedCost === '' ? null : Number(form.estimatedCost),
      requesterComment: form.requesterComment,
    };
    const result = await dispatch(createAssetRequest(payload));
    setSubmitting(false);
    if (createAssetRequest.fulfilled.match(result)) {
      toast.success('Asset request submitted');
      navigate('/my-requests');
    } else {
      toast.error(result.payload || 'Failed to submit request');
    }
  };

  return (
    <div>
      <PageHeader
        title="New Asset Request"
        subtitle="Request assignment of an existing asset or raise a procurement request"
      />

      <div className="card p-6 max-w-3xl">
        {/* Request type toggle */}
        <div className="mb-6">
          <label className="label">Request Type</label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, requestType: 'new_asset_assignment' }))}
              className={`p-4 rounded-2xl border-2 text-left transition-all ${
                form.requestType === 'new_asset_assignment'
                  ? 'border-indigo-500 bg-indigo-50'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                <FiBox className="text-indigo-500" />
                <span className="font-semibold text-slate-800">Asset Assignment</span>
              </div>
              <p className="text-xs text-slate-500">Assign an already-registered asset to an employee</p>
            </button>
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, requestType: 'new_asset_procurement' }))}
              className={`p-4 rounded-2xl border-2 text-left transition-all ${
                form.requestType === 'new_asset_procurement'
                  ? 'border-indigo-500 bg-indigo-50'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                <FiBriefcase className="text-indigo-500" />
                <span className="font-semibold text-slate-800">Procurement</span>
              </div>
              <p className="text-xs text-slate-500">Purchase a new asset (needs manager + accounts approval)</p>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Company *</label>
              <div className="relative">
                <FiBriefcase className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <select name="company" value={form.company} onChange={handleChange} className="input pl-10" required>
                  <option value="">Select company</option>
                  {companies.map((c) => (
                    <option key={c.code} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="label">Asset Category *</label>
              <div className="relative">
                <FiTag className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <select name="categoryId" value={form.categoryId} onChange={handleChange} className="input pl-10" required>
                  <option value="">Select category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="label">
              Employee <span className="text-xs text-slate-400">(defaults to you)</span>
            </label>
            <div className="relative">
              <FiUser className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <select
                name="assignedEmployeeId"
                value={form.assignedEmployeeId}
                onChange={handleChange}
                className="input pl-10"
              >
                <option value="">— Select employee —</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Quantity</label>
              <input
                type="number"
                name="quantity"
                value={form.quantity}
                onChange={handleChange}
                className="input"
                min="1"
              />
            </div>
            {form.requestType === 'new_asset_procurement' && (
              <div>
                <label className="label">Estimated Cost ({'INR'})</label>
                <input
                  type="number"
                  name="estimatedCost"
                  value={form.estimatedCost}
                  onChange={handleChange}
                  className="input"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                />
              </div>
            )}
          </div>

          <div>
            <label className="label">Comment / Justification</label>
            <textarea
              name="requesterComment"
              value={form.requesterComment}
              onChange={handleChange}
              className="input"
              rows="3"
              placeholder="Provide a brief justification for this request"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => navigate(-1)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary" disabled={submitting}>
              <FiSend className="text-base" /> {submitting ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
