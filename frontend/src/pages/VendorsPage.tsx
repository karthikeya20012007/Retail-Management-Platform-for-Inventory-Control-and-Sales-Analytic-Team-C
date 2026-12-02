import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type {
  VendorProfile,
  AdminMarketplaceBenchmarkResponse,
  VendorBenchmarkResponse,
  VendorBenchmarkItem,
  CategoryBenchmarkItem,
} from '../types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { StatusBadge } from '../components/StatusBadge';
import { formatINR } from '../utils/formatters';

export const VendorsPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Admin Data State
  const [adminBenchmarks, setAdminBenchmarks] = useState<AdminMarketplaceBenchmarkResponse | null>(null);
  const [allVendors, setAllVendors] = useState<VendorProfile[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [vendorSearch, setVendorSearch] = useState<string>('');
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Vendor Data State
  const [vendorBenchmark, setVendorBenchmark] = useState<VendorBenchmarkResponse | null>(null);
  const [vendorProfile, setVendorProfile] = useState<VendorProfile | null>(null);

  const fetchVendorData = async () => {
    try {
      setLoading(true);
      setError(null);

      if (isAdmin) {
        const [benchRes, vendorsRes] = await Promise.all([
          apiClient.get<AdminMarketplaceBenchmarkResponse>('/analytics/admin/benchmarks'),
          apiClient.get<VendorProfile[]>(statusFilter === 'ALL' ? '/admin/vendors' : `/admin/vendors?status=${statusFilter}`),
        ]);
        setAdminBenchmarks(benchRes.data);
        setAllVendors(vendorsRes.data);
      } else {
        const [benchRes, profRes] = await Promise.all([
          apiClient.get<VendorBenchmarkResponse>('/analytics/vendor/benchmarks'),
          apiClient.get<VendorProfile>('/vendors/me/profile'),
        ]);
        setVendorBenchmark(benchRes.data);
        setVendorProfile(profRes.data);
      }
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load vendor analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVendorData();
  }, [isAdmin, statusFilter]);

  const handleUpdateVendorStatus = async (vendorId: string, newStatus: 'APPROVED' | 'REJECTED') => {
    try {
      setActionLoadingId(vendorId);
      setActionFeedback(null);
      const res = await apiClient.patch(`/admin/vendors/${vendorId}/status`, { status: newStatus });
      setActionFeedback({
        type: 'success',
        text: `Vendor '${res.data.store_name}' status successfully updated to ${newStatus}.`,
      });
      fetchVendorData();
    } catch (err: any) {
      setActionFeedback({
        type: 'error',
        text: err.response?.data?.detail || `Failed to update vendor to ${newStatus}.`,
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const formatCurrency = (val: number | string | undefined | null) => {
    return formatINR(val);
  };

  // Combine admin benchmark metrics with vendor profiles for rich leaderboard
  const benchmarkMap = new Map<string, VendorBenchmarkItem>();
  if (adminBenchmarks?.vendor_benchmarks) {
    adminBenchmarks.vendor_benchmarks.forEach((b: VendorBenchmarkItem) => {
      benchmarkMap.set(b.vendor_id, b);
    });
  }

  const filteredVendors = allVendors.filter((v) => {
    if (!vendorSearch.trim()) return true;
    const q = vendorSearch.toLowerCase();
    return (
      v.store_name?.toLowerCase().includes(q) ||
      v.business_email?.toLowerCase().includes(q) ||
      v.id?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Page Header */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 rounded-2xl p-6 sm:p-8 text-white shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-400" />
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {isAdmin ? 'Marketplace Vendor Registry & Leaderboard' : 'My Vendor Performance & Benchmarks'}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-300">
            {isAdmin
              ? 'Multi-vendor governance, commercial sales rankings, and onboarding compliance review'
              : 'Performance percentile, marketplace share, and category competitive positioning'}
          </p>
        </div>
      </div>

      {/* Action feedback */}
      {actionFeedback && (
        <div
          className={`p-4 rounded-xl text-xs font-semibold flex items-center justify-between ${
            actionFeedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          <span>{actionFeedback.text}</span>
          <button onClick={() => setActionFeedback(null)} className="font-bold underline ml-3">
            Dismiss
          </button>
        </div>
      )}

      {/* Error state */}
      {error && (
        <Card className="border-rose-200 bg-rose-50/70 p-4 text-center">
          <CardContent className="space-y-1">
            <p className="font-bold text-rose-800 text-sm">{error}</p>
          </CardContent>
        </Card>
      )}

      {/* ADMIN VIEW */}
      {isAdmin && (
        <div className="space-y-6">
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="border-slate-200/90 shadow-2xs">
              <CardContent className="p-4 sm:p-5">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Vendors</span>
                <div className="text-2xl font-black text-slate-900 mt-2">{allVendors.length}</div>
                <div className="text-[11px] text-slate-500 mt-1">
                  {allVendors.filter((v) => v.status === 'APPROVED').length} Approved Active
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200/90 shadow-2xs">
              <CardContent className="p-4 sm:p-5">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Pending Review</span>
                <div className="text-2xl font-black text-amber-600 mt-2">
                  {allVendors.filter((v) => v.status === 'PENDING').length}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">Requires admin approval</div>
              </CardContent>
            </Card>

            <Card className="border-slate-200/90 shadow-2xs">
              <CardContent className="p-4 sm:p-5">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Active Vendors</span>
                <div className="text-2xl font-black text-blue-600 mt-2">
                  {adminBenchmarks?.marketplace_summary?.active_vendors_count || allVendors.filter((v) => v.status === 'APPROVED').length}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">Commercial Trading Partners</div>
              </CardContent>
            </Card>

            <Card className="border-slate-200/90 shadow-2xs">
              <CardContent className="p-4 sm:p-5">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Marketplace Revenue</span>
                <div className="text-2xl font-black text-emerald-700 mt-2">
                  {formatCurrency(adminBenchmarks?.marketplace_summary?.total_revenue || 0)}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">Total recognized volume</div>
              </CardContent>
            </Card>
          </div>

          {/* Filters & Search */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-600">Status:</span>
              <div className="flex rounded-lg bg-slate-100 p-0.5 border border-slate-200 text-xs font-semibold">
                {['ALL', 'PENDING', 'APPROVED', 'REJECTED'].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatusFilter(s)}
                    className={`px-3 py-1 rounded-md transition-colors ${
                      statusFilter === s ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="w-full sm:w-64">
              <input
                type="text"
                placeholder="Search vendor name or email..."
                value={vendorSearch}
                onChange={(e) => setVendorSearch(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          {/* Vendors Leaderboard Table */}
          <Card className="border-slate-200/90 shadow-2xs overflow-hidden">
            <CardHeader className="border-b border-slate-100 pb-3 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold text-slate-900">
                  Vendor Performance Leaderboard & Directory
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Rankings by recognized revenue, average order value, units sold, and status
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="xs"
                onClick={fetchVendorData}
                disabled={loading}
              >
                🔄 Refresh
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 uppercase tracking-wider font-bold border-b border-slate-200">
                      <th className="py-3 px-4">Rank</th>
                      <th className="py-3 px-4">Store Name & Contact</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Revenue</th>
                      <th className="py-3 px-4 text-right">Orders</th>
                      <th className="py-3 px-4 text-right">AOV</th>
                      <th className="py-3 px-4 text-right">Units</th>
                      <th className="py-3 px-4 text-right">Percentile</th>
                      <th className="py-3 px-4 text-center">Governance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredVendors.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-8 text-center text-slate-500">
                          No vendors match the selected filter.
                        </td>
                      </tr>
                    ) : (
                      filteredVendors.map((vendor) => {
                        const bench = benchmarkMap.get(vendor.id);
                        const isPending = vendor.status === 'PENDING';
                        const percentileNum = bench?.vendor_percentile ? Number(bench.vendor_percentile) : null;

                        return (
                          <tr key={vendor.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3 px-4 font-bold text-slate-700">
                              {bench?.vendor_rank ? (
                                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 text-slate-800 text-[11px]">
                                  #{bench.vendor_rank}
                                </span>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-bold text-slate-900">{vendor.store_name}</div>
                              <div className="text-[11px] text-slate-500 font-mono">
                                {vendor.business_email || 'No email registered'}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <StatusBadge status={vendor.status} size="sm" />
                            </td>
                            <td className="py-3 px-4 text-right font-bold text-slate-900">
                              {formatCurrency(bench?.vendor_revenue || 0)}
                            </td>
                            <td className="py-3 px-4 text-right text-slate-700">
                              {bench?.vendor_order_count || 0}
                            </td>
                            <td className="py-3 px-4 text-right text-slate-700">
                              {formatCurrency(bench?.vendor_average_order_value || 0)}
                            </td>
                            <td className="py-3 px-4 text-right text-slate-700">
                              {bench?.vendor_units_sold || 0}
                            </td>
                            <td className="py-3 px-4 text-right">
                              {percentileNum !== null ? (
                                <Badge variant={percentileNum >= 75 ? 'success' : 'default'} size="sm">
                                  Top {percentileNum.toFixed(0)}%
                                </Badge>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-center">
                              {isPending ? (
                                <div className="flex items-center justify-center gap-1.5">
                                  <Button
                                    variant="primary"
                                    size="xs"
                                    onClick={() => handleUpdateVendorStatus(vendor.id, 'APPROVED')}
                                    disabled={actionLoadingId === vendor.id}
                                  >
                                    Approve
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="xs"
                                    onClick={() => handleUpdateVendorStatus(vendor.id, 'REJECTED')}
                                    disabled={actionLoadingId === vendor.id}
                                    className="text-rose-600 hover:bg-rose-50 border-rose-200"
                                  >
                                    Reject
                                  </Button>
                                </div>
                              ) : (
                                <span className="text-[11px] text-slate-400">Verified</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* VENDOR VIEW (STRICTLY SCOPED) */}
      {!isAdmin && (
        <div className="space-y-6">
          {/* Profile Overview Card */}
          <Card className="border-slate-200/90 shadow-2xs">
            <CardHeader className="border-b border-slate-100 pb-3 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold text-slate-900">
                  {vendorProfile?.store_name || 'Vendor Storefront'}
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Account status and competitive positioning summary
                </CardDescription>
              </div>
              <StatusBadge status={vendorProfile?.status || 'APPROVED'} size="sm" />
            </CardHeader>
            <CardContent className="p-5">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-3 bg-slate-50 rounded-xl">
                  <div className="text-slate-500 text-[11px] font-bold uppercase">Marketplace Rank</div>
                  <div className="text-2xl font-black text-blue-600 mt-1">
                    #{vendorBenchmark?.vendor?.vendor_rank || 1}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Percentile: <strong className="text-slate-800">{vendorBenchmark?.vendor?.vendor_percentile ? `${Number(vendorBenchmark.vendor.vendor_percentile).toFixed(1)}%` : '0.0%'}</strong>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl">
                  <div className="text-slate-500 text-[11px] font-bold uppercase">Store Revenue</div>
                  <div className="text-2xl font-black text-slate-900 mt-1">
                    {formatCurrency(vendorBenchmark?.vendor?.vendor_revenue || 0)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Market Share: <strong className="text-slate-800">{vendorBenchmark?.vendor?.vendor_revenue_share ? `${Number(vendorBenchmark.vendor.vendor_revenue_share).toFixed(1)}%` : '0.0%'}</strong>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl">
                  <div className="text-slate-500 text-[11px] font-bold uppercase">Average Order Value</div>
                  <div className="text-2xl font-black text-emerald-700 mt-1">
                    {formatCurrency(vendorBenchmark?.vendor?.vendor_average_order_value || 0)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    vs Market Avg: {formatCurrency(vendorBenchmark?.vendor?.marketplace_average_order_value || 0)}
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl">
                  <div className="text-slate-500 text-[11px] font-bold uppercase">Catalog Active SKUs</div>
                  <div className="text-2xl font-black text-slate-900 mt-1">
                    {vendorBenchmark?.vendor?.vendor_product_count || 0}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Orders: {vendorBenchmark?.vendor?.vendor_order_count || 0}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Category Benchmarks Table */}
          {vendorBenchmark?.vendor?.category_benchmarks && vendorBenchmark.vendor.category_benchmarks.length > 0 && (
            <Card className="border-slate-200/90 shadow-2xs overflow-hidden">
              <CardHeader className="border-b border-slate-100 pb-3">
                <CardTitle className="text-base font-bold text-slate-900">
                  Category Market Penetration
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Your store's rank and share within individual product categories
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-slate-500 uppercase tracking-wider font-bold border-b border-slate-200">
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4 text-right">Your Revenue</th>
                        <th className="py-3 px-4 text-right">Category Share</th>
                        <th className="py-3 px-4 text-right">Category Rank</th>
                        <th className="py-3 px-4 text-right">Active Vendors</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {vendorBenchmark.vendor.category_benchmarks.map((cat: CategoryBenchmarkItem) => (
                        <tr key={cat.category} className="hover:bg-slate-50/80">
                          <td className="py-3 px-4 font-bold text-slate-800">{cat.category}</td>
                          <td className="py-3 px-4 text-right font-semibold text-slate-900">
                            {formatCurrency(cat.vendor_category_revenue)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <Badge variant="default" size="sm">
                              {cat.vendor_category_share ? `${Number(cat.vendor_category_share).toFixed(1)}%` : '0.0%'}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-blue-600">
                            #{cat.vendor_category_rank || 1}
                          </td>
                          <td className="py-3 px-4 text-right text-slate-600">
                            {cat.category_vendor_count || 1}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
};
