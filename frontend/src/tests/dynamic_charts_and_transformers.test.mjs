import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  transformRevenueTrendData,
  transformSimpleRevenueTrendData,
  transformCategoryShareData,
  transformVendorComparisonData,
  transformVendorCategoryData,
  transformInventoryStatusChartData,
  transformReplenishmentChartData,
  transformForecastChartData,
  transformCustomerSegmentsChartData,
  transformRecommendationEvalChartData,
  transformRecommendationItemsScoreChart,
  transformTransactionStatusChartData,
} from '../utils/chartTransformers.ts';

describe('ShopSense Dynamic Chart Transformation Layer (Phase 14 & Phase 20)', () => {
  test('transformRevenueTrendData reflects exact API periods and monetary values', () => {
    const res7d = transformRevenueTrendData([
      { period: '2026-11-25', gross_revenue: '11258.00', net_revenue: '11258.00', order_count: 1, units_sold: 1, average_order_value: '11258.00' },
    ]);
    const res30d = transformRevenueTrendData([
      { period: '2026-11-01', gross_revenue: '5000.00', net_revenue: '4500.00', order_count: 1, units_sold: 2, average_order_value: '4500.00' },
      { period: '2026-11-25', gross_revenue: '11258.00', net_revenue: '11258.00', order_count: 1, units_sold: 1, average_order_value: '11258.00' },
    ]);

    assert.equal(res7d.length, 1);
    assert.equal(res30d.length, 2);
    assert.equal(res7d[0].gross, 11258);
    assert.equal(res30d[0].net, 4500);
    assert.deepEqual(transformRevenueTrendData(null), []);
  });

  test('transformForecastChartData preserves all historical points and dynamic forecast horizon length', () => {
    const forecast14 = {
      product_id: 'prod-a',
      product_title: 'RFID Reader',
      forecast_horizon_days: 14,
      historical_window_days: 180,
      historical_points: Array.from({ length: 40 }, (_, i) => ({ date: `2026-09-${String((i % 28) + 1).padStart(2, '0')}`, predicted_demand: i === 0 ? 3 : 0 })),
      daily_forecasts: Array.from({ length: 14 }, (_, i) => ({ date: `2026-12-${String(i + 1).padStart(2, '0')}`, predicted_demand: 0.29 })),
      total_predicted_demand: 4.06,
      average_daily_demand: 0.29,
      historical_daily_avg: 0.5,
      methodology: 'EXPONENTIAL_SMOOTHING',
      status: 'SUCCESS',
      notes: 'ok',
    };

    const series = transformForecastChartData(forecast14);
    assert.equal(series.length, 54);
    assert.equal(series[0].historical_demand, 3);
    assert.equal(series[0].predicted_demand, null);
    assert.equal(series[40].historical_demand, null);
    assert.equal(series[40].predicted_demand, 0.29);
    assert.deepEqual(transformForecastChartData(null), []);
  });

  test('transformInventoryStatusChartData and transformReplenishmentChartData mirror backend stock states', () => {
    const stockSeries = transformInventoryStatusChartData({ healthy: 696, low_stock: 4, out_of_stock: 3 });
    assert.deepEqual(
      stockSeries.map((s) => [s.status, s.count]),
      [['HEALTHY', 696], ['LOW_STOCK', 4], ['OUT_OF_STOCK', 3]]
    );

    const repSeries = transformReplenishmentChartData([
      {
        product_id: 'p1', title: 'OOS Scale', sku: 'S1', vendor_id: 'v1', current_stock: 0, reorder_level: 15,
        safety_stock: 5, lead_time_days: 7, estimated_daily_demand: 1.5, suggested_replenishment_qty: 16,
        demand_window_days: 30, sales_history_days: 30, total_units_sold_in_window: 45, status: 'OUT_OF_STOCK', recommendation_notes: 'x',
      },
      {
        product_id: 'p2', title: 'Healthy Item', sku: 'S2', vendor_id: 'v1', current_stock: 100, reorder_level: 15,
        safety_stock: 5, lead_time_days: 7, estimated_daily_demand: 0.1, suggested_replenishment_qty: 0,
        demand_window_days: 30, sales_history_days: 30, total_units_sold_in_window: 3, status: 'SUFFICIENT_STOCK', recommendation_notes: 'ok',
      },
    ]);
    assert.equal(repSeries.length, 1);
    assert.equal(repSeries[0].suggested_replenishment_qty, 16);
  });

  test('transformCustomerSegmentsChartData maps exact cluster counts and monetary centroids', () => {
    const chartData = transformCustomerSegmentsChartData([
      {
        cluster_id: 0, segment_label: 'Champions / High-Value', description: 'desc', customer_count: 196,
        percentage_of_total: 65.1, centroid_recency_days: 50, centroid_frequency: 6.2,
        centroid_monetary: '350000.00', centroid_average_order_value: '56000.00', recommended_action: 'VIP',
      },
      {
        cluster_id: -1, segment_label: 'Non-Purchasing / Inactive Leads', description: 'none', customer_count: 2,
        percentage_of_total: 0.7, centroid_recency_days: 365, centroid_frequency: 0,
        centroid_monetary: '0.00', centroid_average_order_value: '0.00', recommended_action: 'Welcome',
      },
    ]);
    assert.equal(chartData.length, 2);
    assert.equal(chartData[0].customer_count, 196);
    assert.equal(chartData[0].centroid_monetary, 350000);
    assert.equal(chartData[1].customer_count, 2);
  });

  test('transformRecommendationEvalChartData and score chart reflect API metrics directly', () => {
    const evalSeries = transformRecommendationEvalChartData({
      k: 5,
      train_orders_count: 1000,
      test_orders_count: 250,
      evaluated_customers_count: 180,
      hybrid_exact_hit_rate: 4.35,
      hybrid_exact_precision: 1.1,
      hybrid_category_hit_rate: 61.41,
      popularity_exact_hit_rate: 3.1,
      popularity_category_hit_rate: 55.2,
      lift_over_popularity: 40.32,
      methodology: 'chrono',
      target_relevance_analysis: 'analysis',
    });
    assert.equal(evalSeries.length, 2);
    assert.equal(evalSeries[0].metric, 'Exact Hit Rate @ 5');
    assert.equal(evalSeries[0].hybrid, 4.35);
    assert.equal(evalSeries[0].popularity, 3.1);

    const scoreSeries = transformRecommendationItemsScoreChart([
      { product_id: 'a', title: 'Item A', sku: 'S1', price: '12000', category: 'POS', vendor_id: 'v1', score: 0.8421, recommendation_reason: 'Co-purchase', stock_quantity: 10 },
    ]);
    assert.equal(scoreSeries[0].score, 0.8421);
  });

  test('transformTransactionStatusChartData handles both Admin total_amount and Vendor vendor_items_total', () => {
    const series = transformTransactionStatusChartData([
      { status: 'COMPLETED', total_amount: '15000.00' },
      { status: 'COMPLETED', vendor_items_total: '5000.00' },
      { status: 'PENDING', vendor_items_total: '3000.00' },
    ]);
    assert.equal(series.length, 2);
    assert.deepEqual(series[0], { status: 'COMPLETED', count: 2, volume: 20000 });
    assert.deepEqual(series[1], { status: 'PENDING', count: 1, volume: 3000 });
  });

  test('transformVendorComparisonData, transformVendorCategoryData, transformCategoryShareData, and transformSimpleRevenueTrendData parse numbers deterministically', () => {
    const simple = transformSimpleRevenueTrendData([{ date: '2026-10-01', revenue: '42000.50', order_count: 3 }]);
    assert.equal(simple[0].revenue, 42000.5);

    const cats = transformCategoryShareData([{ category: 'RFID Tags & Smart Readers', revenue: '90000', units_sold: 12, revenue_share: '60.0' }]);
    assert.equal(cats[0].revenue_share, 60);

    const vend = transformVendorComparisonData([
      {
        vendor_id: 'v1', store_name: 'Sundaram Retail IoT Systems', vendor_revenue: '903241.00', marketplace_revenue: '88800302.00',
        vendor_revenue_share: '1.02', vendor_order_count: 43, marketplace_order_count: 1477,
        vendor_average_order_value: '21005.60', marketplace_average_order_value: '60122.07',
        vendor_units_sold: 78, marketplace_units_sold: 7360, vendor_product_count: 7,
        vendor_rank: 10, vendor_percentile: '89.7', category_benchmarks: [],
      },
    ]);
    assert.equal(vend[0].revenue, 903241);

    const vendCat = transformVendorCategoryData([
      { category: 'RFID', vendor_category_revenue: '50000', category_total_revenue: '200000', vendor_category_share: '25.0', vendor_category_rank: 2, category_vendor_count: 10 },
    ]);
    assert.equal(vendCat[0].vendorRevenue, 50000);
    assert.equal(vendCat[0].rank, 2);
  });
});
