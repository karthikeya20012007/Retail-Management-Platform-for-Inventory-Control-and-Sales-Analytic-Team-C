import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Clock,
  CheckCircle2,
  XCircle,
  ArrowRight,
  RefreshCw,
  Store,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../api/client';
import type { VendorOnboardingStatusResponse } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';

export const VendorOnboardingStatusPage: React.FC = () => {
  const { refreshUser } = useAuth();
  const navigate = useNavigate();

  const [statusData, setStatusData] = useState<VendorOnboardingStatusResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [, setError] = useState<string | null>(null);

  const fetchStatus = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await apiClient.get<VendorOnboardingStatusResponse>(
        '/vendors/me/onboarding-status'
      );
      setStatusData(res.data);
      await refreshUser();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to retrieve onboarding status.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 space-y-4">
        <div className="h-64 rounded-3xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      </div>
    );
  }

  const isApproved = statusData?.status === 'APPROVED';
  const isPending = statusData?.status === 'PENDING';
  const isRejected = statusData?.status === 'REJECTED';

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <Card className="border-slate-200/80 dark:border-slate-800 shadow-md overflow-hidden">
        <CardContent className="p-8 sm:p-10 space-y-8">
          {/* Header */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                Vendor Application Status
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Store Account: <span className="font-semibold text-slate-800 dark:text-slate-200">{statusData?.store_name}</span>
              </p>
            </div>
            {statusData && <StatusBadge status={statusData.status} size="md" />}
          </div>

          {/* Visual Progress Steps */}
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 space-y-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Onboarding Review Timeline
            </span>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-5 h-5 mx-auto mb-1 text-emerald-500" />
                <span className="font-bold">1. Application</span>
                <p className="text-[10px] text-slate-500">Submitted</p>
              </div>

              <div
                className={`p-3 rounded-xl border ${
                  isApproved
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                    : isPending
                    ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                    : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                }`}
              >
                {isApproved ? (
                  <CheckCircle2 className="w-5 h-5 mx-auto mb-1 text-emerald-500" />
                ) : isPending ? (
                  <Clock className="w-5 h-5 mx-auto mb-1 text-amber-500 animate-pulse" />
                ) : (
                  <XCircle className="w-5 h-5 mx-auto mb-1 text-rose-500" />
                )}
                <span className="font-bold">2. Compliance</span>
                <p className="text-[10px] text-slate-500">
                  {isApproved ? 'Approved' : isPending ? 'In Review' : 'Rejected'}
                </p>
              </div>

              <div
                className={`p-3 rounded-xl border ${
                  isApproved
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-400'
                }`}
              >
                <Store className="w-5 h-5 mx-auto mb-1" />
                <span className="font-bold">3. Portal</span>
                <p className="text-[10px] text-slate-500">
                  {isApproved ? 'Unlocked' : 'Locked'}
                </p>
              </div>
            </div>
          </div>

          {/* Status-specific banner */}
          {isPending && (
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl p-6 flex items-start gap-4">
              <Clock className="w-8 h-8 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                  Application Under Administrative Review
                </h3>
                <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                  {statusData?.message || 'Your commercial credentials and catalog are being reviewed by platform administrators.'}
                </p>
                <p className="text-xs text-amber-700 dark:text-amber-400 italic">
                  Note: Access to the vendor product management dashboard will automatically unlock once an administrator approves your store.
                </p>
              </div>
            </div>
          )}

          {isApproved && (
            <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl p-6 flex items-start gap-4">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                  Store Application Approved!
                </h3>
                <p className="text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
                  {statusData?.message || 'Your store is active. You can now publish hardware SKUs and track customer orders.'}
                </p>
                <Button
                  variant="primary"
                  onClick={() => navigate('/vendor/dashboard')}
                  size="sm"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                >
                  Go to Vendor Dashboard
                </Button>
              </div>
            </div>
          )}

          {isRejected && (
            <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-2xl p-6 flex items-start gap-4">
              <XCircle className="w-8 h-8 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-rose-900 dark:text-rose-200">
                  Application Requires Revision
                </h3>
                <p className="text-xs text-rose-800 dark:text-rose-300 leading-relaxed">
                  {statusData?.message || 'Please contact marketplace administration with updated GSTIN documentation.'}
                </p>
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex justify-between items-center pt-4 border-t border-slate-100 dark:border-slate-800">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchStatus}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Refresh Status
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/products')}
            >
              Browse Public Catalog →
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
