import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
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
import { useAuth } from '../context/AuthContext';
import type {
  AdminOverviewMetrics,
  VendorOverviewMetrics,
  AdvancedRevenueAnalyticsResponse,
  InventorySummary,
} from '../types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { AnalyticsFilterBar } from '../components/AnalyticsFilterBar';
import { MLflowStatusCard } from '../components/MLflowStatusCard';
import { formatINR, formatCompactINR } from '../utils/formatters';
import { transformRevenueTrendData, transformCategoryShareData } from '../utils/chartTransformers';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [period, setPeriod] = useState<'day' | 'week' | 'month'>('day');
  const [days, setDays] = useState<number>(365);
  const [vendorId, setVendorId] = useState<string>('ALL');
  const [category, setCategory] = useState<string>('ALL');
  const [vendorOptions, setVendorOptions] = useState<Array<{ id: string; name: string }>>([]);
  const [categoryOptions, setCategoryOptions] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Overview metrics
  const [adminMetrics, setAdminMetrics] = useState<AdminOverviewMetrics | null>(null);
  const [vendorMetrics, setVendorMetrics] = useState<VendorOverviewMetrics | null>(null);
  const [adminInventorySummary, setAdminInventorySummary] = useState<InventorySummary | null>(null);
  const [advancedRevenue, setAdvancedRevenue] = useState<AdvancedRevenueAnalyticsResponse | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  // Load filter options (Categories & Vendors independently)
  useEffect(() => {
    const fetchFilterOptions = async () => {
      try {
        const catRes = await apiClient.get<string[]>('/products/categories');
        if (catRes.data && Array.isArray(catRes.data)) {
          setCategoryOptions(catRes.data);
        }
      } catch {
        // Fallback gracefully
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
          // Fallback gracefully
        }
      }
    };
    fetchFilterOptions();
  }, [isAdmin]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Build query string
      const params = new URLSearchParams();
      params.append('period', period);

      if (days) {
        const end = new Date();
        const start = new Date();
        start.setDate(end.getDate() - days);
        params.append('start_date', start.toISOString().split('T')[0]);
        params.append('end_date', end.toISOString().split('T')[0]);
      }

      if (isAdmin && vendorId && vendorId !== 'ALL') {
        params.append('vendor_id', vendorId);
      }

      if (category && category !== 'ALL') {
        params.append('category', category);
      }

      const queryString = params.toString();

      if (isAdmin) {
        const invParams = new URLSearchParams();
        if (vendorId && vendorId !== 'ALL') invParams.append('vendor_id', vendorId);
        if (category && category !== 'ALL') invParams.append('category', category);
        const invQs = invParams.toString();

        const [overviewRes, advRes, invRes] = await Promise.all([
          apiClient.get<AdminOverviewMetrics>('/analytics/admin/overview'),
          apiClient.get<AdvancedRevenueAnalyticsResponse>(`/analytics/admin/revenue/advanced?${queryString}`),
          apiClient.get<InventorySummary>(`/inventory/summary${invQs ? `?${invQs}` : ''}`),
        ]);
        setAdminMetrics(overviewRes.data);
        setAdvancedRevenue(advRes.data);
        setAdminInventorySummary(invRes.data);
      } else {
        const [overviewRes, advRes] = await Promise.all([
          apiClient.get<VendorOverviewMetrics>('/analytics/vendor/overview'),
          apiClient.get<AdvancedRevenueAnalyticsResponse>(`/analytics/vendor/revenue/advanced?${queryString}`),
        ]);
        setVendorMetrics(overviewRes.data);
        setAdvancedRevenue(advRes.data);
      }
      setLastSyncedAt(new Date().toLocaleTimeString());
    } catch (err: any) {
      setAdminMetrics(null);
      setVendorMetrics(null);
      setAdminInventorySummary(null);
      setAdvancedRevenue(null);
      setError(err.response?.data?.detail || 'Unable to load executive dashboard analytics. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [isAdmin, period, days, vendorId, category]);

  const handleResetFilters = () => {
    setPeriod('day');
    setDays(365);
    setVendorId('ALL');
    setCategory('ALL');
  };

  const formatCurrency = (val: number | string | undefined | null) => formatINR(val);

  const formatGrowth = (rate: number | string | null | undefined) => {
    if (rate === null || rate === undefined) {
      return <span className="text-slate-400 text-xs font-semibold">N/A</span>;
    }
    const num = typeof rate === 'number' ? rate : parseFloat(String(rate));
    if (isNaN(num)) return <span className="text-slate-400 text-xs font-semibold">N/A</span>;

    const isPositive = num > 0;
    const isZero = num === 0;
    const color = isPositive ? 'text-emerald-600 bg-emerald-50' : isZero ? 'text-slate-600 bg-slate-100' : 'text-rose-600 bg-rose-50';
    const arrow = isPositive ? '↑' : isZero ? '•' : '↓';
    return (
      <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[11px] font-bold ${color}`}>
        {arrow} {Math.abs(num).toFixed(1)}%
      </span>
    );
  };

  // Summary figures
  const totalRevenue = advancedRevenue?.summary?.gross_revenue ?? (isAdmin ? adminMetrics?.total_revenue : vendorMetrics?.recognized_revenue) ?? 0;
  const netRevenue = advancedRevenue?.summary?.net_revenue ?? totalRevenue;
  const totalOrders = advancedRevenue?.summary?.order_count ?? (isAdmin ? adminMetrics?.total_orders_count : vendorMetrics?.total_order_count) ?? 0;
  const aov = advancedRevenue?.summary?.average_order_value ?? (Number(totalOrders) > 0 ? (Number(totalRevenue) / Number(totalOrders)) : 0);
  const unitsSold = advancedRevenue?.summary?.units_sold ?? (isAdmin ? 0 : vendorMetrics?.total_units_sold) ?? 0;
  const activeProducts = isAdmin
    ? (adminInventorySummary?.total_products ?? adminMetrics?.total_products_count ?? 0)
    : (vendorMetrics?.total_products ?? 0);
  const lowStockCount = isAdmin
    ? (adminInventorySummary?.low_stock_products_count ?? 0)
    : (vendorMetrics?.low_stock_count ?? 0);

  const growthMoM = advancedRevenue?.growth?.mom_growth;
  const growthYoY = advancedRevenue?.growth?.yoy_growth;

  const trendData = transformRevenueTrendData(advancedRevenue?.trend);
  const categoryShares = transformCategoryShareData(advancedRevenue?.category_share, 8);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Executive Header */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 rounded-2xl p-6 sm:p-8 text-white shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-400 animate-pulse" />
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {isAdmin ? 'Marketplace Executive Intelligence' : 'Vendor Business Intelligence'}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-300">
            {isAdmin
              ? 'Consolidated commercial electronics revenue, vendor benchmarks, and predictive operations'
              : 'Direct store revenue trends, inventory valuation, and category benchmark positioning'}
            {lastSyncedAt && (
              <span className="ml-2 text-[11px] font-mono text-indigo-200">
                &bull; Last synced {lastSyncedAt}
              </span>
            )}
          </p>
        </div>

        {/* Quick Analytical Navigation Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/analytics/benchmarks">
            <Button variant="secondary" size="xs" className="bg-white/10 hover:bg-white/20 text-white border-0">
              📊 Benchmarks
            </Button>
          </Link>
          <Link to="/analytics/inventory">
            <Button variant="secondary" size="xs" className="bg-white/10 hover:bg-white/20 text-white border-0">
              📦 Inventory Forecast
            </Button>
          </Link>
          <Link to="/analytics/reports">
            <Button variant="secondary" size="xs" className="bg-blue-600 hover:bg-blue-500 text-white border-0 font-bold">
              📥 Export Reports
            </Button>
          </Link>
        </div>
      </div>

      {/* Admin MLflow Status Pill */}
      {isAdmin && <MLflowStatusCard />}

      {/* Filter Bar */}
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
        onRefresh={fetchDashboardData}
        isLoading={loading}
      />

      {/* Error Feedback */}
      {error && (
        <Card className="border-rose-200 bg-rose-50/70 p-4 text-center">
          <CardContent className="space-y-1">
            <p className="font-bold text-rose-800 text-sm">{error}</p>
            <p className="text-xs text-rose-600">Please verify network connectivity and reload.</p>
          </CardContent>
        </Card>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Gross Revenue */}
        <Card className="border-slate-200/90 shadow-2xs hover:shadow-xs transition-shadow">
          <CardContent className="p-4 sm:p-5">
            <div className="flex justify-between items-start">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Gross Revenue</span>
              <span className="p-2 rounded-lg bg-blue-50 text-blue-600 text-sm">💵</span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-black text-slate-900 tracking-tight">
                {formatCurrency(totalRevenue)}
              </div>
              <div className="flex items-center gap-2 mt-2">
                <span className="text-[11px] text-slate-500">MoM:</span>
                {formatGrowth(growthMoM)}
                <span className="text-[11px] text-slate-500 ml-1">YoY:</span>
                {formatGrowth(growthYoY)}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Net Revenue */}
        <Card className="border-slate-200/90 shadow-2xs hover:shadow-xs transition-shadow">
          <CardContent className="p-4 sm:p-5">
            <div className="flex justify-between items-start">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Net Revenue</span>
              <span className="p-2 rounded-lg bg-emerald-50 text-emerald-600 text-sm">📈</span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-black text-emerald-800 tracking-tight">
                {formatCurrency(netRevenue)}
              </div>
              <p className="text-[11px] text-slate-500 mt-2">
                Excludes cancellations and refunded invoices
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Orders & AOV */}
        <Card className="border-slate-200/90 shadow-2xs hover:shadow-xs transition-shadow">
          <CardContent className="p-4 sm:p-5">
            <div className="flex justify-between items-start">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Orders & AOV</span>
              <span className="p-2 rounded-lg bg-indigo-50 text-indigo-600 text-sm">🧾</span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-black text-slate-900 tracking-tight">
                {Number(totalOrders).toLocaleString()}
              </div>
              <p className="text-[11px] text-slate-500 mt-2">
                Average Order Value: <strong className="text-slate-800">{formatCurrency(aov)}</strong>
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Units Sold & Inventory */}
        <Card className="border-slate-200/90 shadow-2xs hover:shadow-xs transition-shadow">
          <CardContent className="p-4 sm:p-5">
            <div className="flex justify-between items-start">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Units & Products</span>
              <span className="p-2 rounded-lg bg-amber-50 text-amber-600 text-sm">📦</span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-black text-slate-900 tracking-tight">
                {Number(unitsSold).toLocaleString()} <span className="text-xs font-normal text-slate-500">units</span>
              </div>
              <div className="flex items-center gap-2 mt-2 text-[11px]">
                <span className="text-slate-600">{activeProducts} Active SKUs</span>
                {lowStockCount > 0 && (
                  <Badge variant="warning" size="sm">
                    {lowStockCount} Low Stock
                  </Badge>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Revenue Trend Over Time */}
      <Card className="border-slate-200/90 shadow-2xs">
        <CardHeader className="border-b border-slate-100 pb-3 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-bold text-slate-900">
              Recognized Revenue Trend ({period.toUpperCase()})
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Interactive gross and net sales trajectory with granular time-series breakdown
            </CardDescription>
          </div>
          <Link to="/analytics/reports">
            <Button variant="outline" size="xs">
              Download Trajectory CSV
            </Button>
          </Link>
        </CardHeader>
        <CardContent className="p-5">
          {loading ? (
            <div className="h-72 rounded-xl bg-slate-100 animate-pulse flex items-center justify-center text-xs text-slate-400">
              Loading analytics...
            </div>
          ) : error ? (
            <EmptyState
              title="Revenue Data Unavailable"
              description={error}
            />
          ) : trendData.length === 0 ? (
            <EmptyState
              title="No data available for the selected filters."
              description="No completed commercial transactions were recorded for the selected timeline."
            />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="grossGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="netGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis
                    dataKey="date"
                    stroke="#94A3B8"
                    fontSize={11}
                    tickFormatter={(val) => val.slice(5)}
                  />
                  <YAxis
                    stroke="#94A3B8"
                    fontSize={11}
                    tickFormatter={(val) => formatCompactINR(val)}
                  />
                  <Tooltip
                    formatter={(val: any, name: any) => [
                      formatCurrency(val),
                      name === 'gross' ? 'Gross Revenue' : 'Net Revenue',
                    ]}
                    labelFormatter={(label) => `Date: ${label}`}
                  />
                  <Legend
                    verticalAlign="top"
                    align="right"
                    formatter={(val) => (val === 'gross' ? 'Gross Revenue' : 'Net Revenue')}
                  />
                  <Area
                    type="monotone"
                    dataKey="gross"
                    stroke="#2563EB"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#grossGradient)"
                  />
                  <Area
                    type="monotone"
                    dataKey="net"
                    stroke="#059669"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#netGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Category Revenue Distribution & Secondary BI Widgets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Revenue Shares */}
        <Card className="border-slate-200/90 shadow-2xs">
          <CardHeader className="border-b border-slate-100 pb-3">
            <CardTitle className="text-base font-bold text-slate-900">
              Category Revenue Share
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Contribution breakdown across retail technology product categories
            </CardDescription>
          </CardHeader>
          <CardContent className="p-5">
            {loading ? (
              <div className="h-56 rounded-xl bg-slate-100 animate-pulse flex items-center justify-center text-xs text-slate-400">
                Loading analytics...
              </div>
            ) : error ? (
              <EmptyState title="Category Data Unavailable" description={error} />
            ) : categoryShares.length === 0 ? (
              <EmptyState
                title="No data available for the selected filters."
                description="No category revenue recorded for the active date and filter scope."
              />
            ) : (
              <div className="space-y-4">
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={categoryShares.slice(0, 6)}
                      layout="vertical"
                      margin={{ top: 5, right: 30, left: 40, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                      <XAxis
                        type="number"
                        stroke="#94A3B8"
                        fontSize={11}
                        tickFormatter={(v) => formatCompactINR(v)}
                      />
                      <YAxis
                        type="category"
                        dataKey="category"
                        stroke="#94A3B8"
                        fontSize={10}
                        width={120}
                        tickFormatter={(val) => (val.length > 18 ? `${val.slice(0, 16)}...` : val)}
                      />
                      <Tooltip formatter={(val: any) => [formatCurrency(val), 'Revenue']} />
                      <Bar dataKey="revenue" fill="#3B82F6" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="divide-y divide-slate-100 text-xs">
                  {categoryShares.slice(0, 4).map((c) => (
                    <div key={c.category} className="py-2 flex justify-between items-center">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-blue-600" />
                        <span className="font-semibold text-slate-800">{c.category}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-slate-900">{formatCurrency(c.revenue)}</span>
                        <Badge variant="default" size="sm">
                          {c.revenue_share ? `${Number(c.revenue_share).toFixed(1)}%` : '0.0%'}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Insights & Direct Drilldowns */}
        <Card className="border-slate-200/90 shadow-2xs flex flex-col justify-between">
          <CardHeader className="border-b border-slate-100 pb-3">
            <CardTitle className="text-base font-bold text-slate-900">
              Operational Deep Dives
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Fast navigation to specialized analytical engines
            </CardDescription>
          </CardHeader>
          <CardContent className="p-5 space-y-3">
            <Link
              to="/analytics/benchmarks"
              className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 transition-colors group"
            >
              <div className="flex items-center gap-3">
                <span className="text-xl">📊</span>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                    Marketplace & Vendor Benchmarks
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Compare performance quartiles, market share, and revenue rankings
                  </p>
                </div>
              </div>
              <span className="text-slate-400 group-hover:text-blue-600 text-sm">→</span>
            </Link>

            <Link
              to="/analytics/inventory"
              className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 transition-colors group"
            >
              <div className="flex items-center gap-3">
                <span className="text-xl">📦</span>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                    Inventory Intelligence & EWMA Forecast
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Lead time replenishment, stock movements, and demand projection
                  </p>
                </div>
              </div>
              <span className="text-slate-400 group-hover:text-blue-600 text-sm">→</span>
            </Link>

            {isAdmin && (
              <>
                <Link
                  to="/analytics/customer-segmentation"
                  className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-xl">👥</span>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                        Customer RFM & K-Means Clusters
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Unsupervised segment distributions with zero PII exposure
                      </p>
                    </div>
                  </div>
                  <span className="text-slate-400 group-hover:text-blue-600 text-sm">→</span>
                </Link>

                <Link
                  to="/analytics/workflows"
                  className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-xl">⚙️</span>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                        Automated Workflows & Scheduler
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        APScheduler jobs, execution history, and on-demand triggers
                      </p>
                    </div>
                  </div>
                  <span className="text-slate-400 group-hover:text-blue-600 text-sm">→</span>
                </Link>
              </>
            )}

            <Link
              to="/analytics/reports"
              className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 transition-colors group"
            >
              <div className="flex items-center gap-3">
                <span className="text-xl">📥</span>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                    Reporting & File Export Center
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Download CSV, Excel (.xlsx), and PDF reports for all domains
                  </p>
                </div>
              </div>
              <span className="text-slate-400 group-hover:text-blue-600 text-sm">→</span>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
