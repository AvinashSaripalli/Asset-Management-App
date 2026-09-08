import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import {
  FiSettings,
  FiSave,
  FiDollarSign,
  FiShield,
  FiLayers,
  FiPlus,
  FiTrash2,
} from 'react-icons/fi';
import API from '../services/api';
import toast from 'react-hot-toast';
import Spinner from '../components/common/Spinner';
import PageHeader from '../components/common/PageHeader';

export default function SettingsPage() {
  const { user } = useSelector((state) => state.auth);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [defaultCurrency, setDefaultCurrency] = useState('INR');
  const [qrBaseUrl, setQrBaseUrl] = useState('http://localhost:5174/asset-view');
  const [companies, setCompanies] = useState([]);
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const res = await API.get('/settings');
      const val = res.data.data || {};
      setDefaultCurrency(val.defaultCurrency || 'INR');
      setQrBaseUrl(val.qrBaseUrl || 'http://localhost:5174/asset-view');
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

  const isAdmin = user?.role === 'ADMIN';

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <PageHeader
        title="System Administration & Settings"
        subtitle="Configure global default currency, QR tag base URL, and corporate legal entities"
        actions={
          isAdmin && (
            <button onClick={handleSave} disabled={saving} className="btn-primary">
              <FiSave className="text-base" /> {saving ? 'Saving...' : 'Save Configuration'}
            </button>
          )
        }
      />

      {loading ? (
        <div className="py-16 flex justify-center">
          <Spinner size="lg" label="Loading settings…" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Financial & Tag Settings */}
          <div className="card p-6 space-y-4">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <FiDollarSign className="text-indigo-600" /> Commercial & Audit Defaults
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="label">Default Purchase Currency</label>
                <select
                  value={defaultCurrency}
                  onChange={(e) => setDefaultCurrency(e.target.value)}
                  className="input"
                >
                  <option value="INR">INR (₹) - Indian Rupee</option>
                  <option value="USD">USD ($) - US Dollar</option>
                  <option value="EUR">EUR (€) - Euro</option>
                </select>
                <p className="text-xs text-slate-400 mt-1.5">Applied to new procurement POs and asset registers.</p>
              </div>
              <div>
                <label className="label">QR Code Base Target URL</label>
                <input
                  type="text"
                  value={qrBaseUrl}
                  onChange={(e) => setQrBaseUrl(e.target.value)}
                  className="input"
                />
                <p className="text-xs text-slate-400 mt-1.5">External QR scan target for mobile floor audits and tag lookups.</p>
              </div>
            </div>
          </div>

          {/* Corporate Legal Entities */}
          <div className="card p-6 space-y-4">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <FiLayers className="text-indigo-600" /> Corporate Legal Entities (Companies)
            </h3>
            <p className="text-sm text-slate-500">
              Each asset is registered under a company code, which prefixes the auto-generated Asset ID ({'{COMPANY_CODE}-{NNN}'}).
            </p>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {companies.map((c) => (
                <div key={c.code} className="flex items-center justify-between p-3.5 bg-white hover:bg-slate-50 transition-colors">
                  <div>
                    <span className="font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-md mr-2">
                      {c.code}
                    </span>
                    <span className="font-semibold text-slate-800">{c.name}</span>
                  </div>
                  {isAdmin && (
                    <button
                      onClick={() => removeCompany(c.code)}
                      className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                      title="Delete entity"
                    >
                      <FiTrash2 className="text-sm" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {isAdmin && (
              <div className="flex flex-col sm:flex-row gap-2 items-center">
                <input
                  type="text"
                  placeholder="Code (e.g. KNPL-DEL)"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  className="w-full sm:w-40 input uppercase font-mono"
                />
                <input
                  type="text"
                  placeholder="Legal Entity Name (e.g. KN Digital Delhi)"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full sm:flex-1 input"
                />
                <button
                  type="button"
                  onClick={addCompany}
                  className="btn-primary"
                >
                  <FiPlus className="text-base" /> Add Entity
                </button>
              </div>
            )}
          </div>

          {/* Approver Groups */}
          <div className="card p-6 space-y-4">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <FiShield className="text-indigo-600" /> Approver Groups & Permission Architecture
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {[
                { role: 'Admin (Asset Manager)', desc: 'Full administrative control, edit/delete any asset, system config' },
                { role: 'HR Approvers', desc: 'Verify request justification; initiate returns, onboarding & exit recovery' },
                { role: 'IT Approvers', desc: 'Inventory verification, reserve assets, PO setup, repairs & disposal' },
                { role: 'Managers', desc: 'Primary gate: Requests, repairs, returns, transfers, disposals & final sign-off' },
                { role: 'Accounts', desc: 'Procurement PO checklist, quotation approval, repair cost sign-off & invoices' },
                { role: 'General Employee', desc: 'View assets, submit requests, view personal tracker, digital acceptance' },
              ].map((r, i) => (
                <div key={i} className="p-3.5 bg-slate-50 border border-slate-100 rounded-xl space-y-1">
                  <p className="font-bold text-slate-800 text-xs">{r.role}</p>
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