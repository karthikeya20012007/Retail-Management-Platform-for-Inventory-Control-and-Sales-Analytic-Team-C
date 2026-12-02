/**
 * Deterministic chart transformation helpers for ShopSense Recharts visualizations.
 * Converts backend API payloads directly into structured chart series without fabrication.
 */
import type {
  AdvancedRevenueTrendPoint,
  RevenueTrendPoint,
  VendorRevenueTrendPoint,
  CategoryRevenueShareItem,
  VendorBenchmarkItem,
  CategoryBenchmarkItem,
  ReplenishmentItem,
  ProductDemandForecast,
  ClusterProfileItem,
  RecommendationEvaluation,
  RecommendedProductItem,
} from '../types';

const toNum = (val: string | number | null | undefined): number => {
  if (val === null || val === undefined) return 0;
  const parsed = typeof val === 'number' ? val : parseFloat(String(val));
  return Number.isFinite(parsed) ? parsed : 0;
};

const truncateLabel = (text: string, maxLen: number): string => {
  if (!text) return '';
  return text.length > maxLen ? `${text.slice(0, maxLen - 2)}..` : text;
};

export function transformRevenueTrendData(trend: AdvancedRevenueTrendPoint[] | null | undefined) {
  if (!Array.isArray(trend)) return [];
  return trend.map((pt) => ({
    date: pt.period,
    gross: toNum(pt.gross_revenue),
    net: toNum(pt.net_revenue),
    orders: pt.order_count || 0,
    units: pt.units_sold || 0,
    aov: toNum(pt.average_order_value),
  }));
}

export function transformSimpleRevenueTrendData(
  trend: Array<RevenueTrendPoint | VendorRevenueTrendPoint> | null | undefined
) {
  if (!Array.isArray(trend)) return [];
  return trend.map((pt) => ({
    date: pt.date,
    revenue: toNum(pt.revenue),
    order_count: 'order_count' in pt ? pt.order_count || 0 : undefined,
    units_sold: 'units_sold' in pt ? pt.units_sold || 0 : undefined,
  }));
}

export function transformCategoryShareData(
  shares: CategoryRevenueShareItem[] | null | undefined,
  limit = 8
) {
  if (!Array.isArray(shares)) return [];
  return shares.slice(0, limit).map((item) => ({
    category: item.category,
    shortCategory: truncateLabel(item.category, 20),
    revenue: toNum(item.revenue),
    units_sold: item.units_sold || 0,
    revenue_share: toNum(item.revenue_share),
  }));
}

export function transformVendorComparisonData(
  benchmarks: VendorBenchmarkItem[] | null | undefined,
  limit = 8
) {
  if (!Array.isArray(benchmarks)) return [];
  return benchmarks.slice(0, limit).map((v) => ({
    vendor_id: v.vendor_id,
    store_name: v.store_name,
    shortName: truncateLabel(v.store_name, 18),
    revenue: toNum(v.vendor_revenue),
    share: toNum(v.vendor_revenue_share),
    orders: v.vendor_order_count || 0,
    aov: toNum(v.vendor_average_order_value),
    rank: v.vendor_rank,
  }));
}

export function transformVendorCategoryData(
  benchmarks: CategoryBenchmarkItem[] | null | undefined
) {
  if (!Array.isArray(benchmarks)) return [];
  return [...benchmarks]
    .sort((a, b) => toNum(b.vendor_category_revenue) - toNum(a.vendor_category_revenue))
    .map((cb) => ({
      category: cb.category,
      shortCategory: truncateLabel(cb.category, 18),
      vendorRevenue: toNum(cb.vendor_category_revenue),
      categoryTotal: toNum(cb.category_total_revenue),
      share: toNum(cb.vendor_category_share),
      rank: cb.vendor_category_rank,
    }));
}

export function transformInventoryStatusChartData(counts: {
  healthy: number;
  low_stock: number;
  out_of_stock: number;
}) {
  return [
    { status: 'HEALTHY', label: 'Healthy Stock', count: counts.healthy || 0, fill: '#10b981' },
    { status: 'LOW_STOCK', label: 'Low Stock', count: counts.low_stock || 0, fill: '#f59e0b' },
    { status: 'OUT_OF_STOCK', label: 'Out of Stock', count: counts.out_of_stock || 0, fill: '#e11d48' },
  ];
}

