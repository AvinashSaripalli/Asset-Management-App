import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import {
  FiUserPlus,
  FiPlus,
  FiCheckCircle,
  FiXCircle,
  FiMail,
  FiKey,
  FiBox,
  FiCode,
  FiCheck,
} from 'react-icons/fi';
import API from '../services/api';
import toast from 'react-hot-toast';
import Spinner from '../components/common/Spinner';

export default function OnboardingPage() {
  const { user } = useSelector((state) => state.auth);
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [employeeName, setEmployeeName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('Software Engineering');
  const [designation, setDesignation] = useState('Senior Software Engineer');
  const [location, setLocation] = useState('KNPL Head Office');
  const [joiningDate, setJoiningDate] = useState('');
  const [company, setCompany] = useState('KNPL');
  const [managerName, setManagerName] = useState('Ananya Roy');
  const [hrNotes, setHrNotes] = useState('');
  const [assetReq, setAssetReq] = useState('16-inch M3 Max MacBook Pro + 27-inch 4K Monitor');
  const [softwareReq, setSoftwareReq] = useState('Slack, GitHub Enterprise, Docker, JetBrains');
  const [submitting, setSubmitting] = useState(false);

  const fetchOnboardings = async () => {
    try {
      setLoading(true);
      const res = await API.get('/onboarding');
      setList(res.data.data || []);
    } catch (err) {
      toast.error('Failed to load onboarding requests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOnboardings();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!employeeName || !email || !joiningDate) {
      toast.error('Please enter employee name, email and joining date');
      return;
    }
    try {
      setSubmitting(true);
      await API.post('/onboarding', {
        employeeName,
        email,
        phone,
        department,
        designation,
        location,
        joiningDate,
        company,
        managerName,
        hrNotes,
        assetRequirement: assetReq,
        softwareRequirement: softwareReq,
      });
      toast.success('New employee onboarding workflow created');
      setModalOpen(false);
      setEmployeeName('');
      setEmail('');
      fetchOnboardings();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create onboarding record');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleChecklist = async (id, field, currentValue) => {
    try {
      await API.patch(`/onboarding/${id}/checklist`, {
        [field]: !currentValue,
      });
      toast.success('Provisioning status updated');
      fetchOnboardings();
    } catch (err) {
      toast.error('Update failed');
    }
  };

  const handleCompleteOnboarding = async (id, status) => {
    try {
      await API.patch(`/onboarding/${id}/checklist`, { status });
      toast.success(`Onboarding marked as ${status}`);
      fetchOnboardings();
    } catch (err) {
      toast.error('Status change failed');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center text-2xl font-bold">
            <FiUserPlus />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Employee Onboarding Checklist</h1>
            <p className="text-xs text-slate-500">
              HR & IT joiner provisioning engine: System accounts, email, asset allocation and software licenses.
            </p>
          </div>
        </div>

        {['ADMIN', 'HR'].includes(user?.role) && (
          <button
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors"
          >
            <FiPlus /> New Joiner Intake
          </button>
        )}
      </div>

      {/* Onboarding Cards Grid */}
      {loading ? (
        <div className="py-12 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : list.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
          <FiUserPlus className="mx-auto text-4xl text-slate-300 mb-2" />
          <p className="text-sm font-semibold text-slate-700">No active onboardings</p>
          <p className="text-xs text-slate-400 mt-1">HR initiates joiners to trigger account creation and hardware issuance.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {list.map((item) => (
            <div
              key={item.id}
              className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow space-y-4 text-xs"
            >
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">{item.employeeName}</h3>
                  <p className="text-slate-500">{item.designation} • {item.department}</p>
                  <p className="text-slate-400 text-[11px]">
                    Joining: {new Date(item.joiningDate).toLocaleDateString()} • {item.company}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                    item.status === 'completed'
                      ? 'bg-emerald-100 text-emerald-800'
                      : item.status === 'in_progress'
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {item.status.replace('_', ' ')}
                </span>
              </div>

              {/* Checklist Toggles */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <p className="font-semibold text-slate-700 text-[11px] uppercase tracking-wider">
                  Provisioning Checklist (HR & IT):
                </p>

                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.systemAccountCreated}
                      onChange={() => handleToggleChecklist(item.id, 'systemAccountCreated', item.systemAccountCreated)}
                      className="rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className={item.systemAccountCreated ? 'line-through text-slate-400' : 'text-slate-700 font-medium'}>
                      System Account
                    </span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.emailAccountCreated}
                      onChange={() => handleToggleChecklist(item.id, 'emailAccountCreated', item.emailAccountCreated)}
                      className="rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className={item.emailAccountCreated ? 'line-through text-slate-400' : 'text-slate-700 font-medium'}>
                      Corporate Email
                    </span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.assetsAssigned}
                      onChange={() => handleToggleChecklist(item.id, 'assetsAssigned', item.assetsAssigned)}
                      className="rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className={item.assetsAssigned ? 'line-through text-slate-400' : 'text-slate-700 font-medium'}>
                      Assets Issued
                    </span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.softwareProvisioned}
                      onChange={() => handleToggleChecklist(item.id, 'softwareProvisioned', item.softwareProvisioned)}
                      className="rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className={item.softwareProvisioned ? 'line-through text-slate-400' : 'text-slate-700 font-medium'}>
                      Software Configured
                    </span>
                  </label>
                </div>
              </div>

              {/* Asset & Software details */}
              <div className="space-y-1 text-[11px] text-slate-600">
                {item.assetRequirement && (
                  <p>
                    <strong className="text-slate-800">Hardware:</strong> {item.assetRequirement}
                  </p>
                )}
                {item.softwareRequirement && (
                  <p>
                    <strong className="text-slate-800">Software:</strong> {item.softwareRequirement}
                  </p>
                )}
              </div>

              {/* Status Actions */}
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                {item.status !== 'completed' && (
                  <button
                    onClick={() => handleCompleteOnboarding(item.id, 'completed')}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold text-xs flex items-center gap-1"
                  >
                    <FiCheck /> Complete Joiner Onboarding
                  </button>
                )}
                {item.status === 'pending' && (
                  <button
                    onClick={() => handleCompleteOnboarding(item.id, 'rejected')}
                    className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg font-medium text-xs"
                  >
                    Decline
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Intake Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-slate-200 text-xs max-h-[90vh] overflow-y-auto">
            <div className="border-b border-slate-100 pb-2 flex justify-between items-center">
              <h3 className="font-bold text-slate-900 text-base">New Joiner Onboarding Form</h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 text-xl font-bold">
                &times;
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2 sm:col-span-1">
                  <label className="font-semibold text-slate-700 block mb-1">Employee Full Name *</label>
                  <input
                    type="text"
                    value={employeeName}
                    onChange={(e) => setEmployeeName(e.target.value)}
                    required
                    placeholder="e.g. Ramesh Chandra"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <label className="font-semibold text-slate-700 block mb-1">Official Email *</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="ramesh@example.com"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Department</label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Designation</label>
                  <input
                    type="text"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Joining Date *</label>
                  <input
                    type="date"
                    value={joiningDate}
                    onChange={(e) => setJoiningDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Legal Entity / Company</label>
                  <select
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 bg-white"
                  >
                    <option value="KNPL">KNPL (HQ)</option>
                    <option value="KNPL-BLR">KNPL-BLR (Bangalore)</option>
                    <option value="KNPL-HYD">KNPL-HYD (Hyderabad)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Required Hardware Assets</label>
                <input
                  type="text"
                  value={assetReq}
                  onChange={(e) => setAssetReq(e.target.value)}
                  placeholder="e.g. Laptop, 4K Display, Keyboard, Headset"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Software & Account Provisioning</label>
                <input
                  type="text"
                  value={softwareReq}
                  onChange={(e) => setSoftwareReq(e.target.value)}
                  placeholder="e.g. VPN, Jira, Bitrix24, Microsoft 365"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3 py-2 border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold shadow-sm"
                >
                  {submitting ? 'Submitting...' : 'Initiate Onboarding'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
