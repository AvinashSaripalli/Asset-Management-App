import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import {
  FiShoppingCart,
  FiFileText,
  FiCheckCircle,
  FiTruck,
  FiPlus,
  FiAlertCircle,
  FiDollarSign,
  FiClock,
  FiExternalLink,
} from 'react-icons/fi';
import { Link, useNavigate } from 'react-router-dom';
import API from '../services/api';
import toast from 'react-hot-toast';
import Spinner from '../components/common/Spinner';

export default function ProcurementPage() {
  const { user } = useSelector((state) => state.auth);
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Modal edit form state
  const [poNumber, setPoNumber] = useState('');
  const [vendor, setVendor] = useState('');
  const [purchaseCost, setPurchaseCost] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [comment, setComment] = useState('');

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const res = await API.get('/procurements');
      setOrders(res.data.data || []);
    } catch (err) {
      toast.error('Failed to load procurement orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const openActionModal = (order) => {
    setSelectedOrder(order);
    setPoNumber(order.poNumber || `PO-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`);
    setVendor(order.vendor || '');
    setPurchaseCost(order.purchaseCost || order.estimatedCost || '');
    setCurrency(order.currency || 'INR');
    setComment('');
    setModalOpen(true);
  };

  const handleUpdate = async (action) => {
    if (!selectedOrder) return;
    try {
      await API.patch(`/procurements/${selectedOrder.id}`, {
        poNumber,
        vendor,
        purchaseCost,
        currency,
        procurementComment: comment,
        action,
      });
      toast.success('Procurement order updated successfully');
      setModalOpen(false);
      fetchOrders();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Update failed');
    }
  };

  const filteredOrders = orders.filter((o) => {
    if (filterStatus === 'all') return true;
    return o.status === filterStatus;
  });

  const getStatusBadge = (status) => {
    const map = {
      procurement_manager_pending: { label: 'Pending Manager Approval', color: 'bg-amber-100 text-amber-800' },
      it_procurement_pending: { label: 'IT Purchase Setup', color: 'bg-blue-100 text-blue-800' },
      accounts_pending: { label: 'Accounts PO & Checklist', color: 'bg-purple-100 text-purple-800' },
      payment_approval_pending: { label: 'Pending Payment Approval', color: 'bg-yellow-100 text-yellow-800' },
      payment_approved: { label: 'Payment Approved', color: 'bg-teal-100 text-teal-800' },
      procurement_delivered: { label: 'Asset Delivered (Pending IT)', color: 'bg-sky-100 text-sky-800' },
      it_delivery_check: { label: 'Delivery Verification', color: 'bg-indigo-100 text-indigo-800' },
      asset_registration: { label: 'Ready for Registration', color: 'bg-emerald-100 text-emerald-800 font-bold' },
      closed: { label: 'Completed', color: 'bg-slate-100 text-slate-700' },
    };
    const b = map[status] || { label: status, color: 'bg-slate-100 text-slate-700' };
    return <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${b.color}`}>{b.label}</span>;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center text-2xl font-bold">
            <FiShoppingCart />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Procurement Management</h1>
            <p className="text-xs text-slate-500">
              Commercial execution, purchase orders, accounts checklists & delivery verification
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/requests/new"
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors"
          >
            <FiPlus /> New Procurement Request
          </Link>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        {[
          { id: 'all', label: 'All Orders' },
          { id: 'procurement_manager_pending', label: 'Pending Manager' },
          { id: 'accounts_pending', label: 'Accounts Checklist' },
          { id: 'payment_approval_pending', label: 'Payment Pending' },
          { id: 'procurement_delivered', label: 'Delivered' },
          { id: 'asset_registration', label: 'Ready to Register' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilterStatus(tab.id)}
            className={`px-3.5 py-2 rounded-xl font-medium transition-all whitespace-nowrap ${
              filterStatus === tab.id
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Orders Table */}
      {loading ? (
        <div className="py-12 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
          <FiShoppingCart className="mx-auto text-4xl text-slate-300 mb-2" />
          <p className="text-sm font-semibold text-slate-700">No procurement orders found</p>
          <p className="text-xs text-slate-400 mt-1">Orders flow here when new purchase requests are raised or stock checks fail.</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase">
                <tr>
                  <th className="py-3 px-4">PO & Request Details</th>
                  <th className="py-3 px-4">Category & Specs</th>
                  <th className="py-3 px-4">Vendor & Cost</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{o.poNumber || 'PO Pending'}</div>
                      <div className="text-[11px] text-slate-500">
                        Company: <span className="font-semibold">{o.company}</span> • Req: {o.requester?.name}
                      </div>
                      {o.assignedEmployee && (
                        <div className="text-[11px] text-indigo-600 font-medium">
                          For: {o.assignedEmployee.name} ({o.assignedEmployee.department})
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800">{o.categoryName || 'Equipment'}</div>
                      <div className="text-[11px] text-slate-500 truncate max-w-xs">
                        {o.requesterComment || 'Direct requisition'}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">
                        {o.currency || 'INR'} {Number(o.purchaseCost || o.estimatedCost || 0).toLocaleString()}
                      </div>
                      <div className="text-[11px] text-slate-500">{o.vendor || 'Vendor to be selected'}</div>
                    </td>
                    <td className="py-3 px-4">{getStatusBadge(o.status)}</td>
                    <td className="py-3 px-4 text-right space-x-2">
                      {o.status === 'asset_registration' ? (
                        <button
                          onClick={() => navigate(`/assets/new?company=${o.company}&poNumber=${o.poNumber || ''}&cost=${o.purchaseCost || ''}&vendor=${o.vendor || ''}`)}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold shadow-sm text-xs"
                        >
                          Register Asset Now
                        </button>
                      ) : (
                        <button
                          onClick={() => openActionModal(o)}
                          className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-medium text-xs"
                        >
                          Process / PO
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Process Modal */}
      {modalOpen && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Procurement Action Form</h3>
                <p className="text-xs text-slate-400">Order ID: {selectedOrder.id.slice(0, 8)}</p>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold"
              >
                &times;
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="col-span-2 sm:col-span-1">
                <label className="font-semibold text-slate-700 block mb-1">Purchase Order (PO) #</label>
                <input
                  type="text"
                  value={poNumber}
                  onChange={(e) => setPoNumber(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
                  placeholder="e.g. PO-2024-101"
                />
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label className="font-semibold text-slate-700 block mb-1">Selected Vendor</label>
                <input
                  type="text"
                  value={vendor}
                  onChange={(e) => setVendor(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
                  placeholder="e.g. Dell Enterprise India"
                />
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label className="font-semibold text-slate-700 block mb-1">Agreed Cost</label>
                <input
                  type="number"
                  value={purchaseCost}
                  onChange={(e) => setPurchaseCost(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
                  placeholder="150000"
                />
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label className="font-semibold text-slate-700 block mb-1">Currency</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                </select>
              </div>

              <div className="col-span-2">
                <label className="font-semibold text-slate-700 block mb-1">Approver / Audit Remarks</label>
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  rows="2"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
                  placeholder="Notes on quotes, specifications, or delivery check..."
                />
              </div>
            </div>

            {/* Stage Actions */}
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2 text-xs">
              <button
                onClick={() => handleUpdate('save')}
                className="px-3 py-2 border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 font-medium"
              >
                Save Draft
              </button>

              {['ADMIN', 'ACCOUNTS'].includes(user?.role) && selectedOrder.status === 'accounts_pending' && (
                <button
                  onClick={() => handleUpdate('request_payment_approval')}
                  className="px-3 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-semibold shadow-sm"
                >
                  Pass Checklist & Request Payment
                </button>
              )}

              {['ADMIN', 'MANAGER'].includes(user?.role) && selectedOrder.status === 'payment_approval_pending' && (
                <button
                  onClick={() => handleUpdate('approve_payment')}
                  className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold shadow-sm"
                >
                  Approve Payment
                </button>
              )}

              {['ADMIN', 'IT', 'ACCOUNTS'].includes(user?.role) && ['payment_approved', 'accounts_pending'].includes(selectedOrder.status) && (
                <button
                  onClick={() => handleUpdate('mark_delivered')}
                  className="px-3 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-semibold shadow-sm"
                >
                  Mark Received from Vendor
                </button>
              )}

              {['ADMIN', 'IT'].includes(user?.role) && selectedOrder.status === 'procurement_delivered' && (
                <button
                  onClick={() => handleUpdate('verify_delivery')}
                  className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold shadow-sm"
                >
                  Verify Delivery & Trigger Registration
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