export function transformReplenishmentChartData(
  items: ReplenishmentItem[] | null | undefined,
  limit = 8
) {
  if (!Array.isArray(items)) return [];
  return items
    .filter((it) => it.suggested_replenishment_qty > 0 || it.status === 'OUT_OF_STOCK')
    .sort((a, b) => b.suggested_replenishment_qty - a.suggested_replenishment_qty || a.current_stock - b.current_stock)
    .slice(0, limit)
    .map((it) => ({
      product_id: it.product_id,
      title: it.title,
      shortTitle: truncateLabel(it.title, 22),
      current_stock: it.current_stock,
      suggested_replenishment_qty: it.suggested_replenishment_qty,
      safety_stock: it.safety_stock,
    }));
}

export function transformForecastChartData(forecast: ProductDemandForecast | null | undefined) {
  if (!forecast) return [];
  const hist = Array.isArray(forecast.historical_points) ? forecast.historical_points : [];
  const future = Array.isArray(forecast.daily_forecasts) ? forecast.daily_forecasts : [];

  return [
    ...hist.map((p) => ({
      date: p.date,
      historical_demand: toNum(p.predicted_demand),
      predicted_demand: null as number | null,
    })),
    ...future.map((p) => ({
      date: p.date,
      historical_demand: null as number | null,
      predicted_demand: toNum(p.predicted_demand),
    })),
  ];
}

export function transformCustomerSegmentsChartData(
  segments: ClusterProfileItem[] | null | undefined
) {
  if (!Array.isArray(segments)) return [];
  return segments.map((s) => ({
    cluster_id: s.cluster_id,
    segment_label: s.segment_label,
    shortLabel: truncateLabel(s.segment_label, 20),
    customer_count: s.customer_count || 0,
    percentage_of_total: toNum(s.percentage_of_total),
    centroid_monetary: toNum(s.centroid_monetary),
    centroid_aov: toNum(s.centroid_average_order_value),
    centroid_frequency: toNum(s.centroid_frequency),
    centroid_recency_days: toNum(s.centroid_recency_days),
  }));
}

export function transformRecommendationEvalChartData(
  evaluation: RecommendationEvaluation | null | undefined
) {
  if (!evaluation) return [];
  return [
    {
      metric: `Exact Hit Rate @ ${evaluation.k}`,
      hybrid: Number(evaluation.hybrid_exact_hit_rate.toFixed(2)),
      popularity: Number(evaluation.popularity_exact_hit_rate.toFixed(2)),
    },
    {
      metric: `Category Hit Rate @ ${evaluation.k}`,
      hybrid: Number(evaluation.hybrid_category_hit_rate.toFixed(2)),
      popularity: Number(evaluation.popularity_category_hit_rate.toFixed(2)),
    },
  ];
}

export function transformRecommendationItemsScoreChart(
  items: RecommendedProductItem[] | null | undefined
) {
  if (!Array.isArray(items)) return [];
  return items.map((item) => ({
    product_id: item.product_id,
    title: item.title,
    shortTitle: truncateLabel(item.title, 22),
    score: Number(toNum(item.score).toFixed(4)),
    price: toNum(item.price),
  }));
}

export function transformTransactionStatusChartData(
  orders: Array<{ status?: string; total_amount?: string | number; vendor_items_total?: string | number }> | null | undefined
) {
  if (!Array.isArray(orders) || orders.length === 0) return [];
  const buckets = new Map<string, { status: string; count: number; volume: number }>();
  for (const o of orders) {
    const status = o.status || 'UNKNOWN';
    const amt = toNum(o.total_amount ?? o.vendor_items_total);
    const prev = buckets.get(status) || { status, count: 0, volume: 0 };
    prev.count += 1;
    prev.volume += amt;
    buckets.set(status, prev);
  }
  const order = ['COMPLETED', 'PENDING', 'CANCELLED', 'REFUNDED'];
  return Array.from(buckets.values()).sort((a, b) => {
    const ai = order.indexOf(a.status);
    const bi = order.indexOf(b.status);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });
}
