import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import {
  FiSettings,
  FiSave,
  FiDollarSign,
  FiMaximize,
  FiShield,
  FiLayers,
  FiCheck,
  FiPlus,
  FiTrash2,
} from 'react-icons/fi';
import API from '../services/api';
import toast from 'react-hot-toast';
import Spinner from '../components/common/Spinner';

export default function SettingsPage() {
  const { user } = useSelector((state) => state.auth);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [defaultCurrency, setDefaultCurrency] = useState('INR');
  const [qrBaseUrl, setQrBaseUrl] = useState('http://localhost:5173/asset-view');
  const [companies, setCompanies] = useState([]);
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const res = await API.get('/settings');
      const val = res.data.data || {};
      setDefaultCurrency(val.defaultCurrency || 'INR');
      setQrBaseUrl(val.qrBaseUrl || 'http://localhost:5173/asset-view');
      setCompanies(val.companies || []);
    } catch (err) {
      toast.error('Failed to load settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSave = async () => {
    try {
      setSaving(true);
      await API.put('/settings', {
        defaultCurrency,
        qrBaseUrl,
        companies,
      });
      toast.success('System configuration saved');
    } catch (err) {
      toast.error('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const addCompany = () => {
    if (!newCode || !newName) {
      toast.error('Enter both company code and full name');
      return;
    }
    const cleanCode = newCode.toUpperCase().trim();
    if (companies.some((c) => c.code === cleanCode)) {
      toast.error('Company code already exists');
      return;
    }
    setCompanies([...companies, { code: cleanCode, name: newName.trim() }]);
    setNewCode('');
    setNewName('');
    toast.success(`Entity ${cleanCode} added. Click Save Changes.`);
  };

  const removeCompany = (code) => {
    if (companies.length <= 1) {
      toast.error('At least one legal entity must remain');
      return;
    }
    setCompanies(companies.filter((c) => c.code !== code));
    toast.success(`Entity removed. Click Save Changes.`);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-slate-100 text-slate-700 rounded-xl flex items-center justify-center text-2xl font-bold">
            <FiSettings />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">System Administration & Settings</h1>
            <p className="text-xs text-slate-500">
              Configure global default currency, QR tag base URL, and corporate legal entities.
            </p>
          </div>
        </div>

        {user?.role === 'ADMIN' && (
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors"
          >
            <FiSave /> {saving ? 'Saving...' : 'Save Configuration'}
          </button>
        )}
      </div>

      {loading ? (
        <div className="py-12 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : (
        <div className="space-y-6 text-xs">
          {/* Section 1: Financial & Tag Settings */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <FiDollarSign className="text-indigo-600" /> Commercial & Audit Defaults
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Default Purchase Currency</label>
                <select
                  value={defaultCurrency}
                  onChange={(e) => setDefaultCurrency(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
                >
                  <option value="INR">INR (₹) - Indian Rupee</option>
                  <option value="USD">USD ($) - US Dollar</option>
                  <option value="EUR">EUR (€) - Euro</option>
                </select>
                <p className="text-[11px] text-slate-400 mt-1">Default currency applied across new procurement POs and asset registers.</p>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">QR Code Base Target URL</label>
                <input
                  type="text"
                  value={qrBaseUrl}
                  onChange={(e) => setQrBaseUrl(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">External QR scan target for mobile floor audits and tag lookups.</p>
              </div>
            </div>
          </div>

          {/* Section 2: Legal Entities / Companies */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <FiLayers className="text-indigo-600" /> Corporate Legal Entities (Companies)
            </h3>
            <p className="text-slate-500">
              Each asset is registered under a company code, which prefixes the auto-generated Asset ID ({'{COMPANY_CODE}-{NNN}'}).
            </p>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {companies.map((c) => (
                <div key={c.code} className="flex items-center justify-between p-3 bg-white hover:bg-slate-50">
                  <div>
                    <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded mr-2">
                      {c.code}
                    </span>
                    <span className="font-semibold text-slate-800">{c.name}</span>
                  </div>
                  {user?.role === 'ADMIN' && (
                    <button
                      onClick={() => removeCompany(c.code)}
                      className="text-slate-400 hover:text-rose-600 p-1 rounded transition-colors"
                      title="Delete entity"
                    >
                      <FiTrash2 />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {user?.role === 'ADMIN' && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row gap-2 items-center">
                <input
                  type="text"
                  placeholder="Code (e.g. KNPL-DEL)"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  className="w-full sm:w-36 px-3 py-2 border border-slate-200 rounded-xl bg-white uppercase font-mono"
                />
                <input
                  type="text"
                  placeholder="Legal Entity Name (e.g. KN Digital Delhi)"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full sm:flex-1 px-3 py-2 border border-slate-200 rounded-xl bg-white"
                />
                <button
                  type="button"
                  onClick={addCompany}
                  className="w-full sm:w-auto px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold shadow-sm flex items-center justify-center gap-1"
                >
                  <FiPlus /> Add Entity
                </button>
              </div>
            )}
          </div>

          {/* Section 3: Approver Roles Reference Guide */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <FiShield className="text-indigo-600" /> Approver Groups & Permission Architecture
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {[
                { role: 'Admin (Asset Manager)', desc: 'Super-role: Full administrative control, edit/delete any asset, system config' },
                { role: 'HR Approvers', desc: 'Verify request justification; initiate returns, onboarding, and leaver exit recovery' },
                { role: 'IT Approvers', desc: 'Inventory verification, reserve assets, PO setup, repairs processing, disposal' },
                { role: 'Managers', desc: 'Primary approval gate: Asset requests, repairs, returns, transfers, disposals & final sign-off' },
                { role: 'Accounts', desc: 'Procurement PO checklist, quotation approval, repair cost sign-off & invoice verification' },
                { role: 'General Employee (Viewer)', desc: 'View assets, submit requests, view personal tracker, digital acceptance sign-off' },
              ].map((r, i) => (
                <div key={i} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                  <p className="font-bold text-slate-800">{r.role}</p>
                  <p className="text-[11px] text-slate-500 leading-relaxed">{r.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
