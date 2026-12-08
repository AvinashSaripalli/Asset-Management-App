import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { login } from '../features/auth/authSlice';
import toast from 'react-hot-toast';
import Spinner from '../components/common/Spinner';
import { FiMail, FiLock, FiArrowRight, FiBox, FiTrendingUp, FiShield, FiClipboard } from 'react-icons/fi';

const features = [
  {
    icon: FiBox,
    title: 'Real-time asset tracking',
    desc: 'Monitor every asset across all locations',
  },
  {
    icon: FiTrendingUp,
    title: 'Smart depreciation reports',
    desc: 'Understand asset value at a glance',
  },
  {
    icon: FiShield,
    title: 'Complete audit trail',
    desc: 'Every action recorded securely',
  },
  {
    icon: FiClipboard,
    title: 'Maintenance scheduling',
    desc: 'Never miss a service deadline',
  },
];

export default function Login() {
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading } = useSelector((state) => state.auth);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.email || !formData.password) {
      toast.error('Please fill in all fields');
      return;
    }
    const result = await dispatch(login(formData));
    if (login.fulfilled.match(result)) {
      toast.success(`Welcome back, ${result.payload.name.split(' ')[0]}!`);
      navigate('/dashboard');
    } else {
      toast.error(result.payload || 'Login failed');
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Left branding panel */}
      <div className="hidden lg:flex lg:w-[45%] bg-gradient-to-br from-indigo-900 via-indigo-800 to-slate-900 flex-col justify-between px-14 py-12 text-white relative overflow-hidden">
        {/* Decorative circles */}
        <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="absolute -bottom-40 -left-20 w-96 h-96 rounded-full bg-violet-500/10 blur-3xl" />
        <div className="absolute top-1/3 left-1/2 w-72 h-72 rounded-full bg-primary-400/10 blur-3xl" />

        <div className="relative">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-white/10 backdrop-blur rounded-2xl flex items-center justify-center">
              <FiBox className="text-2xl text-indigo-300" />
            </div>
            <span className="text-xl font-bold tracking-tight">AssetFlow</span>
          </div>
        </div>

        <div className="relative">
          <h1 className="text-4xl xl:text-5xl font-bold leading-tight mb-4 text-white">
            Manage every asset
            <span className="text-indigo-300"> with confidence</span>
          </h1>
          <p className="text-indigo-100/80 text-lg max-w-md mb-10 leading-relaxed">
            A modern platform to track, maintain, and get insights from your company's entire asset
            portfolio — all in one beautiful dashboard.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
            {features.map((f) => (
              <div
                key={f.title}
                className="flex items-start gap-3 p-3.5 rounded-xl bg-white/5 border border-white/10 backdrop-blur-sm hover:bg-white/10 transition-all duration-200"
              >
                <div className="w-9 h-9 rounded-lg bg-indigo-500/30 flex items-center justify-center flex-shrink-0">
                  <f.icon className="text-indigo-300" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{f.title}</p>
                  <p className="text-xs text-indigo-100/70 mt-0.5">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative flex items-center justify-between text-xs text-indigo-100/60">
          <p>© 2026 AssetFlow. All rights reserved.</p>
          <div className="flex gap-4">
            <span className="hover:text-white cursor-pointer transition-colors">Privacy</span>
            <span className="hover:text-white cursor-pointer transition-colors">Terms</span>
          </div>
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-10 relative">
        {/* Mobile logo */}
        <div className="absolute top-6 left-8 lg:hidden flex items-center gap-2">
          <div className="w-9 h-9 bg-indigo-600 rounded-xl flex items-center justify-center">
            <FiBox className="text-white" />
          </div>
          <span className="text-lg font-bold text-slate-800">AssetFlow</span>
        </div>

        <div className="w-full max-w-md animate-slide-up">
          <div className="lg:hidden mb-8"></div>

          <h2 className="text-3xl font-extrabold text-slate-900 mb-2">Welcome back</h2>
          <p className="text-slate-500 mb-8">
            Sign in to access your asset management dashboard
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="label">Email address</label>
              <div className="relative">
                <FiMail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-lg" />
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  className="input pl-11"
                  placeholder="you@company.com"
                  required
                />
              </div>
            </div>

            <div>
              <label className="label">Password</label>
              <div className="relative">
                <FiLock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-lg" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  className="input pl-11 pr-11"
                  placeholder="Enter your password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-sm font-medium"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <button type="submit" className="btn-primary w-full py-3 group" disabled={loading}>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <>
                  Sign In
                  <FiArrowRight className="group-hover:translate-x-0.5 transition-transform" />
                </>
              )}
            </button>
          </form>

          <p className="mt-8 text-center text-sm text-slate-500">
            Don't have an account?{' '}
            <Link to="/register" className="text-indigo-600 font-semibold hover:text-indigo-700 hover:underline transition-colors">
              Create one free
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
