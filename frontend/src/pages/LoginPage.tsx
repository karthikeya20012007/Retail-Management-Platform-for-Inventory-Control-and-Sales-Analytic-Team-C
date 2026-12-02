import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import {
  Sparkles,
  Eye,
  EyeOff,
  ShieldCheck,
  Building2,
  Users,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Lock,
  Mail,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { parseApiError } from '../api/errors';
import { Button } from '../components/ui/Button';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const successMessage = (location.state as any)?.message;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please enter both email and password.');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const user = await login(email, password);

      // Role-based post-login navigation
      if (user.role === 'ADMIN') {
        navigate('/admin');
      } else if (user.role === 'VENDOR') {
        if (user.vendor_profile?.status === 'APPROVED') {
          navigate('/vendor/dashboard');
        } else {
          navigate('/vendor/onboarding-status');
        }
      } else {
        const destination = (location.state as any)?.from?.pathname || '/products';
        navigate(destination);
      }
    } catch (err: any) {
      const parsed = parseApiError(err, 'Failed to sign in. Please verify your credentials.');
      setError(parsed.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDemoFill = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('DemoUser@123');
    setError(null);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-stretch">
      {/* ======================================================================= */}
      {/* LEFT: Split-Screen Form                                                 */}
      {/* ======================================================================= */}
      <div className="flex-1 flex flex-col justify-center px-4 sm:px-8 lg:px-16 py-12 bg-white dark:bg-slate-900 transition-colors">
        <div className="w-full max-w-md mx-auto space-y-6">
          {/* Header */}
          <div>
            <Link to="/" className="inline-flex items-center gap-2 mb-6 group">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-blue-500 flex items-center justify-center text-white shadow-xs">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <span className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                Shop<span className="text-indigo-600 dark:text-indigo-400">Sense</span>
              </span>
            </Link>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Sign in to your account
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Enter your corporate credentials to access the marketplace & analytics.
            </p>
          </div>

          {/* Quick Demo Logins Pill Strip */}
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 space-y-2">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              ⚡ Quick Demo Credentials:
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleDemoFill('admin@shopsense.internal')}
                className="px-2.5 py-1 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-purple-400 text-slate-700 dark:text-slate-300 font-medium transition-colors flex items-center gap-1 shadow-2xs"
              >
                <ShieldCheck className="w-3 h-3 text-purple-500" />
                <span>Admin</span>
              </button>
              <button
                type="button"
                onClick={() => handleDemoFill('vendor001@demo.shopsense.in')}
                className="px-2.5 py-1 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 text-slate-700 dark:text-slate-300 font-medium transition-colors flex items-center gap-1 shadow-2xs"
              >
                <Building2 className="w-3 h-3 text-indigo-500" />
                <span>Vendor 001</span>
              </button>
              <button
                type="button"
                onClick={() => handleDemoFill('customer001@demo.shopsense.in')}
                className="px-2.5 py-1 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 text-slate-700 dark:text-slate-300 font-medium transition-colors flex items-center gap-1 shadow-2xs"
              >
                <Users className="w-3 h-3 text-emerald-500" />
                <span>Customer 001</span>
              </button>
            </div>
          </div>

          {/* Messages */}
          {successMessage && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  required
                  className="w-full text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Password
                </label>
                <span className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer">
                  Forgot password?
                </span>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl pl-9 pr-10 py-2.5 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                isLoading={loading}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Sign In to Platform
              </Button>
            </div>
          </form>

          {/* Links */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2 text-center text-xs text-slate-500">
            <p>
              Need a buyer account?{' '}
              <Link to="/register/customer" className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
                Register as Customer
              </Link>
            </p>
            <p>
              Commercial hardware OEM?{' '}
              <Link to="/register/vendor" className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
                Apply as a Marketplace Vendor
              </Link>
            </p>
          </div>
        </div>
      </div>

      {/* ======================================================================= */}
      {/* RIGHT: Split-Screen Brand Showcase Panel                                */}
      {/* ======================================================================= */}
      <div className="hidden lg:flex flex-1 relative bg-gradient-to-br from-indigo-900 via-indigo-950 to-slate-950 text-white p-12 flex-col justify-between overflow-hidden">
        {/* Glow backdrop */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-white/10 text-indigo-200 border border-white/10 uppercase tracking-wider">
            Enterprise Retail Cloud
          </span>
          <h2 className="text-3xl font-extrabold tracking-tight mt-4 leading-tight">
            Integrated Hardware Procurement & Machine Learning Demand Intelligence.
          </h2>
          <p className="text-xs text-slate-300 mt-2 leading-relaxed max-w-md">
            Directly connect your multi-store retail chains with verified industrial electronics suppliers.
          </p>
        </div>

        {/* Testimonial Quote Card */}
        <div className="relative z-10 bg-white/10 backdrop-blur-md rounded-3xl border border-white/10 p-6 space-y-4 max-w-lg">
          <p className="text-xs sm:text-sm text-slate-200 leading-relaxed italic">
            "ShopSense transformed our procurement cycle. We deployed 250+ barcode imagers across 34 fulfillment hubs with zero stockouts and automated GST compliance."
          </p>
          <div className="flex items-center gap-3 pt-2 border-t border-white/10">
            <div className="w-9 h-9 rounded-full bg-indigo-500 text-white font-bold flex items-center justify-center text-xs">
              RK
            </div>
            <div>
              <p className="text-xs font-bold text-white">Rajesh Kulkarni</p>
              <p className="text-[10px] text-slate-300">VP Supply Chain, Apex Retail Systems</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex justify-between items-center text-[11px] text-slate-400">
          <span>© {new Date().getFullYear()} ShopSense Technologies</span>
          <span className="font-mono">Milestone 3 Verified Architecture</span>
        </div>
      </div>
    </div>
  );
};
