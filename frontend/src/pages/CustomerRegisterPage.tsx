import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Sparkles,
  User,
  Mail,
  Lock,
  Phone,
  MapPin,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { apiClient } from '../api/client';
import { parseApiError } from '../api/errors';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

export const CustomerRegisterPage: React.FC = () => {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    password: '',
    phone_number: '',
    shipping_address: '',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});

    const errors: Record<string, string> = {};
    if (formData.password.length < 8) {
      errors.password = 'Password must be at least 8 characters in length.';
    }
    if (!formData.full_name.trim()) {
      errors.full_name = 'Full name is required.';
    }
    if (!formData.email.trim()) {
      errors.email = 'Email address is required.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setError(Object.values(errors).join(' '));
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const payload = {
        full_name: formData.full_name.trim(),
        email: formData.email.trim(),
        password: formData.password,
        phone_number: formData.phone_number.trim() || undefined,
        shipping_address: formData.shipping_address.trim() || undefined,
      };

      await apiClient.post('/auth/register/customer', payload);

      navigate('/login', {
        state: { message: 'Customer account created! Please sign in with your credentials.' },
      });
    } catch (err: any) {
      const parsed = parseApiError(err, 'Registration failed. Please review your details and try again.');
      setError(parsed.message);
      setFieldErrors(parsed.fieldErrors || {});
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-stretch">
      {/* Form Left Side */}
      <div className="flex-1 flex flex-col justify-center px-4 sm:px-8 lg:px-16 py-12 bg-white dark:bg-slate-900 transition-colors">
        <div className="w-full max-w-md mx-auto space-y-6">
          <div>
            <Link to="/" className="inline-flex items-center gap-2 mb-4 group">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-blue-500 flex items-center justify-center text-white shadow-xs">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <span className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                Shop<span className="text-indigo-600 dark:text-indigo-400">Sense</span>
              </span>
            </Link>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Create Customer Account
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Procure commercial retail electronics with GST-compliant multi-vendor checkout.
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Full Name / Representative"
              value={formData.full_name}
              onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
              placeholder="e.g. Priya Sharma"
              leftIcon={<User className="w-4 h-4" />}
              error={fieldErrors.full_name}
              required
            />

            <Input
              label="Work / Corporate Email Address"
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="priya@company.com"
              leftIcon={<Mail className="w-4 h-4" />}
              error={fieldErrors.email}
              required
            />

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Account Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder="At least 8 characters..."
                  required
                  className="w-full text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl pl-9 pr-10 py-2.5 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="text-xs text-rose-600 font-medium">{fieldErrors.password}</p>
              )}
            </div>

            <Input
              label="Contact Phone Number"
              value={formData.phone_number}
              onChange={(e) => setFormData({ ...formData, phone_number: e.target.value })}
              placeholder="+91 98765 43210"
              leftIcon={<Phone className="w-4 h-4" />}
            />

            <Input
              label="Default Delivery Address"
              value={formData.shipping_address}
              onChange={(e) => setFormData({ ...formData, shipping_address: e.target.value })}
              placeholder="Floor 2, Electronic City Hub, Bengaluru"
              leftIcon={<MapPin className="w-4 h-4" />}
            />

            <div className="pt-2">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                isLoading={loading}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Create Account & Access Catalog
              </Button>
            </div>
          </form>

          <p className="text-center text-xs text-slate-500">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
              Sign In
            </Link>
          </p>
        </div>
      </div>

      {/* Right Brand Panel */}
      <div className="hidden lg:flex flex-1 relative bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 text-white p-12 flex-col justify-between overflow-hidden">
        <div className="relative z-10">
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-white/10 text-indigo-200 border border-white/10 uppercase tracking-wider">
            Verified Procurement Buyer
          </span>
          <h2 className="text-3xl font-extrabold tracking-tight mt-4 leading-tight">
            Streamlined Hardware Orders for Enterprise Retail Chains.
          </h2>
          <p className="text-xs text-slate-300 mt-2 leading-relaxed max-w-md">
            Directly connect your multi-store retail chains with verified industrial electronics suppliers.
          </p>
        </div>

        <div className="relative z-10 space-y-3 max-w-md">
          <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/10 flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <p className="text-xs text-slate-200">
              Personalized hybrid recommendation engine customized to your RFM tier
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/10 flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-indigo-400 shrink-0" />
            <p className="text-xs text-slate-200">
              Input Tax Credit GST invoicing and order tracking history
            </p>
          </div>
        </div>

        <div className="relative z-10 text-[11px] text-slate-400">
          © {new Date().getFullYear()} ShopSense Commercial Platform
        </div>
      </div>
    </div>
  );
};
