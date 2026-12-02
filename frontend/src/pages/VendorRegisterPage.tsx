import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Sparkles,
  Building2,
  Lock,
  Mail,
  User,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  Eye,
  EyeOff,
  Phone,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { apiClient } from '../api/client';
import { parseApiError } from '../api/errors';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

export const VendorRegisterPage: React.FC = () => {
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    password: '',
    store_name: '',
    business_email: '',
    business_phone: '',
    business_address: '',
    business_description: '',
  });

  const getPasswordStrength = (pass: string) => {
    if (!pass) return { score: 0, label: '', color: 'bg-slate-200' };
    let score = 0;
    if (pass.length >= 8) score++;
    if (/[A-Z]/.test(pass)) score++;
    if (/[0-9]/.test(pass)) score++;
    if (/[^A-Za-z0-9]/.test(pass)) score++;

    switch (score) {
      case 1:
        return { score: 25, label: 'Weak', color: 'bg-rose-500' };
      case 2:
        return { score: 50, label: 'Fair', color: 'bg-amber-500' };
      case 3:
        return { score: 75, label: 'Good', color: 'bg-blue-500' };
      case 4:
        return { score: 100, label: 'Strong (Enterprise Grade)', color: 'bg-emerald-500' };
      default:
        return { score: 10, label: 'Too short', color: 'bg-rose-500' };
    }
  };

  const strength = getPasswordStrength(formData.password);

  const validateStep1 = () => {
    const errs: Record<string, string> = {};
    if (!formData.full_name.trim()) errs.full_name = 'Full name is required';
    if (!formData.email.trim()) errs.email = 'Email is required';
    if (formData.password.length < 8) errs.password = 'Password must be at least 8 characters';

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const validateStep2 = () => {
    const errs: Record<string, string> = {};
    if (!formData.store_name.trim()) errs.store_name = 'Store name is required';
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleNext = () => {
    setError(null);
    if (step === 1) {
      if (validateStep1()) setStep(2);
    } else if (step === 2) {
      if (validateStep2()) setStep(3);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep1() || !validateStep2()) return;

    try {
      setLoading(true);
      setError(null);

      const payload = {
        full_name: formData.full_name.trim(),
        email: formData.email.trim(),
        password: formData.password,
        store_name: formData.store_name.trim(),
        business_email: formData.business_email.trim() || undefined,
        business_phone: formData.business_phone.trim() || undefined,
        business_address: formData.business_address.trim() || undefined,
        business_description: formData.business_description.trim() || undefined,
      };

      await apiClient.post('/auth/register/vendor', payload);

      navigate('/login', {
        state: {
          message:
            'Vendor application submitted successfully! Your account is in PENDING status. Please sign in to track onboarding review.',
        },
      });
    } catch (err: any) {
      const parsed = parseApiError(err, 'Failed to submit vendor application. Please try again.');
      setError(parsed.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-stretch">
      {/* LEFT: 3-Step Wizard Form */}
      <div className="flex-1 flex flex-col justify-center px-4 sm:px-8 lg:px-16 py-12 bg-white dark:bg-slate-900 transition-colors">
        <div className="w-full max-w-lg mx-auto space-y-8">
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
              Vendor Onboarding Application
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Join 150+ certified OEMs selling commercial electronics & retail hardware.
            </p>
          </div>

          {/* Progress Bar & Steps Indicator */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
              <span className={step >= 1 ? 'text-indigo-600 dark:text-indigo-400 font-bold' : ''}>
                1. Account Details
              </span>
              <span className={step >= 2 ? 'text-indigo-600 dark:text-indigo-400 font-bold' : ''}>
                2. Business Profile
              </span>
              <span className={step === 3 ? 'text-indigo-600 dark:text-indigo-400 font-bold' : ''}>
                3. Verification & Review
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-indigo-600 transition-all duration-300"
                style={{ width: `${(step / 3) * 100}%` }}
              />
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* STEP 1: Account Setup */}
            {step === 1 && (
              <div className="space-y-4 animate-fade-in">
                <Input
                  label="Primary Contact Full Name"
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  placeholder="e.g. Ramesh Chandra"
                  leftIcon={<User className="w-4 h-4" />}
                  error={fieldErrors.full_name}
                  required
                />

                <Input
                  label="Login Email Address"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="vendor.contact@company.com"
                  leftIcon={<Mail className="w-4 h-4" />}
                  error={fieldErrors.email}
                  required
                />

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Account Security Password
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

                  {formData.password && (
                    <div className="space-y-1 pt-1">
                      <div className="flex justify-between text-[11px] text-slate-500">
                        <span>Password strength:</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{strength.label}</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${strength.color} transition-all duration-200`}
                          style={{ width: `${strength.score}%` }}
                        />
                      </div>
                    </div>
                  )}
                  {fieldErrors.password && (
                    <p className="text-xs text-rose-600 font-medium">{fieldErrors.password}</p>
                  )}
                </div>

                <div className="pt-2">
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    fullWidth
                    onClick={handleNext}
                    rightIcon={<ArrowRight className="w-4 h-4" />}
                  >
                    Continue to Business Profile
                  </Button>
                </div>
              </div>
            )}

            {/* STEP 2: Business Profile */}
            {step === 2 && (
              <div className="space-y-4 animate-fade-in">
                <Input
                  label="Store / Brand Public Name"
                  value={formData.store_name}
                  onChange={(e) => setFormData({ ...formData, store_name: e.target.value })}
                  placeholder="e.g. OmniScan Systems Pvt Ltd"
                  leftIcon={<Building2 className="w-4 h-4" />}
                  error={fieldErrors.store_name}
                  required
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Official Business Email"
                    type="email"
                    value={formData.business_email}
                    onChange={(e) => setFormData({ ...formData, business_email: e.target.value })}
                    placeholder="sales@omniscan.in"
                    leftIcon={<Mail className="w-4 h-4" />}
                  />
                  <Input
                    label="Business Escalation Phone"
                    value={formData.business_phone}
                    onChange={(e) => setFormData({ ...formData, business_phone: e.target.value })}
                    placeholder="+91 80 4123 4567"
                    leftIcon={<Phone className="w-4 h-4" />}
                  />
                </div>

                <Input
                  label="Registered Warehouse / Office Address"
                  value={formData.business_address}
                  onChange={(e) => setFormData({ ...formData, business_address: e.target.value })}
                  placeholder="Plot 12, Industrial Area, Electronic City, Bengaluru"
                  leftIcon={<MapPin className="w-4 h-4" />}
                />

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Product Line Overview & Manufacturing Description
                  </label>
                  <textarea
                    rows={3}
                    value={formData.business_description}
                    onChange={(e) => setFormData({ ...formData, business_description: e.target.value })}
                    placeholder="Describe your equipment categories (e.g. handheld barcode imagers, POS touchscreens, RFID)..."
                    className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-3 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <Button type="button" variant="outline" size="lg" onClick={() => setStep(1)} leftIcon={<ArrowLeft className="w-4 h-4" />}>
                    Back
                  </Button>
                  <Button type="button" variant="primary" size="lg" fullWidth onClick={handleNext} rightIcon={<ArrowRight className="w-4 h-4" />}>
                    Review Application
                  </Button>
                </div>
              </div>
            )}

            {/* STEP 3: Verification & Review */}
            {step === 3 && (
              <div className="space-y-6 animate-fade-in">
                <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-3 text-xs">
                  <h3 className="font-bold text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-700 pb-2">
                    Application Summary
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    <span className="text-slate-400">Applicant:</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{formData.full_name}</span>
                    <span className="text-slate-400">Login Email:</span>
                    <span className="font-mono text-slate-800 dark:text-slate-200">{formData.email}</span>
                    <span className="text-slate-400">Store Brand:</span>
                    <span className="font-semibold text-indigo-600 dark:text-indigo-400">{formData.store_name}</span>
                    <span className="text-slate-400">Business Email:</span>
                    <span className="font-mono text-slate-800 dark:text-slate-200">{formData.business_email || '—'}</span>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900 text-xs text-indigo-900 dark:text-indigo-200 space-y-2">
                  <div className="flex items-center gap-2 font-bold">
                    <ShieldCheck className="w-4 h-4 text-indigo-600" />
                    <span>Marketplace Seller SLA Standards</span>
                  </div>
                  <p className="text-[11px] leading-relaxed">
                    By submitting this application, you agree to maintain 98%+ stock fulfillment accuracy, furnish valid GST tax invoices, and adhere to ShopSense 48-hour RMA resolution policies.
                  </p>
                </div>

                <div className="flex gap-3 pt-2">
                  <Button type="button" variant="outline" size="lg" onClick={() => setStep(2)} leftIcon={<ArrowLeft className="w-4 h-4" />}>
                    Back
                  </Button>
                  <Button type="submit" variant="primary" size="lg" fullWidth isLoading={loading} rightIcon={<CheckCircle2 className="w-4 h-4" />}>
                    Submit Application for Approval
                  </Button>
                </div>
              </div>
            )}
          </form>

          <p className="text-center text-xs text-slate-500">
            Already an approved partner?{' '}
            <Link to="/login" className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
              Sign In to Vendor Portal
            </Link>
          </p>
        </div>
      </div>

      {/* RIGHT: Visual Showcase Panel */}
      <div className="hidden lg:flex flex-1 relative bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 text-white p-12 flex-col justify-between overflow-hidden">
        <div className="relative z-10">
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-white/10 text-indigo-200 border border-white/10 uppercase tracking-wider">
            Vendor Marketplace Portal
          </span>
          <h2 className="text-3xl font-extrabold tracking-tight mt-4 leading-tight">
            Scale Your Commercial Hardware Distribution Across India.
          </h2>
          <p className="text-xs text-slate-300 mt-2 leading-relaxed max-w-md">
            Directly connect your warehouse inventory with verified corporate buyers, supermarket chains, and logistics operators.
          </p>
        </div>

        <div className="relative z-10 space-y-4 max-w-md">
          <div className="flex items-center gap-3 p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/10">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <div className="text-xs">
              <p className="font-bold">Automated GST Invoicing</p>
              <p className="text-slate-300 text-[11px]">Instant B2B invoice generation with state-specific HSN codes</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/10">
            <CheckCircle2 className="w-5 h-5 text-indigo-400 shrink-0" />
            <div className="text-xs">
              <p className="font-bold">ML Demand Forecasting</p>
              <p className="text-slate-300 text-[11px]">Advance replenishment alerts 14 days before stockout risk</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-[11px] text-slate-400">
          © {new Date().getFullYear()} ShopSense B2B Marketplace Platform
        </div>
      </div>
    </div>
  );
};
