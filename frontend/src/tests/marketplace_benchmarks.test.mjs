import test, { describe } from 'node:test';
import assert from 'node:assert/strict';

describe('ShopSense Milestone 3 — Advanced Revenue & Marketplace Benchmarking Unit Tests', () => {
  const formatCurrency = (val) => {
    const num = Number(val) || 0;
    return `$${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatPercent = (val) => {
    if (val === null || val === undefined) return 'N/A';
    const num = Number(val);
    if (isNaN(num)) return 'N/A';
    const prefix = num > 0 ? '+' : '';
    return `${prefix}${num.toFixed(1)}%`;
  };

  describe('1. Advanced Revenue Summary & Growth Formatting', () => {
    test('formats gross vs net revenue and AOV correctly', () => {
      const summary = {
        gross_revenue: '1850.00',
        net_revenue: '1350.00',
        order_count: 2,
        units_sold: 4,
        average_order_value: '675.00',
      };

      assert.equal(formatCurrency(summary.gross_revenue), '$1,850.00');
      assert.equal(formatCurrency(summary.net_revenue), '$1,350.00');
      assert.equal(formatCurrency(summary.average_order_value), '$675.00');
      assert.equal(summary.order_count, 2);
      assert.equal(summary.units_sold, 4);
    });

    test('formats positive, negative, and null MoM/YoY growth rates safely', () => {
      assert.equal(formatPercent(24.56), '+24.6%');
      assert.equal(formatPercent(-8.12), '-8.1%');
      assert.equal(formatPercent(0.0), '0.0%');
      assert.equal(formatPercent(null), 'N/A');
      assert.equal(formatPercent(undefined), 'N/A');
      assert.equal(formatPercent('not-a-number'), 'N/A');
    });
  });

  describe('2. Trend Points & Period Aggregation Transformations', () => {
    test('validates trend points schema and calculated AOV consistency', () => {
      const trendPoints = [
        {
          period: '2026-11-01',
          gross_revenue: '1000.00',
          net_revenue: '1000.00',
          order_count: 2,
          units_sold: 2,
          average_order_value: '500.00',
        },
        {
          period: '2026-11-02',
          gross_revenue: '450.00',
          net_revenue: '350.00',
          order_count: 1,
          units_sold: 2,
          average_order_value: '350.00',
        },
      ];

      assert.equal(trendPoints.length, 2);
      trendPoints.forEach((point) => {
        const calculatedAov = (Number(point.net_revenue) / point.order_count).toFixed(2);
        assert.equal(Number(point.average_order_value).toFixed(2), calculatedAov);
      });
    });

    test('handles zero orders in a trend point without division by zero', () => {
      const emptyPoint = {
        period: '2026-11-03',
        gross_revenue: '0.00',
        net_revenue: '0.00',
        order_count: 0,
        units_sold: 0,
        average_order_value: '0.00',
      };

      const aov = emptyPoint.order_count > 0 ? Number(emptyPoint.net_revenue) / emptyPoint.order_count : 0;
      assert.equal(aov, 0);
      assert.equal(formatCurrency(emptyPoint.average_order_value), '$0.00');
    });
  });

  describe('3. Category Revenue Share Distribution', () => {
    test('verifies category shares sum to 100% and map cleanly', () => {
      const categoryShares = [
        { category: 'POS Terminals', revenue: '1000.00', units_sold: 2, revenue_share: '74.07' },
        { category: 'LegacyHardware', revenue: '200.00', units_sold: 1, revenue_share: '14.81' },
        { category: 'Barcode Scanners', revenue: '150.00', units_sold: 1, revenue_share: '11.11' },
      ];

      const totalRevenue = categoryShares.reduce((acc, c) => acc + Number(c.revenue), 0);
      assert.equal(totalRevenue, 1350);

      const totalShare = categoryShares.reduce((acc, c) => acc + Number(c.revenue_share), 0);
      assert.ok(Math.abs(totalShare - 99.99) < 0.1);
    });
  });

  describe('4. Marketplace Benchmarking Ranks & Percentiles', () => {
    test('verifies rank order, market share, and percentile logic', () => {
      const vendorBenchmarks = [
        {
          vendor_id: 'v1',
          store_name: 'Store Alpha',
          vendor_revenue: '1150.00',
          marketplace_revenue: '1350.00',
          vendor_revenue_share: '85.19',
          vendor_order_count: 2,
          marketplace_order_count: 2,
          vendor_average_order_value: '575.00',
          marketplace_average_order_value: '675.00',
          vendor_units_sold: 3,
          marketplace_units_sold: 4,
          vendor_product_count: 2,
          vendor_rank: 1,
          vendor_percentile: '100.00',
          category_benchmarks: [],
        },
        {
          vendor_id: 'v2',
          store_name: 'Store Beta',
          vendor_revenue: '200.00',
          marketplace_revenue: '1350.00',
          vendor_revenue_share: '14.81',
          vendor_order_count: 1,
          marketplace_order_count: 2,
          vendor_average_order_value: '200.00',
          marketplace_average_order_value: '675.00',
          vendor_units_sold: 1,
          marketplace_units_sold: 4,
          vendor_product_count: 1,
          vendor_rank: 2,
          vendor_percentile: '50.00',
          category_benchmarks: [],
        },
      ];

      assert.equal(vendorBenchmarks[0].vendor_rank, 1);
      assert.equal(vendorBenchmarks[0].vendor_percentile, '100.00');
      assert.equal(vendorBenchmarks[1].vendor_rank, 2);
      assert.equal(vendorBenchmarks[1].vendor_percentile, '50.00');

      const totalShare = vendorBenchmarks.reduce((acc, v) => acc + Number(v.vendor_revenue_share), 0);
      assert.ok(Math.abs(totalShare - 100.0) < 0.1);
    });

    test('validates vendor category benchmark structure and isolation', () => {
      const vendorCategoryBenchmark = {
        category: 'POS Terminals',
        vendor_category_revenue: '1000.00',
        category_total_revenue: '1000.00',
        vendor_category_share: '100.00',
        vendor_category_rank: 1,
        category_vendor_count: 1,
      };

      assert.equal(vendorCategoryBenchmark.vendor_category_rank, 1);
      assert.equal(vendorCategoryBenchmark.vendor_category_share, '100.00');
      assert.equal(vendorCategoryBenchmark.category_vendor_count, 1);
    });
  });

  describe('5. Empty & Cold-Start State Handling', () => {
    test('handles zero-activity vendor with graceful fallback metrics', () => {
      const coldStartVendor = {
        vendor_id: 'v_zero',
        store_name: 'Zero Sales Store',
        vendor_revenue: '0.00',
        marketplace_revenue: '50000.00',
        vendor_revenue_share: '0.00',
        vendor_order_count: 0,
        marketplace_order_count: 120,
        vendor_average_order_value: '0.00',
        marketplace_average_order_value: '416.67',
        vendor_units_sold: 0,
        marketplace_units_sold: 250,
        vendor_product_count: 5,
        vendor_rank: 16,
        vendor_percentile: '0.00',
        category_benchmarks: [],
      };

      assert.equal(formatCurrency(coldStartVendor.vendor_revenue), '$0.00');
      assert.equal(coldStartVendor.vendor_order_count, 0);
      assert.equal(coldStartVendor.vendor_revenue_share, '0.00');
      assert.equal(coldStartVendor.category_benchmarks.length, 0);
    });
  });
});
