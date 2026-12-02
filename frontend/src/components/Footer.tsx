import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  Lock,
  ArrowRight,
  Mail,
  Zap,
} from 'lucide-react';
import { useToast } from './ui/Toast';
import { Button } from './ui/Button';

export const Footer: React.FC = () => {
  const { toast } = useToast();
  const [email, setEmail] = useState('');

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim()) {
      toast.success('Subscribed to enterprise retail & IoT hardware briefings.');
      setEmail('');
    }
  };

  return (
    <footer className="border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 text-xs transition-colors">
      {/* Trust Badges Strip */}
      <div className="border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-850/40 py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/40 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100 text-xs">GST Compliant</p>
                <p className="text-[11px] text-slate-500">Automated 18% B2B Invoicing</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-100 dark:border-emerald-900/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100 text-xs">Verified Vendors</p>
                <p className="text-[11px] text-slate-500">Approved Enterprise Storefronts</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-900/40 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100 text-xs">Role-Based Access</p>
                <p className="text-[11px] text-slate-500">JWT &amp; Tenant Data Isolation</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/60 border border-purple-100 dark:border-purple-900/40 flex items-center justify-center text-purple-600 dark:text-purple-400 shrink-0">
                <Zap className="w-5 h-5" />
              </div>
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100 text-xs">ACID Transactions</p>
                <p className="text-[11px] text-slate-500">PostgreSQL Transaction Safe</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Links */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 mb-10">
          {/* Brand & Newsletter Column (spans 2 cols on lg) */}
          <div className="lg:col-span-2 space-y-4">
            <Link to="/" className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-blue-500 flex items-center justify-center text-white shadow-xs">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <span className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                Shop<span className="text-indigo-600 dark:text-indigo-400">Sense</span>
              </span>
            </Link>
            <p className="text-slate-500 dark:text-slate-400 text-xs leading-relaxed max-w-sm">
              The premier B2B marketplace and analytics ecosystem for commercial electronics, retail hardware, POS terminals, and telemetry IoT devices.
            </p>

            {/* Newsletter input */}
            <form onSubmit={handleSubscribe} className="space-y-2 pt-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Subscribe to Product & Hardware Briefings
              </label>
              <div className="flex gap-2 max-w-sm">
                <div className="relative flex-1">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    placeholder="company@domain.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full text-xs pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <Button type="submit" size="sm" variant="primary">
                  <span>Join</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </form>
          </div>

          {/* Solutions Column */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-200">
              Commercial Tech
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/products?category=Barcode%20%26%20QR%20Scanners" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  Barcode & QR Scanners
                </Link>
              </li>
              <li>
                <Link to="/products?category=RFID%20Tags%20%26%20Smart%20Readers" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  RFID & Smart Readers
                </Link>
              </li>
              <li>
                <Link to="/products?category=Point%20of%20Sale%20(POS)%20Terminals" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  POS Touchstations
                </Link>
              </li>
              <li>
                <Link to="/products?category=Electronic%20Shelf%20Labels%20(ESL)" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  Electronic Shelf Labels (ESL)
                </Link>
              </li>
              <li>
                <Link to="/products?category=Inventory%20Counting%20Scales" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  Inventory Scales
                </Link>
              </li>
            </ul>
          </div>

          {/* Procurement & Marketplace */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-200">
              Procurement
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/products" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  Browse Hardware Catalog
                </Link>
              </li>
              <li>
                <Link to="/cart" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  Procurement Cart
                </Link>
              </li>
              <li>
                <Link to="/register/vendor" className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline">
                  Become a Verified Vendor →
                </Link>
              </li>
              <li>
                <Link to="/vendor/onboarding-status" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  Vendor Onboarding Tracker
                </Link>
              </li>
              <li>
                <Link to="/styleguide" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  Design System & Tokens
                </Link>
              </li>
            </ul>
          </div>

          {/* Platform Governance */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-200">
              Platform & Governance
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/dashboard" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  Executive BI Dashboard
                </Link>
              </li>
              <li>
                <Link to="/analytics/inventory" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  Demand Forecasting (EWMA)
                </Link>
              </li>
              <li>
                <Link to="/analytics/recommendations" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  Hybrid Recommendation ML
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  Admin Governance Console
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Sub-footer & Status Indicator */}
        <div className="pt-8 border-t border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-center gap-4 text-slate-500 dark:text-slate-400 text-[11px]">
          <div>
            &copy; {new Date().getFullYear()} ShopSense Technologies Pvt Ltd. All rights reserved. Prices in INR (₹) inclusive of standard GST.
          </div>

          {/* Live system status indicator */}
          <div className="flex items-center gap-2 px-3 py-1 bg-slate-100 dark:bg-slate-800 rounded-full font-medium">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span className="text-slate-700 dark:text-slate-300">All Systems Operational</span>
            <span className="text-slate-400 dark:text-slate-500 font-mono">• 14ms latency</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
