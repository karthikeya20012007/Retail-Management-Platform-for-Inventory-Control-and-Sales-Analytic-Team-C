import React, { useState, useEffect } from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';
import { apiClient } from '../api/client';
import type {
  AdvancedRevenueAnalyticsResponse,
  AdminMarketplaceBenchmarkResponse,
  VendorBenchmarkResponse,
} from '../types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/Card';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { EmptyState } from './ui/EmptyState';
import { downloadReport } from '../utils/reportDownloader';
import { AnalyticsFilterBar } from './AnalyticsFilterBar';
import { formatINR, formatCompactINR, formatPercent as fmtPct } from '../utils/formatters';
import {
  transformRevenueTrendData,
  transformVendorComparisonData,
  transformVendorCategoryData,
} from '../utils/chartTransformers';

interface MarketplaceBenchmarkViewProps {
  isAdmin?: boolean;
}

export const MarketplaceBenchmarkView: React.FC<MarketplaceBenchmarkViewProps> = ({ isAdmin = false }) => {
  const [period, setPeriod] = useState<'day' | 'week' | 'month'>('month');
  const [days, setDays] = useState<number>(365);
  const [vendorId, setVendorId] = useState<string>('ALL');
  const [category, setCategory] = useState<string>('ALL');
  const [vendorOptions, setVendorOptions] = useState<Array<{ id: string; name: string }>>([]);
  const [categoryOptions, setCategoryOptions] = useState<string[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [revenueData, setRevenueData] = useState<AdvancedRevenueAnalyticsResponse | null>(null);
  const [adminBenchmarkData, setAdminBenchmarkData] = useState<AdminMarketplaceBenchmarkResponse | null>(null);
  const [vendorBenchmarkData, setVendorBenchmarkData] = useState<VendorBenchmarkResponse | null>(null);

  // Load filter options independently so one failure never blocks the other
  useEffect(() => {
    const fetchOptions = async () => {
      try {
        const catRes = await apiClient.get<string[]>('/products/categories');
        if (catRes.data && Array.isArray(catRes.data)) {
          setCategoryOptions(catRes.data);
        }
      } catch {
        // Ignore fallback
      }

      if (isAdmin) {
        try {
          const vRes = await apiClient.get<Array<{ id: string; store_name: string }>>('/admin/vendors?status=APPROVED');
          if (vRes.data && Array.isArray(vRes.data)) {
            const sorted = [...vRes.data]
              .map((v) => ({ id: v.id, name: v.store_name }))
              .sort((a, b) => a.name.localeCompare(b.name));
            setVendorOptions(sorted);
          }
        } catch {
          // Ignore fallback
        }
      }
    };
    fetchOptions();
  }, [isAdmin]);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);

      const revParams = new URLSearchParams();
      revParams.append('period', period);
      const benchParams = new URLSearchParams();

      if (days) {
        const end = new Date();
        const start = new Date();
        start.setDate(end.getDate() - days);
        const startStr = start.toISOString().split('T')[0];
        const endStr = end.toISOString().split('T')[0];
        revParams.append('start_date', startStr);
        revParams.append('end_date', endStr);
        benchParams.append('start_date', startStr);
        benchParams.append('end_date', endStr);
      }

      if (isAdmin && vendorId && vendorId !== 'ALL') {
        revParams.append('vendor_id', vendorId);
        benchParams.append('vendor_id', vendorId);
      }

      if (category && category !== 'ALL') {
        revParams.append('category', category);
        benchParams.append('category', category);
      }

      if (isAdmin) {
        const [revRes, benchRes] = await Promise.all([
          apiClient.get<AdvancedRevenueAnalyticsResponse>(`/analytics/admin/revenue/advanced?${revParams.toString()}`),
          apiClient.get<AdminMarketplaceBenchmarkResponse>(`/analytics/admin/benchmarks?${benchParams.toString()}`),
        ]);
        setRevenueData(revRes.data);
        setAdminBenchmarkData(benchRes.data);
      } else {
        const [revRes, benchRes] = await Promise.all([
          apiClient.get<AdvancedRevenueAnalyticsResponse>(`/analytics/vendor/revenue/advanced?${revParams.toString()}`),
          apiClient.get<VendorBenchmarkResponse>(`/analytics/vendor/benchmarks?${benchParams.toString()}`),
        ]);
        setRevenueData(revRes.data);
        setVendorBenchmarkData(benchRes.data);
      }
    } catch (err: any) {
      setRevenueData(null);
      setAdminBenchmarkData(null);
      setVendorBenchmarkData(null);
      setError(err.response?.data?.detail || 'Failed to load advanced revenue and marketplace benchmarking data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [isAdmin, period, days, vendorId, category]);

  const handleResetFilters = () => {
    setPeriod('month');
    setDays(365);
    setVendorId('ALL');
    setCategory('ALL');
  };

  const formatCurrency = (val: string | number | undefined | null) => formatINR(val);

  const formatPercent = (val: string | number | undefined | null) => {
    if (val === null || val === undefined) return 'N/A';
    const num = Number(val);
    if (isNaN(num)) return 'N/A';
    return fmtPct(num, true);
  };

  const formatTopPercentile = (percentile: string | number | undefined | null) => {
    const num = Number(percentile);
    if (isNaN(num)) return '—';
    const topPct = Math.max(0.1, Math.min(100, 100 - num + 1));
    return `Top ${topPct.toFixed(1)}%`;
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse" data-testid="benchmark-loading-state">
        <div className="h-8 bg-slate-200 rounded w-1/3"></div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-slate-100 rounded-xl border border-slate-200"></div>
          ))}
        </div>
        <div className="h-72 bg-slate-100 rounded-xl border border-slate-200"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-sm" data-testid="benchmark-error-state">
        <div className="flex items-center justify-between">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={fetchData}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  if (!revenueData) {
    return (
      <EmptyState
        title="No Analytics Data Available"
        description="There is currently no recognized revenue or order data in the selected window."
      />
    );
  }

  const { summary, trend, growth, category_share } = revenueData;
  const chartTrendData = transformRevenueTrendData(trend);
  const vendorChartData = transformVendorComparisonData(adminBenchmarkData?.vendor_benchmarks, 8);
  const vendorCategoryChartData = transformVendorCategoryData(vendorBenchmarkData?.vendor?.category_benchmarks);

  return (
    <div className="space-y-8" data-testid="marketplace-benchmark-view">
      {/* Top Header & Period Control */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            {isAdmin ? 'Marketplace Revenue & Vendor Benchmarks' : 'Store Performance & Marketplace Benchmarks'}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Realized sales, AOV trends, category distribution, and competitive rank indicators.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg border border-slate-200/80">
            {(['day', 'week', 'month'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                data-testid={`period-select-${p}`}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                  period === p
                    ? 'bg-white text-indigo-600 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => downloadReport('/reports/revenue', { period, format: 'csv' }, `shopsense_revenue_${period}.csv`)}
            >
              CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => downloadReport('/reports/revenue', { period, format: 'xlsx' }, `shopsense_revenue_${period}.xlsx`)}
            >
              Excel
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => downloadReport('/reports/revenue', { period, format: 'pdf' }, `shopsense_revenue_${period}.pdf`)}
            >
              PDF
            </Button>
          </div>
        </div>
      </div>

      {/* Comprehensive Filter Bar */}
      <AnalyticsFilterBar
        period={period}
        onPeriodChange={(p) => setPeriod(p)}
        days={days}
        onDaysChange={(d) => setDays(d)}
        vendorId={isAdmin ? vendorId : undefined}
        onVendorChange={isAdmin ? (v) => setVendorId(v) : undefined}
        vendorOptions={vendorOptions}
        category={category}
        onCategoryChange={(c) => setCategory(c)}
        categoryOptions={categoryOptions}
        onReset={handleResetFilters}
        onRefresh={fetchData}
        isLoading={loading}
      />

      {/* 1. Advanced Revenue Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <Card>
          <CardContent className="p-4">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Gross Revenue</span>
            <div className="text-2xl font-bold text-slate-900 mt-1" data-testid="gross-revenue-value">
              {formatCurrency(summary.gross_revenue)}
            </div>
            <div className="text-2xs text-slate-400 mt-1">Total billed volume</div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Net Realized Revenue</span>
            <div className="text-2xl font-bold text-indigo-600 mt-1" data-testid="net-revenue-value">
              {formatCurrency(summary.net_revenue)}
            </div>
            <div className="text-2xs text-emerald-600 font-medium mt-1">Realized completed sales</div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Average Order Value</span>
            <div className="text-2xl font-bold text-slate-900 mt-1" data-testid="aov-value">
              {formatCurrency(summary.average_order_value)}
            </div>
            <div className="text-2xs text-slate-400 mt-1">Per completed order</div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Completed Orders</span>
            <div className="text-2xl font-bold text-slate-900 mt-1" data-testid="order-count-value">
              {summary.order_count.toLocaleString()}
            </div>
            <div className="text-2xs text-slate-400 mt-1">{summary.units_sold.toLocaleString()} units sold</div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Growth Rates</span>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-xs font-semibold text-slate-600">MoM:</span>
              <Badge variant={Number(growth.mom_growth) >= 0 ? 'success' : 'default'} data-testid="mom-growth-badge">
                {formatPercent(growth.mom_growth)}
              </Badge>
            </div>
            <div className="flex items-center gap-2 mt-1.5">
              <span className="text-xs font-semibold text-slate-600">YoY:</span>
              <Badge variant={Number(growth.yoy_growth) >= 0 ? 'success' : 'default'} data-testid="yoy-growth-badge">
                {formatPercent(growth.yoy_growth)}
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 2. Visualizations: Revenue Trend & AOV Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Revenue Timeline</CardTitle>
              <CardDescription>Comparison of Gross Volume vs Net Realized Revenue over time</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-4">
            <div className="h-64" data-testid="revenue-trend-chart">
              {chartTrendData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-400 text-sm">
                  No data available for the selected filters.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartTrendData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="netRevGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.0} />
                      </linearGradient>
                      <linearGradient id="grossRevGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#94a3b8" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#94a3b8" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} tickFormatter={(val) => formatCompactINR(val)} />
                    <Tooltip
                      formatter={(val: any) => [formatINR(val), '']}
                      contentStyle={{ backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}
                    />
                    <Legend verticalAlign="top" height={36} />
                    <Area
                      type="monotone"
                      name="Gross Revenue"
                      dataKey="gross"
                      stroke="#94a3b8"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#grossRevGrad)"
                    />
                    <Area
                      type="monotone"
                      name="Net Revenue"
                      dataKey="net"
                      stroke="#4f46e5"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#netRevGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Average Order Value (AOV) Trend</CardTitle>
              <CardDescription>Average transaction ticket size across {period} intervals</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-4">
            <div className="h-64" data-testid="aov-trend-chart">
              {chartTrendData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-400 text-sm">
                  No data available for the selected filters.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartTrendData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} tickFormatter={(val) => formatCompactINR(val)} />
                    <Tooltip
                      formatter={(val: any) => [formatINR(val), 'AOV']}
                      contentStyle={{ backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}
                    />
                    <Bar dataKey="aov" name="Average Order Value" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 3. Category Revenue Share */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Category Revenue Contribution</CardTitle>
            <CardDescription>Product category sales breakdown and percentage share of total realized revenue</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="p-4">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3 text-right">Units Sold</th>
                  <th className="py-2.5 px-3 text-right">Realized Revenue</th>
                  <th className="py-2.5 px-3 text-right">Revenue Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {category_share.map((cat, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-3 font-medium text-slate-900">{cat.category}</td>
                    <td className="py-2.5 px-3 text-right text-slate-600">{cat.units_sold.toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-slate-900">{formatCurrency(cat.revenue)}</td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-24 bg-slate-100 rounded-full h-2 overflow-hidden">
                          <div
                            className="bg-indigo-600 h-2 rounded-full"
                            style={{ width: `${Math.min(100, Math.max(0, Number(cat.revenue_share)))}%` }}
                          />
                        </div>
                        <span className="text-xs font-bold text-slate-700 w-12 text-right">
                          {Number(cat.revenue_share).toFixed(1)}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* 4. Marketplace Benchmarking Section */}
      {isAdmin && adminBenchmarkData && (
        <Card data-testid="admin-marketplace-benchmarks">
          <CardHeader>
            <div>
              <CardTitle>Marketplace Vendor Rankings & Market Share</CardTitle>
              <CardDescription>Cross-vendor benchmarking across sales, orders, AOV, and catalog size</CardDescription>
            </div>
            <Badge variant="primary">
              {adminBenchmarkData.marketplace_summary.active_vendors_count} Active Vendors
            </Badge>
          </CardHeader>
          <CardContent className="p-4 space-y-6">
            {vendorChartData.length > 0 && (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={vendorChartData} margin={{ top: 10, right: 20, left: 0, bottom: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="shortName" stroke="#94a3b8" fontSize={10} interval={0} />
                    <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => formatCompactINR(v)} />
                    <Tooltip
                      formatter={(val: any) => [formatINR(val), 'Vendor Revenue']}
                      labelFormatter={(lbl, payload) => payload?.[0]?.payload?.store_name || lbl}
                    />
                    <Bar dataKey="revenue" name="Recognized Revenue" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-2.5 px-3">Rank</th>
                    <th className="py-2.5 px-3">Vendor / Store</th>
                    <th className="py-2.5 px-3 text-right">Revenue</th>
                    <th className="py-2.5 px-3 text-right">Market Share</th>
                    <th className="py-2.5 px-3 text-right">Orders</th>
                    <th className="py-2.5 px-3 text-right">AOV</th>
                    <th className="py-2.5 px-3 text-right">Products</th>
                    <th className="py-2.5 px-3 text-right">Percentile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {adminBenchmarkData.vendor_benchmarks.map((v) => (
                    <tr key={v.vendor_id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-3">
                        <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${
                          v.vendor_rank === 1 ? 'bg-amber-100 text-amber-800' :
                          v.vendor_rank === 2 ? 'bg-slate-200 text-slate-800' :
                          v.vendor_rank === 3 ? 'bg-amber-50 text-amber-700' :
                          'bg-slate-100 text-slate-600'
                        }`}>
                          #{v.vendor_rank}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{v.store_name}</td>
                      <td className="py-2.5 px-3 text-right font-medium text-slate-900">{formatCurrency(v.vendor_revenue)}</td>
                      <td className="py-2.5 px-3 text-right">
                        <Badge variant="primary">{Number(v.vendor_revenue_share).toFixed(1)}%</Badge>
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-600">{v.vendor_order_count}</td>
                      <td className="py-2.5 px-3 text-right text-slate-600">{formatCurrency(v.vendor_average_order_value)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-600">{v.vendor_product_count}</td>
                      <td className="py-2.5 px-3 text-right">
                        <span className="text-xs font-medium text-emerald-600">{formatTopPercentile(v.vendor_percentile)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {!isAdmin && vendorBenchmarkData && (
        <div className="space-y-6" data-testid="vendor-marketplace-benchmarks">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Marketplace Performance Standing</CardTitle>
                <CardDescription>Your store ranking and metrics relative to overall marketplace benchmarks</CardDescription>
              </div>
              <Badge variant="success">
                Rank #{vendorBenchmarkData.vendor.vendor_rank} ({formatTopPercentile(vendorBenchmarkData.vendor.vendor_percentile)})
              </Badge>
            </CardHeader>
            <CardContent className="p-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="text-xs font-semibold text-slate-500 uppercase">My Market Share</div>
                  <div className="text-2xl font-bold text-indigo-600 mt-1" data-testid="vendor-share-value">
                    {Number(vendorBenchmarkData.vendor.vendor_revenue_share).toFixed(1)}%
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    of {formatCurrency(vendorBenchmarkData.marketplace_summary.total_revenue)} platform total
                  </div>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="text-xs font-semibold text-slate-500 uppercase">Order Capture</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1">
                    {vendorBenchmarkData.vendor.vendor_order_count}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    of {vendorBenchmarkData.marketplace_summary.total_order_count} platform orders
                  </div>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="text-xs font-semibold text-slate-500 uppercase">My AOV vs Platform</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1">
                    {formatCurrency(vendorBenchmarkData.vendor.vendor_average_order_value)}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Platform avg: {formatCurrency(vendorBenchmarkData.marketplace_summary.average_order_value)}
                  </div>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="text-xs font-semibold text-slate-500 uppercase">Units Sold</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1">
                    {vendorBenchmarkData.vendor.vendor_units_sold}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    across {vendorBenchmarkData.vendor.vendor_product_count} listed products
                  </div>
                </div>
              </div>

              {/* Category Benchmarks for Vendor */}
              {vendorBenchmarkData.vendor.category_benchmarks.length > 0 && (
                <div className="mt-6 pt-6 border-t border-slate-100 space-y-4">
                  <h4 className="text-sm font-bold text-slate-900">Category Level Performance</h4>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={vendorCategoryChartData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="shortCategory" stroke="#94a3b8" fontSize={10} />
                        <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => formatCompactINR(v)} />
                        <Tooltip
                          formatter={(val: any, name: any) => [formatINR(val), name]}
                          labelFormatter={(lbl, payload) => payload?.[0]?.payload?.category || lbl}
                        />
                        <Bar dataKey="vendorRevenue" name="Store Revenue" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="categoryTotal" name="Category Total" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {vendorBenchmarkData.vendor.category_benchmarks.map((cb, idx) => (
                      <div key={idx} className="p-3.5 bg-white rounded-lg border border-slate-200 flex items-center justify-between">
                        <div>
                          <div className="font-semibold text-sm text-slate-900">{cb.category}</div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {formatCurrency(cb.vendor_category_revenue)} / {formatCurrency(cb.category_total_revenue)} total
                          </div>
                        </div>
                        <div className="text-right">
                          <Badge variant="primary">#{cb.vendor_category_rank} in Category</Badge>
                          <div className="text-xs text-slate-500 font-medium mt-1">
                            {Number(cb.vendor_category_share).toFixed(1)}% share
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};
