import React, { useState, useEffect } from 'react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';
import { apiClient } from '../api/client';
import type {
  InventorySummary,
  LowStockAlertItem,
  ReplenishmentItem,
  InventoryTurnover,
  StockMovementItem,
  ProductDemandForecast,
  Product,
  InventoryProductStatusItem,
  InventoryCatalogStatusResponse,
} from '../types';
import { Card, CardContent } from './ui/Card';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';
import { EmptyState } from './ui/EmptyState';
import { ProductImage } from './ProductImage';
import { AnalyticsFilterBar } from './AnalyticsFilterBar';
import { formatINR } from '../utils/formatters';
import {
  transformInventoryStatusChartData,
  transformReplenishmentChartData,
  transformForecastChartData,
} from '../utils/chartTransformers';

interface InventoryDashboardProps {
  isAdmin?: boolean;
}

export const InventoryDashboardView: React.FC<InventoryDashboardProps> = ({ isAdmin = false }) => {
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Data states
  const [summary, setSummary] = useState<InventorySummary | null>(null);
  const [, setLowStockAlerts] = useState<LowStockAlertItem[]>([]);
  const [replenishment, setReplenishment] = useState<ReplenishmentItem[]>([]);
  const [repWindowDays, setRepWindowDays] = useState<number>(30);
  const [repOnlyActionable, setRepOnlyActionable] = useState<boolean>(true);
  const [turnover, setTurnover] = useState<InventoryTurnover | null>(null);
  const [movements, setMovements] = useState<StockMovementItem[]>([]);
  const [movementTotal, setMovementTotal] = useState<number>(0);
  const [movementPage, setMovementPage] = useState<number>(1);
  const [movementTypeFilter, setMovementTypeFilter] = useState<string>('');

  // Catalog Status Table states
  const [catalogItems, setCatalogItems] = useState<InventoryProductStatusItem[]>([]);
  const [catalogTotal, setCatalogTotal] = useState<number>(0);
  const [catalogPage, setCatalogPage] = useState<number>(1);
  const [catalogPageSize] = useState<number>(15);
  const [catalogStatusFilter, setCatalogStatusFilter] = useState<'ALL' | 'OUT_OF_STOCK' | 'LOW_STOCK' | 'HEALTHY'>('ALL');
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState<string>('ALL');
  const [catalogVendorFilter, setCatalogVendorFilter] = useState<string>('ALL');
  const [catalogSearch, setCatalogSearch] = useState<string>('');
  const [catalogLoading, setCatalogLoading] = useState<boolean>(false);
  const [catalogCounts, setCatalogCounts] = useState<{
    out_of_stock: number;
    low_stock: number;
    healthy: number;
  }>({ out_of_stock: 0, low_stock: 0, healthy: 0 });

  // Filter options
  const [categoryOptions, setCategoryOptions] = useState<string[]>([]);
  const [vendorOptions, setVendorOptions] = useState<Array<{ id: string; name: string }>>([]);

  // Forecasting states
  const [forecastProductList, setForecastProductList] = useState<Array<{ id: string; title: string; sku?: string | null }>>([]);
  const [selectedForecastProductId, setSelectedForecastProductId] = useState<string>('');
  const [forecast, setForecast] = useState<ProductDemandForecast | null>(null);
  const [forecastLoading, setForecastLoading] = useState<boolean>(false);
  const [forecastError, setForecastError] = useState<string | null>(null);
  const [forecastHorizon, setForecastHorizon] = useState<number>(14);
  const [forecastHistoryWindow, setForecastHistoryWindow] = useState<number>(180);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  // Sub-tabs inside inventory
  const [activeSubTab, setActiveSubTab] = useState<'overview' | 'replenishment' | 'movements' | 'forecasting'>('overview');

  const baseEndpoint = isAdmin ? '/inventory' : '/inventory/vendor';

  // Fetch filter options (Categories & Vendors independently so one never blocks the other)
  useEffect(() => {
    const fetchOptions = async () => {
      try {
        const catRes = await apiClient.get<string[]>('/products/categories');
        if (catRes.data && Array.isArray(catRes.data)) {
          setCategoryOptions(catRes.data);
        }
      } catch {
        // Fallback silently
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
          // Fallback silently
        }
      }
    };
    fetchOptions();
  }, [isAdmin]);

  // Fetch product dropdown list for Forecasting & Movements
  useEffect(() => {
    const fetchProductChoices = async () => {
      try {
        if (isAdmin) {
          const [topRes, catalogRes] = await Promise.allSettled([
            apiClient.get<{ top_products: Array<{ product_id: string; title: string }> }>('/analytics/admin/products?limit=25'),
            apiClient.get<{ items: Product[] }>('/products?page=1&page_size=100'),
          ]);
          const seen = new Set<string>();
          const combined: Array<{ id: string; title: string; sku?: string | null }> = [];

          if (topRes.status === 'fulfilled' && topRes.value.data?.top_products) {
            for (const tp of topRes.value.data.top_products) {
              if (!seen.has(tp.product_id)) {
                seen.add(tp.product_id);
                combined.push({ id: tp.product_id, title: tp.title, sku: 'Top Seller' });
              }
            }
          }
          if (catalogRes.status === 'fulfilled' && catalogRes.value.data?.items) {
            for (const p of catalogRes.value.data.items) {
              if (!seen.has(p.id)) {
                seen.add(p.id);
                combined.push({ id: p.id, title: p.title, sku: p.sku });
              }
            }
          }
          setForecastProductList(combined);
          if (combined.length > 0 && !selectedForecastProductId) {
            setSelectedForecastProductId(combined[0].id);
          }
        } else {
          const vendorProdsRes = await apiClient.get<Product[]>('/vendors/me/products');
          const prods = (vendorProdsRes.data || []).map((p) => ({
            id: p.id,
            title: p.title,
            sku: p.sku,
          }));
          setForecastProductList(prods);
          if (prods.length > 0 && !selectedForecastProductId) {
            setSelectedForecastProductId(prods[0].id);
          }
        }
      } catch {
        // Fallback silently
      }
    };
    fetchProductChoices();
  }, [isAdmin]);

  const fetchInventoryData = async () => {
    try {
      setLoading(true);
      setError(null);

      const summaryParams = new URLSearchParams();
      const scopeParams = new URLSearchParams();
      if (isAdmin && catalogVendorFilter !== 'ALL') {
        summaryParams.append('vendor_id', catalogVendorFilter);
        scopeParams.append('vendor_id', catalogVendorFilter);
      }
      if (catalogCategoryFilter !== 'ALL') {
        summaryParams.append('category', catalogCategoryFilter);
      }

      const repParams = new URLSearchParams(scopeParams);
      repParams.append('demand_window_days', String(repWindowDays));

      const turnParams = new URLSearchParams(scopeParams);
      turnParams.append('period_days', '90');

      const movParams = new URLSearchParams(scopeParams);
      movParams.append('page', String(movementPage));
      movParams.append('page_size', '10');
      if (movementTypeFilter) {
        movParams.append('movement_type', movementTypeFilter);
      }

      const summaryQs = summaryParams.toString();
      const [summaryRes, alertsRes, repRes, turnoverRes, movementsRes] = await Promise.all([
        apiClient.get<InventorySummary>(`${baseEndpoint}/summary${summaryQs ? `?${summaryQs}` : ''}`),
        apiClient.get<{ items: LowStockAlertItem[] }>(`${baseEndpoint}/low-stock${scopeParams.toString() ? `?${scopeParams.toString()}` : ''}`),
        apiClient.get<{ items: ReplenishmentItem[] }>(`${baseEndpoint}/replenishment?${repParams.toString()}`),
        apiClient.get<InventoryTurnover>(`${baseEndpoint}/turnover?${turnParams.toString()}`),
        apiClient.get<{ items: StockMovementItem[]; total: number }>(`${baseEndpoint}/movements?${movParams.toString()}`),
      ]);

      setSummary(summaryRes.data);
      setLowStockAlerts(alertsRes.data.items || []);
      const repItems = repRes.data.items || [];
      setReplenishment(repItems);
      setTurnover(turnoverRes.data);
      setMovements(movementsRes.data.items || []);
      setMovementTotal(movementsRes.data.total || 0);
      setLastSyncedAt(new Date().toLocaleTimeString());

      // Promote products with active recent sales to top of forecast selector
      const activeDemandItems = repItems
        .filter((it) => it.estimated_daily_demand > 0)
        .sort((a, b) => b.estimated_daily_demand - a.estimated_daily_demand);
      if (activeDemandItems.length > 0) {
        setForecastProductList((prev) => {
          const seen = new Set<string>();
          const merged: Array<{ id: string; title: string; sku?: string | null }> = [];
          for (const a of activeDemandItems.slice(0, 10)) {
            if (!seen.has(a.product_id)) {
              seen.add(a.product_id);
              merged.push({ id: a.product_id, title: a.title, sku: a.sku });
            }
          }
          for (const p of prev) {
            if (!seen.has(p.id)) {
              seen.add(p.id);
              merged.push(p);
            }
          }
          return merged;
        });
        setSelectedForecastProductId((prevId) => {
          if (!prevId) return activeDemandItems[0].product_id;
          return prevId;
        });
      }
    } catch (err: any) {
      setSummary(null);
      setLowStockAlerts([]);
      setReplenishment([]);
      setTurnover(null);
      setMovements([]);
      setError(err.response?.data?.detail || 'Failed to load inventory intelligence metrics.');
    } finally {
      setLoading(false);
    }
  };

  const fetchCatalogStatus = async () => {
    try {
      setCatalogLoading(true);
      const params = new URLSearchParams();
      params.append('page', String(catalogPage));
      params.append('page_size', String(catalogPageSize));

      if (catalogStatusFilter !== 'ALL') {
        params.append('status_filter', catalogStatusFilter);
      }
      if (catalogCategoryFilter !== 'ALL') {
        params.append('category', catalogCategoryFilter);
      }
      if (isAdmin && catalogVendorFilter !== 'ALL') {
        params.append('vendor_id', catalogVendorFilter);
      }
      if (catalogSearch.trim()) {
        params.append('search', catalogSearch.trim());
      }

      const res = await apiClient.get<InventoryCatalogStatusResponse>(
        `${baseEndpoint}/catalog-status?${params.toString()}`
      );
      setCatalogItems(res.data.items || []);
      setCatalogTotal(res.data.total || 0);
      setCatalogCounts({
        out_of_stock: res.data.out_of_stock_count,
        low_stock: res.data.low_stock_count,
        healthy: res.data.healthy_stock_count,
      });
    } catch {
      // Fallback
    } finally {
      setCatalogLoading(false);
    }
  };

  const fetchForecast = async (productId: string, horizon: number, historyDays: number) => {
    if (!productId) return;
    try {
      setForecastLoading(true);
      setForecastError(null);
      const res = await apiClient.get<ProductDemandForecast>(
        `${baseEndpoint}/forecast?product_id=${productId}&forecast_horizon_days=${horizon}&historical_window_days=${historyDays}`
      );
      setForecast(res.data);
    } catch (err: any) {
      setForecast(null);
      setForecastError(err.response?.data?.detail || 'Failed to compute product demand forecast.');
    } finally {
      setForecastLoading(false);
    }
  };

  useEffect(() => {
    fetchInventoryData();
  }, [
    movementPage,
    movementTypeFilter,
    catalogVendorFilter,
    catalogCategoryFilter,
    repWindowDays,
    isAdmin,
    baseEndpoint,
  ]);

  useEffect(() => {
    fetchCatalogStatus();
  }, [catalogPage, catalogStatusFilter, catalogCategoryFilter, catalogVendorFilter, catalogSearch, isAdmin, baseEndpoint]);

  useEffect(() => {
    if (selectedForecastProductId && activeSubTab === 'forecasting') {
      fetchForecast(selectedForecastProductId, forecastHorizon, forecastHistoryWindow);
    }
  }, [selectedForecastProductId, forecastHorizon, forecastHistoryWindow, activeSubTab]);

  const totalCatalogCount =
    catalogCounts.out_of_stock + catalogCounts.low_stock + catalogCounts.healthy ||
    summary?.total_products ||
    0;

  const handleResetCatalogFilters = () => {
    setCatalogStatusFilter('ALL');
    setCatalogCategoryFilter('ALL');
    setCatalogVendorFilter('ALL');
    setCatalogSearch('');
    setCatalogPage(1);
    setRepWindowDays(30);
    setMovementTypeFilter('');
    setMovementPage(1);
  };

  if (loading && !summary) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200 animate-pulse" />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <Card className="border-rose-200 bg-rose-50/50 p-6">
        <CardContent className="space-y-3">
          <p className="font-bold text-rose-800 text-sm">Inventory Service Notice</p>
          <p className="text-xs text-rose-700">{error}</p>
          <Button variant="danger" size="sm" onClick={fetchInventoryData}>
            Retry Inventory Query
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Navigation Sub-tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex gap-2 overflow-x-auto text-xs">
          <button
            onClick={() => setActiveSubTab('overview')}
            className={`px-3.5 py-2 rounded-xl font-bold transition-all shrink-0 flex items-center gap-1.5 ${
              activeSubTab === 'overview'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <span>📊</span>
            <span>Inventory Health & Status</span>
          </button>
          <button
            onClick={() => setActiveSubTab('forecasting')}
            className={`px-3.5 py-2 rounded-xl font-bold transition-all shrink-0 flex items-center gap-1.5 ${
              activeSubTab === 'forecasting'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <span>📈</span>
            <span>Demand Forecasting</span>
          </button>
          <button
            onClick={() => setActiveSubTab('replenishment')}
            className={`px-3.5 py-2 rounded-xl font-bold transition-all shrink-0 flex items-center gap-1.5 ${
              activeSubTab === 'replenishment'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <span>📦</span>
            <span>Replenishment Planner</span>
          </button>
          <button
            onClick={() => setActiveSubTab('movements')}
            className={`px-3.5 py-2 rounded-xl font-bold transition-all shrink-0 flex items-center gap-1.5 ${
              activeSubTab === 'movements'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <span>📝</span>
            <span>Audit Ledger ({movementTotal})</span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          {lastSyncedAt && (
            <span className="text-[11px] font-mono text-slate-400 hidden md:inline">
              Synced {lastSyncedAt}
            </span>
          )}
          <Button variant="outline" size="xs" onClick={fetchCatalogStatus}>
            🔄 Refresh Real Stock
          </Button>
        </div>
      </div>

      {/* =========================================================================
          4 Distinct Stock Category KPI Cards (All Real Database Driven)
          ========================================================================= */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {/* Card 1: Total Products */}
        <Card
          className={`border-slate-200/80 shadow-xs cursor-pointer transition-all ${
            catalogStatusFilter === 'ALL'
              ? 'ring-2 ring-slate-900 bg-slate-50/70 border-slate-400'
              : 'hover:border-slate-300'
          }`}
          onClick={() => {
            setCatalogStatusFilter('ALL');
            setCatalogPage(1);
          }}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                Total Products
              </span>
              <Badge variant="default" size="sm">
                All Catalog
              </Badge>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              {totalCatalogCount}
            </div>
            <span className="text-[11px] text-slate-500 font-medium mt-1 block">
              Active Catalog SKUs
            </span>
          </CardContent>
        </Card>

        {/* Card 2: Healthy Stock */}
        <Card
          className={`border-slate-200/80 shadow-xs cursor-pointer transition-all ${
            catalogStatusFilter === 'HEALTHY'
              ? 'ring-2 ring-emerald-500 bg-emerald-50/40 border-emerald-400'
              : 'hover:border-emerald-200'
          }`}
          onClick={() => {
            setCatalogStatusFilter('HEALTHY');
            setCatalogPage(1);
          }}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider block">
                Healthy Stock
              </span>
              <Badge variant="success" size="sm">
                Stock &gt; Reorder Point
              </Badge>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-emerald-600">
              {catalogCounts.healthy}
            </div>
            <span className="text-[11px] text-slate-500 font-medium mt-1 block">
              Optimal buffer levels
            </span>
          </CardContent>
        </Card>

        {/* Card 3: Low-Stock Products */}
        <Card
          className={`border-slate-200/80 shadow-xs cursor-pointer transition-all ${
            catalogStatusFilter === 'LOW_STOCK'
              ? 'ring-2 ring-amber-500 bg-amber-50/40 border-amber-400'
              : 'hover:border-amber-200'
          }`}
          onClick={() => {
            setCatalogStatusFilter('LOW_STOCK');
            setCatalogPage(1);
          }}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider block">
                Low Stock
              </span>
              <Badge variant="warning" size="sm">
                0 &lt; Stock &le; Reorder Point
              </Badge>
            </div>
            <div className={`text-2xl sm:text-3xl font-extrabold ${catalogCounts.low_stock > 0 ? 'text-amber-600' : 'text-slate-900'}`}>
              {catalogCounts.low_stock}
            </div>
            <span className="text-[11px] text-slate-500 font-medium mt-1 block">
              At or below reorder threshold
            </span>
          </CardContent>
        </Card>

        {/* Card 4: Out of Stock Products */}
        <Card
          className={`border-slate-200/80 shadow-xs cursor-pointer transition-all ${
            catalogStatusFilter === 'OUT_OF_STOCK'
              ? 'ring-2 ring-rose-500 bg-rose-50/40 border-rose-400'
              : 'hover:border-rose-200'
          }`}
          onClick={() => {
            setCatalogStatusFilter('OUT_OF_STOCK');
            setCatalogPage(1);
          }}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-bold text-rose-700 uppercase tracking-wider block">
                Out of Stock
              </span>
              <Badge variant="danger" size="sm">
                Stock = 0
              </Badge>
            </div>
            <div className={`text-2xl sm:text-3xl font-extrabold ${catalogCounts.out_of_stock > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
              {catalogCounts.out_of_stock}
            </div>
            <span className="text-[11px] text-slate-500 font-medium mt-1 block">
              {catalogCounts.out_of_stock > 0 ? 'Immediate Replenishment Due' : 'Zero Catalog Stockouts'}
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Valuation & Turnover Secondary Row */}
      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="border-slate-200/80 shadow-xs bg-slate-50/50">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                  Catalog Inventory Valuation
                </span>
                <div className="text-xl font-extrabold text-slate-900 mt-0.5">
                  {summary.total_inventory_cost_value !== null && summary.total_inventory_cost_value !== undefined
                    ? formatINR(summary.total_inventory_cost_value)
                    : 'N/A (No cost data)'}
                </div>
                <span className="text-[11px] text-slate-500">
                  {summary.total_units_in_stock.toLocaleString('en-IN')} physical units on hand ({summary.cost_coverage_percentage}% cost coverage)
                </span>
              </div>
              <Badge
                variant={
                  summary.valuation_status === 'COMPLETE'
                    ? 'success'
                    : summary.valuation_status === 'PARTIAL'
                    ? 'warning'
                    : 'default'
                }
                size="md"
              >
                {summary.valuation_status}
              </Badge>
            </CardContent>
          </Card>

          {turnover && (
            <Card className="border-slate-200/80 shadow-xs bg-slate-50/50">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                    Inventory Velocity ({turnover.period_days}-Day)
                  </span>
                  <div className="text-xl font-extrabold text-sky-700 mt-0.5">
                    {turnover.turnover_ratio ? `${turnover.turnover_ratio}x` : 'N/A'}{' '}
                    <span className="text-sm font-semibold text-slate-500">
                      ({turnover.turnover_period_days ? `${turnover.turnover_period_days} days to turn` : 'N/A'})
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    Recognized COGS:{' '}
                    {turnover.cost_of_goods_sold !== null && turnover.cost_of_goods_sold !== undefined
                      ? formatINR(turnover.cost_of_goods_sold)
                      : 'N/A (Insufficient cost data)'}
                  </span>
                </div>
                <Badge variant="info" size="md">
                  Status: {turnover.status}
                </Badge>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* =========================================================================
          SUB-TAB 1: Overview & Full Inventory Categorization Tables
          ========================================================================= */}
      {activeSubTab === 'overview' && (
        <div className="space-y-6">
          {/* Reusable Analytics Filter Bar for Inventory */}
          <AnalyticsFilterBar
            status={catalogStatusFilter}
            onStatusChange={(s) => {
              setCatalogStatusFilter(s as any);
              setCatalogPage(1);
            }}
            statusOptions={[
              { label: 'All Inventory', value: 'ALL' },
              { label: 'Healthy Stock', value: 'HEALTHY' },
              { label: 'Low Stock', value: 'LOW_STOCK' },
              { label: 'Out of Stock', value: 'OUT_OF_STOCK' },
            ]}
            category={catalogCategoryFilter}
            onCategoryChange={(c) => {
              setCatalogCategoryFilter(c);
              setCatalogPage(1);
            }}
            categoryOptions={categoryOptions}
            vendorId={isAdmin ? catalogVendorFilter : undefined}
            onVendorChange={isAdmin ? (v) => {
              setCatalogVendorFilter(v);
              setCatalogPage(1);
            } : undefined}
            vendorOptions={vendorOptions}
            onReset={handleResetCatalogFilters}
            onRefresh={fetchCatalogStatus}
            isLoading={catalogLoading}
          >
            {/* Search Input inline */}
            <div className="flex items-center gap-1.5 ml-1">
              <span className="text-slate-500 font-medium text-xs">Search:</span>
              <input
                type="text"
                placeholder="Title or SKU..."
                value={catalogSearch}
                onChange={(e) => {
                  setCatalogSearch(e.target.value);
                  setCatalogPage(1);
                }}
                className="w-36 sm:w-44 px-2.5 py-1 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-600 font-medium"
              />
            </div>
          </AnalyticsFilterBar>

          {/* Stock Distribution Chart (Derived from Real Catalog Status Counts) */}
          <Card className="border-slate-200/80 shadow-xs">
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Catalog Stock State Distribution</h3>
                  <p className="text-xs text-slate-500">
                    Real-time SKU counts partitioned by Healthy, Low Stock (&le; Reorder Level), and Out of Stock
                  </p>
                </div>
                <Badge variant="default" size="sm">
                  {totalCatalogCount} Scoped SKUs
                </Badge>
              </div>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={transformInventoryStatusChartData(catalogCounts)}
                    layout="vertical"
                    margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                    <XAxis type="number" stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                    <YAxis type="category" dataKey="label" stroke="#64748b" fontSize={11} width={105} />
                    <Tooltip formatter={(val: any) => [`${val} SKUs`, 'Count']} />
                    <Bar dataKey="count" name="SKUs" radius={[0, 6, 6, 0]}>
                      {transformInventoryStatusChartData(catalogCounts).map((entry) => (
                        <Cell key={entry.status} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Real Inventory Table */}
          <Card className="border-slate-200/80 shadow-xs">
            <CardContent className="p-5 space-y-4">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    {catalogStatusFilter === 'OUT_OF_STOCK'
                      ? 'Out-of-Stock Catalog Inventory'
                      : catalogStatusFilter === 'LOW_STOCK'
                      ? 'Low-Stock Restock Alerts'
                      : catalogStatusFilter === 'HEALTHY'
                      ? 'Healthy-Stock Products'
                      : 'Complete Platform Inventory'}
                  </h3>
                  <Badge variant="default" size="sm">
                    {catalogTotal} Items
                  </Badge>
                </div>
              </div>

              {catalogLoading ? (
                <div className="py-16 flex flex-col justify-center items-center space-y-2 text-slate-400 text-xs">
                  <div className="w-6 h-6 border-2 border-slate-900 border-t-transparent rounded-full animate-spin" />
                  <span>Loading catalog inventory from shopsense_dev...</span>
                </div>
              ) : catalogItems.length === 0 ? (
                <div className="p-10 text-center text-xs space-y-2 border border-dashed border-slate-200 rounded-xl">
                  <span className="text-2xl block mb-1">🔍</span>
                  <p className="font-bold text-slate-800">No matching products found</p>
                  <p className="text-slate-500">
                    No products match the selected status ({catalogStatusFilter}), category, or vendor filter.
                  </p>
                  <Button variant="outline" size="xs" onClick={handleResetCatalogFilters} className="mt-2 font-semibold">
                    Reset All Filters
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-600">
                    <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-3">Product</th>
                        <th className="py-3 px-3">SKU</th>
                        <th className="py-3 px-3">Vendor / Store</th>
                        <th className="py-3 px-3">Category</th>
                        <th className="py-3 px-3 text-center">Current Stock</th>
                        <th className="py-3 px-3 text-center">Reorder Level</th>
                        <th className="py-3 px-3 text-center">Safety Stock</th>
                        <th className="py-3 px-3 text-center">Lead Time</th>
                        <th className="py-3 px-3 text-center">Recommended Replenishment</th>
                        <th className="py-3 px-3 text-right">Price</th>
                        <th className="py-3 px-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {catalogItems.map((item) => {
                        const replenishmentNeeded =
                          item.recommended_replenishment !== undefined && item.recommended_replenishment !== null
                            ? item.recommended_replenishment
                            : Math.max(0, (item.reorder_level + item.safety_stock) - item.current_stock);

                        return (
                          <tr key={item.product_id} className="hover:bg-slate-50/80 transition-colors">
                            {/* Product with thumbnail */}
                            <td className="py-3 px-3">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 border border-slate-200 bg-slate-50">
                                  <ProductImage
                                    product={{
                                      id: item.product_id,
                                      title: item.title,
                                      category: item.category || 'General',
                                      sku: item.sku || '',
                                    }}
                                    aspectRatio="square"
                                    fit="cover"
                                  />
                                </div>
                                <div className="max-w-xs">
                                  <div className="font-semibold text-slate-900 truncate" title={item.title}>
                                    {item.title}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                              {item.sku || 'N/A'}
                            </td>

                            <td className="py-3 px-3 text-slate-700 font-medium truncate max-w-[130px]">
                              {item.store_name || 'Direct'}
                            </td>

                            <td className="py-3 px-3 text-slate-500 truncate max-w-[120px]">
                              {item.category || 'Hardware'}
                            </td>

                            {/* Current Stock */}
                            <td className="py-3 px-3 text-center">
                              <span
                                className={`font-black text-sm ${
                                  item.stock_status === 'OUT_OF_STOCK'
                                    ? 'text-rose-600'
                                    : item.stock_status === 'LOW_STOCK'
                                    ? 'text-amber-600'
                                    : 'text-slate-900'
                                }`}
                              >
                                {item.current_stock}
                              </span>
                            </td>

                            <td className="py-3 px-3 text-center text-slate-600 font-medium">
                              {item.reorder_level}
                            </td>

                            <td className="py-3 px-3 text-center text-slate-600 font-medium">
                              {item.safety_stock}
                            </td>

                            <td className="py-3 px-3 text-center text-slate-600 font-medium whitespace-nowrap">
                              {item.lead_time_days} days
                            </td>

                            {/* Recommended Replenishment */}
                            <td className="py-3 px-3 text-center">
                              {replenishmentNeeded > 0 ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                  +{replenishmentNeeded} units
                                </span>
                              ) : (
                                <span className="text-slate-400 font-medium text-[11px]">0 (Optimal)</span>
                              )}
                            </td>

                            <td className="py-3 px-3 font-medium text-slate-900 text-right whitespace-nowrap">
                              {formatINR(item.price)}
                            </td>

                            {/* Status Badges */}
                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              {item.stock_status === 'OUT_OF_STOCK' && (
                                <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-black bg-rose-600 text-white shadow-2xs tracking-wide">
                                  OUT OF STOCK
                                </span>
                              )}
                              {item.stock_status === 'LOW_STOCK' && (
                                <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-black bg-amber-500 text-white shadow-2xs tracking-wide">
                                  LOW STOCK
                                </span>
                              )}
                              {item.stock_status === 'HEALTHY' && (
                                <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-black bg-emerald-600 text-white shadow-2xs tracking-wide">
                                  HEALTHY
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Pagination Controls */}
              {catalogTotal > catalogPageSize && (
                <div className="flex items-center justify-between pt-4 border-t border-slate-100 text-xs">
                  <span className="text-slate-500">
                    Showing {(catalogPage - 1) * catalogPageSize + 1} to{' '}
                    {Math.min(catalogPage * catalogPageSize, catalogTotal)} of {catalogTotal} products
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => setCatalogPage((p) => Math.max(1, p - 1))}
                      disabled={catalogPage <= 1}
                    >
                      Previous
                    </Button>
                    <span className="px-2 py-1 font-bold text-slate-700">
                      Page {catalogPage} of {Math.ceil(catalogTotal / catalogPageSize)}
                    </span>
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => setCatalogPage((p) => p + 1)}
                      disabled={catalogPage * catalogPageSize >= catalogTotal}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* =========================================================================
          SUB-TAB 2: Demand Forecasting (Interactive Product Selection & Horizon)
          ========================================================================= */}
      {activeSubTab === 'forecasting' && (
        <div className="space-y-6">
          {/* Forecasting Filter Bar */}
          <AnalyticsFilterBar
            productId={selectedForecastProductId}
            onProductChange={(p) => {
              if (p && p !== 'ALL') setSelectedForecastProductId(p);
            }}
            productOptions={forecastProductList.map((p) => ({ id: p.id, title: `${p.title} (${p.sku || 'SKU'})` }))}
            horizonDays={forecastHorizon}
            onHorizonChange={(h) => setForecastHorizon(h)}
            horizonOptions={[7, 14, 30, 60]}
            days={forecastHistoryWindow}
            onDaysChange={(d) => setForecastHistoryWindow(d)}
            daysOptions={[90, 180, 365]}
            onRefresh={() => fetchForecast(selectedForecastProductId, forecastHorizon, forecastHistoryWindow)}
            isLoading={forecastLoading}
          />

          <Card className="border-slate-200/80 shadow-xs">
            <CardContent className="p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900">
                      Demand Projection: {forecast?.product_title || 'Selected Product'}
                    </h3>
                    <Badge variant="info" size="sm">
                      Frequency: DAILY
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Predicts future daily units demand using EWMA (&alpha;=0.3) with time-ordered 80/20 train/test holdout evaluation
                  </p>
                </div>
              </div>

              {forecastLoading ? (
                <div className="h-64 flex flex-col items-center justify-center space-y-2 text-slate-400 text-xs">
                  <div className="w-6 h-6 border-3 border-sky-600 border-t-transparent rounded-full animate-spin" />
                  <span>Computing demand projection &amp; historical points...</span>
                </div>
              ) : forecastError ? (
                <div className="p-6 rounded-xl border border-rose-200 bg-rose-50/70 text-rose-800 text-xs text-center space-y-2">
                  <p className="font-bold">Demand Forecast Request Failed</p>
                  <p>{forecastError}</p>
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => fetchForecast(selectedForecastProductId, forecastHorizon, forecastHistoryWindow)}
                  >
                    Retry Forecast
                  </Button>
                </div>
              ) : forecast ? (
                <div className="space-y-6">
                  {/* Warning Box for Insufficient History */}
                  {(forecast.status === 'NO_SALES_RECORDED' || forecast.status === 'INSUFFICIENT_HISTORY') && (
                    <div className="p-4 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs space-y-1">
                      <div className="flex items-center gap-2 font-bold text-sm">
                        <span>⚠️</span>
                        <span>Insufficient historical data for a reliable forecast.</span>
                      </div>
                      <p className="text-amber-800">
                        {forecast.notes || 'This product does not yet possess enough historical completed orders for an offline holdout evaluation.'}
                      </p>
                    </div>
                  )}

                  {/* Metrics Header */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 p-4 bg-slate-50 rounded-xl border border-slate-100">
                    <div>
                      <span className="text-[10px] font-bold text-slate-500 uppercase block">Selected Product</span>
                      <span className="text-xs font-bold text-slate-900 truncate block" title={forecast.product_title}>
                        {forecast.product_title}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-500 uppercase block">Forecast Horizon</span>
                      <span className="text-sm font-bold text-slate-900">{forecast.forecast_horizon_days} Days</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-500 uppercase block">Avg Daily Demand</span>
                      <span className="text-sm font-bold text-sky-600">{forecast.average_daily_demand.toFixed(2)} units /d</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-500 uppercase block">Total Predicted</span>
                      <span className="text-sm font-bold text-slate-900">{forecast.total_predicted_demand.toFixed(0)} units</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-500 uppercase block">WMAPE &bull; Accuracy</span>
                      <span className="text-sm font-bold text-emerald-600">
                        {forecast.evaluation_wmape !== null && forecast.evaluation_wmape !== undefined
                          ? `${(forecast.evaluation_wmape * 100).toFixed(1)}% WMAPE`
                          : 'Sparse'}
                        {' / '}
                        {forecast.evaluation_accuracy !== null && forecast.evaluation_accuracy !== undefined
                          ? `${forecast.evaluation_accuracy.toFixed(1)}% Acc`
                          : 'Baseline'}
                      </span>
                    </div>
                  </div>

                  {/* Dual-Series Line Chart: Historical vs Forecast Demand */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-semibold text-slate-700">
                        Historical Demand ({forecast.historical_window_days}-Day Window) vs Projected Forecast ({forecast.forecast_horizon_days} Days)
                      </span>
                      <span>Units: Demanded Physical Units / Calendar Day</span>
                    </div>

                    <div className="h-72 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={transformForecastChartData(forecast)}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                          <XAxis
                            dataKey="date"
                            tickFormatter={(d) => (d ? d.slice(5) : '')}
                            stroke="#94a3b8"
                            fontSize={11}
                          />
                          <YAxis stroke="#94a3b8" fontSize={11} />
                          <Tooltip
                            formatter={(val: any, name: any) => [
                              val !== null && val !== undefined ? `${Number(val).toFixed(2)} units` : 'N/A',
                              name === 'historical_demand' ? 'Historical Observed Demand' : 'Projected Forecast Demand',
                            ]}
                            labelFormatter={(lbl) => `Date: ${lbl}`}
                            contentStyle={{
                              backgroundColor: '#0f172a',
                              color: '#fff',
                              borderRadius: '0.75rem',
                              border: 'none',
                              fontSize: '0.75rem',
                            }}
                          />
                          <Legend
                            formatter={(value) =>
                              value === 'historical_demand'
                                ? 'Historical Demand (Observed)'
                                : 'Forecast Demand (Projected)'
                            }
                          />
                          <Line
                            type="monotone"
                            dataKey="historical_demand"
                            stroke="#0284c7"
                            strokeWidth={2.5}
                            dot={{ r: 3, fill: '#0284c7' }}
                            connectNulls={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="predicted_demand"
                            stroke="#10b981"
                            strokeWidth={2.5}
                            strokeDasharray="4 4"
                            dot={{ r: 4, fill: '#10b981' }}
                            connectNulls={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Daily Schedule Breakdown */}
                  <div className="pt-2">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide mb-2">
                      Daily Projected Forecast Schedule
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
                      {forecast.daily_forecasts.slice(0, 14).map((f) => (
                        <div key={f.date} className="p-2.5 rounded-lg border border-slate-200 bg-white text-center">
                          <span className="text-[10px] text-slate-500 font-mono block">{f.date}</span>
                          <span className="text-sm font-extrabold text-emerald-600 block mt-0.5">
                            {f.predicted_demand.toFixed(1)} u
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <EmptyState
                  icon="📈"
                  title="No product selected"
                  description="Select a catalog product above to view projected sales demand and historical baseline patterns."
                />
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* =========================================================================
          SUB-TAB 3: Replenishment Planner
          ========================================================================= */}
      {activeSubTab === 'replenishment' && (() => {
        const filteredRep = replenishment.filter((item) => {
          if (repOnlyActionable && item.suggested_replenishment_qty <= 0 && item.status !== 'OUT_OF_STOCK') {
            return false;
          }
          if (catalogSearch.trim()) {
            const q = catalogSearch.trim().toLowerCase();
            if (!item.title.toLowerCase().includes(q) && !(item.sku && item.sku.toLowerCase().includes(q))) {
              return false;
            }
          }
          return true;
        });

        const sortedRep = [...filteredRep].sort(
          (a, b) => b.suggested_replenishment_qty - a.suggested_replenishment_qty || a.current_stock - b.current_stock
        );

        const actionableCount = replenishment.filter(
          (item) => item.suggested_replenishment_qty > 0 || item.status === 'OUT_OF_STOCK'
        ).length;

        return (
          <div className="space-y-4">
            <AnalyticsFilterBar
              days={repWindowDays}
              onDaysChange={(d) => setRepWindowDays(d)}
              daysOptions={[7, 30, 60, 90, 180]}
              vendorId={isAdmin ? catalogVendorFilter : undefined}
              onVendorChange={isAdmin ? (v) => setCatalogVendorFilter(v) : undefined}
              vendorOptions={vendorOptions}
              onReset={handleResetCatalogFilters}
              onRefresh={fetchInventoryData}
              isLoading={loading}
            >
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer ml-1">
                <input
                  type="checkbox"
                  checked={repOnlyActionable}
                  onChange={(e) => setRepOnlyActionable(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Only Actionable Reorders</span>
              </label>
            </AnalyticsFilterBar>

            <Card className="border-slate-200/80 shadow-xs">
              <CardContent className="p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">Lead-Time Replenishment Planner</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Automated reorder suggestion ({repWindowDays}d demand window): max(0, daily_demand &times; lead_time + safety_stock - current_stock)
                    </p>
                  </div>
                  <Badge variant={actionableCount > 0 ? 'warning' : 'success'} size="sm">
                    {actionableCount} Reorder Items Needed
                  </Badge>
                </div>

                {sortedRep.length > 0 && transformReplenishmentChartData(sortedRep, 8).length > 0 && (
                  <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-100 space-y-2">
                    <div className="text-xs font-bold text-slate-700">
                      Top Suggested Replenishment Quantities vs Current Stock
                    </div>
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={transformReplenishmentChartData(sortedRep, 8)}
                          margin={{ top: 10, right: 16, left: 0, bottom: 5 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                          <XAxis dataKey="shortTitle" stroke="#64748b" fontSize={10} />
                          <YAxis stroke="#64748b" fontSize={11} allowDecimals={false} />
                          <Tooltip labelFormatter={(lbl, payload) => payload?.[0]?.payload?.title || lbl} />
                          <Legend />
                          <Bar dataKey="suggested_replenishment_qty" name="Suggested Reorder" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="current_stock" name="Current Stock" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {sortedRep.length === 0 ? (
                  <div className="p-8 text-center text-xs space-y-2 border border-dashed border-slate-200 rounded-xl">
                    <span className="text-2xl block mb-1">🎉</span>
                    <p className="font-bold text-slate-800">All Products Above Safety Buffers</p>
                    <p className="text-slate-500">
                      No products matching your filters currently require immediate lead-time replenishment orders.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-600">
                      <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                        <tr>
                          <th className="py-2.5 px-3">Product Name</th>
                          <th className="py-2.5 px-3">SKU</th>
                          <th className="py-2.5 px-3 text-center">Current Stock</th>
                          <th className="py-2.5 px-3 text-center">Reorder Level</th>
                          <th className="py-2.5 px-3 text-center">Safety Stock</th>
                          <th className="py-2.5 px-3 text-center">Lead Time</th>
                          <th className="py-2.5 px-3 text-center">Daily Demand</th>
                          <th className="py-2.5 px-3 text-center">Suggested Reorder</th>
                          <th className="py-2.5 px-3 text-center">Priority</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {sortedRep.slice(0, 100).map((item) => (
                          <tr key={item.product_id} className="hover:bg-slate-50 transition-colors">
                            <td className="py-3 px-3 font-semibold text-slate-900 max-w-xs truncate" title={item.title}>
                              {item.title}
                            </td>
                            <td className="py-3 px-3 font-mono text-[11px] text-slate-500">{item.sku || 'N/A'}</td>
                            <td className="py-3 px-3 text-center font-bold text-slate-900">{item.current_stock}</td>
                            <td className="py-3 px-3 text-center text-slate-600">{item.reorder_level}</td>
                            <td className="py-3 px-3 text-center text-slate-600">{item.safety_stock}</td>
                            <td className="py-3 px-3 text-center text-slate-600">{item.lead_time_days}d</td>
                            <td className="py-3 px-3 text-center text-slate-600">{item.estimated_daily_demand.toFixed(2)} u/d</td>
                            <td className="py-3 px-3 text-center font-extrabold text-amber-600">
                              +{item.suggested_replenishment_qty} units
                            </td>
                            <td className="py-3 px-3 text-center">
                              <Badge
                                variant={
                                  item.status === 'OUT_OF_STOCK'
                                    ? 'danger'
                                    : item.status === 'REPLENISHMENT_RECOMMENDED'
                                    ? 'warning'
                                    : 'info'
                                }
                                size="sm"
                              >
                                {item.status.replace(/_/g, ' ')}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        );
      })()}

      {/* =========================================================================
          SUB-TAB 4: Stock Movement Audit Ledger
          ========================================================================= */}
      {activeSubTab === 'movements' && (
        <Card className="border-slate-200/80 shadow-xs">
          <CardContent className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Inventory Movement Audit Ledger</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Append-only immutable record of all checkout deductions, purchase restocks, and adjustments
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isAdmin && vendorOptions.length > 0 && (
                  <select
                    value={catalogVendorFilter}
                    onChange={(e) => {
                      setCatalogVendorFilter(e.target.value);
                      setMovementPage(1);
                    }}
                    className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg bg-white font-medium max-w-[180px] truncate"
                  >
                    <option value="ALL">All Vendors</option>
                    {vendorOptions.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                )}

                <select
                  value={movementTypeFilter}
                  onChange={(e) => {
                    setMovementTypeFilter(e.target.value);
                    setMovementPage(1);
                  }}
                  className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg bg-white font-medium"
                >
                  <option value="">All Movement Types</option>
                  <option value="CHECKOUT_DECREMENT">Checkout Decrement</option>
                  <option value="CANCELLATION_RESTOCK">Cancellation Restock</option>
                  <option value="PURCHASE_RESTOCK">Purchase Restock</option>
                  <option value="MANUAL_ADJUSTMENT">Manual Adjustment</option>
                  <option value="WAREHOUSE_TRANSFER">Warehouse Transfer</option>
                  <option value="SHRINKAGE">Shrinkage</option>
                </select>
              </div>
            </div>

            {movements.length === 0 ? (
              <div className="p-8 text-center text-xs space-y-2 border border-dashed border-slate-200 rounded-xl">
                <span className="text-2xl block mb-1">📝</span>
                <p className="font-bold text-slate-800">No stock movements found</p>
                <p className="text-slate-500">No movements match the current filter criteria.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Timestamp</th>
                      <th className="py-2.5 px-3">Product Name</th>
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3 text-center">Change</th>
                      <th className="py-2.5 px-3 text-center">Previous</th>
                      <th className="py-2.5 px-3 text-center">New Balance</th>
                      <th className="py-2.5 px-3">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {movements.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-3 font-mono text-[11px] text-slate-500">
                          {new Date(m.created_at).toLocaleString()}
                        </td>
                        <td className="py-3 px-3 font-semibold text-slate-900 max-w-xs truncate" title={m.product_title || ''}>
                          {m.product_title || 'Product SKU'}
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-semibold text-slate-700">{m.movement_type}</span>
                        </td>
                        <td className="py-3 px-3 text-center font-bold">
                          <span className={m.change_quantity > 0 ? 'text-emerald-600' : 'text-rose-600'}>
                            {m.change_quantity > 0 ? `+${m.change_quantity}` : m.change_quantity}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center text-slate-500">{m.previous_stock}</td>
                        <td className="py-3 px-3 text-center font-bold text-slate-900">{m.new_stock}</td>
                        <td className="py-3 px-3 text-slate-500 truncate max-w-xs">{m.notes || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {movementTotal > 10 && (
              <div className="flex items-center justify-between pt-4 border-t border-slate-100 text-xs">
                <span className="text-slate-500">
                  Showing {(movementPage - 1) * 10 + 1} to {Math.min(movementPage * 10, movementTotal)} of {movementTotal} entries
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => setMovementPage((p) => Math.max(1, p - 1))}
                    disabled={movementPage <= 1}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => setMovementPage((p) => p + 1)}
                    disabled={movementPage * 10 >= movementTotal}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};
