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
  FiMail,
  FiSend,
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
  const [qrBaseUrl, setQrBaseUrl] = useState(`${window.location.origin}/asset-view`);
  const [companies, setCompanies] = useState([]);
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');

  const [emailHost, setEmailHost] = useState('');
  const [emailPort, setEmailPort] = useState(587);
  const [emailUser, setEmailUser] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [emailFrom, setEmailFrom] = useState('');
  const [emailSecure, setEmailSecure] = useState(false);
  const [emailPasswordSet, setEmailPasswordSet] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);

  const isAdmin = user?.role === 'ADMIN';

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const res = await API.get('/settings');
      const val = res.data.data || {};
      setDefaultCurrency(val.defaultCurrency || 'INR');
      setQrBaseUrl(val.qrBaseUrl || `${window.location.origin}/asset-view`);
      setCompanies(val.companies || []);
    } catch (err) {
      toast.error('Failed to load settings');
    } finally {
      setLoading(false);
    }
  };

  const fetchEmailSettings = async () => {
    try {
      const res = await API.get('/settings/email');
      const val = res.data.data || {};
      setEmailHost(val.host || '');
      setEmailPort(val.port || 587);
      setEmailUser(val.user || '');
      setEmailFrom(val.from || '');
      setEmailSecure(Boolean(val.secure));
      setEmailPasswordSet(Boolean(val.passwordSet));
      setEmailPassword('');
    } catch (err) {
      // non-admin or not configured — leave defaults
    }
  };

  useEffect(() => {
    fetchSettings();
    if (isAdmin) fetchEmailSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  const handleSaveEmail = async () => {
    try {
      setSavingEmail(true);
      const payload = {
        host: emailHost,
        port: Number(emailPort),
        user: emailUser,
        from: emailFrom,
        secure: emailSecure,
      };
      if (emailPassword && emailPassword.trim()) payload.pass = emailPassword.trim();
      const res = await API.put('/settings/email', payload);
      setEmailPasswordSet(Boolean(res.data.data?.passwordSet) || Boolean(payload.pass));
      setEmailPassword('');
      toast.success('Email settings saved');
    } catch (err) {
      toast.error('Failed to save email settings');
    } finally {
      setSavingEmail(false);
    }
  };

  const handleTestEmail = async () => {
    try {
      setTestingEmail(true);
      const res = await API.post('/settings/email/test');
      toast.success(res.data.message || 'Test email sent');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send test email');
    } finally {
      setTestingEmail(false);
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

          {/* Email / SMTP Notifications */}
          {isAdmin && (
            <div className="card p-6 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <FiMail className="text-indigo-600" /> Email Notifications (SMTP)
                </h3>
                <span className="chip bg-indigo-50 text-indigo-600 border border-indigo-100">
                  {emailPasswordSet || emailHost ? 'Configured' : 'Not configured'}
                </span>
              </div>
              <p className="text-sm text-slate-500">
                Every in-app notification is also emailed when SMTP is configured. Saved values override
                environment <code className="text-xs bg-slate-100 px-1 py-0.5 rounded">SMTP_*</code> credentials.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="label">SMTP Host</label>
                  <input type="text" value={emailHost} onChange={(e) => setEmailHost(e.target.value)} className="input" placeholder="smtp.gmail.com" />
                </div>
                <div>
                  <label className="label">Port</label>
                  <input type="number" value={emailPort} onChange={(e) => setEmailPort(e.target.value)} className="input" placeholder="587" />
                </div>
                <div>
                  <label className="label">Username</label>
                  <input type="text" value={emailUser} onChange={(e) => setEmailUser(e.target.value)} className="input" placeholder="notifications@your-domain.com" />
                </div>
                <div>
                  <label className="label">Password / App Password</label>
                  <input
                    type="password"
                    value={emailPassword}
                    onChange={(e) => setEmailPassword(e.target.value)}
                    className="input"
                    placeholder={emailPasswordSet ? '•••••••• (leave blank to keep)' : 'Enter password'}
                  />
                </div>
                <div>
                  <label className="label">From Address</label>
                  <input type="text" value={emailFrom} onChange={(e) => setEmailFrom(e.target.value)} className="input" placeholder="AssetFlow <noreply@your-domain.com>" />
                </div>
                <div className="flex items-center gap-2 pt-6">
                  <input
                    type="checkbox"
                    id="emailSecure"
                    checked={emailSecure}
                    onChange={(e) => setEmailSecure(e.target.checked)}
                    className="w-4 h-4 rounded accent-indigo-600"
                  />
                  <label htmlFor="emailSecure" className="text-sm text-slate-700">Use TLS / SSL (usually enabled for port 465)</label>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <button onClick={handleSaveEmail} disabled={savingEmail} className="btn-primary">
                  <FiSave className="text-base" /> {savingEmail ? 'Saving…' : 'Save Email Settings'}
                </button>
                <button
                  onClick={handleTestEmail}
                  disabled={testingEmail || !emailHost}
                  className="btn-secondary"
                  title={!emailHost ? 'Set an SMTP host first' : 'Send a test email to your account'}
                >
                  <FiSend className="text-base" /> {testingEmail ? 'Sending…' : 'Send Test Email'}
                </button>
              </div>
            </div>
          )}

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