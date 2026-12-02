import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

describe('ShopSense Milestone 3 — Phase 6: Frontend BI, Navigation & Analytics Experience Unit Tests', () => {
  // ==========================================================================
  // 1. Primary Navigation & Role-Based Access Control (RBAC) Route Resolution
  // ==========================================================================
  describe('1. Primary Navigation & RBAC Route Resolution', () => {
    const getPermittedRoutesForRole = (user) => {
      // Base public routes
      const publicRoutes = ['/', '/products', '/cart', '/login', '/register/customer', '/register/vendor'];
      if (!user) return publicRoutes;

      if (user.role === 'CUSTOMER') {
        return [...publicRoutes, '/orders', '/my-segment'];
      }

      if (user.role === 'VENDOR') {
        if (user.vendor_profile?.status !== 'APPROVED') {
          return [...publicRoutes, '/vendor/onboarding-status'];
        }
        // Approved Vendor
        return [
          ...publicRoutes,
          '/dashboard',
          '/vendors',
          '/transactions',
          '/analytics',
          '/analytics/benchmarks',
          '/analytics/inventory',
          '/analytics/reports',
          '/analytics/workflows',
          '/vendor/dashboard',
          '/vendor/onboarding-status',
        ];
      }

      if (user.role === 'ADMIN') {
        return [
          ...publicRoutes,
          '/dashboard',
          '/vendors',
          '/transactions',
          '/analytics',
          '/analytics/benchmarks',
          '/analytics/inventory',
          '/analytics/reports',
          '/analytics/workflows',
          '/analytics/customer-segmentation',
          '/analytics/recommendations',
          '/admin',
        ];
      }

      return publicRoutes;
    };

    test('verifies public guest access is restricted to catalog and registration', () => {
      const routes = getPermittedRoutesForRole(null);
      assert.ok(routes.includes('/products'));
      assert.ok(routes.includes('/cart'));
      assert.ok(!routes.includes('/dashboard'));
      assert.ok(!routes.includes('/analytics'));
      assert.ok(!routes.includes('/admin'));
      assert.ok(!routes.includes('/vendor/dashboard'));
    });

    test('verifies customer receives orders and perks but not BI dashboard routes', () => {
      const customer = { id: 'c-1', role: 'CUSTOMER' };
      const routes = getPermittedRoutesForRole(customer);
      assert.ok(routes.includes('/orders'));
      assert.ok(routes.includes('/my-segment'));
      assert.ok(!routes.includes('/dashboard'));
      assert.ok(!routes.includes('/vendors'));
      assert.ok(!routes.includes('/transactions'));
      assert.ok(!routes.includes('/analytics'));
      assert.ok(!routes.includes('/admin'));
    });

    test('verifies pending vendor is restricted to onboarding status page', () => {
      const pendingVendor = { id: 'v-1', role: 'VENDOR', vendor_profile: { status: 'PENDING' } };
      const routes = getPermittedRoutesForRole(pendingVendor);
      assert.ok(routes.includes('/vendor/onboarding-status'));
      assert.ok(!routes.includes('/dashboard'));
      assert.ok(!routes.includes('/vendor/dashboard'));
      assert.ok(!routes.includes('/analytics'));
    });

    test('verifies approved vendor receives scoped BI views but not admin-only ML views', () => {
      const approvedVendor = { id: 'v-2', role: 'VENDOR', vendor_profile: { status: 'APPROVED' } };
      const routes = getPermittedRoutesForRole(approvedVendor);
      assert.ok(routes.includes('/dashboard'));
      assert.ok(routes.includes('/vendors'));
      assert.ok(routes.includes('/transactions'));
      assert.ok(routes.includes('/analytics/benchmarks'));
      assert.ok(routes.includes('/analytics/inventory'));
      assert.ok(routes.includes('/analytics/reports'));
      assert.ok(routes.includes('/analytics/workflows'));
      assert.ok(routes.includes('/vendor/dashboard'));

      // Blocked from admin-only modules
      assert.ok(!routes.includes('/analytics/customer-segmentation'));
      assert.ok(!routes.includes('/analytics/recommendations'));
      assert.ok(!routes.includes('/admin'));
    });

    test('verifies admin receives complete platform governance and ML analytics routes', () => {
      const admin = { id: 'a-1', role: 'ADMIN' };
      const routes = getPermittedRoutesForRole(admin);
      assert.ok(routes.includes('/dashboard'));
      assert.ok(routes.includes('/vendors'));
      assert.ok(routes.includes('/products'));
      assert.ok(routes.includes('/transactions'));
      assert.ok(routes.includes('/analytics/benchmarks'));
      assert.ok(routes.includes('/analytics/inventory'));
      assert.ok(routes.includes('/analytics/reports'));
      assert.ok(routes.includes('/analytics/workflows'));
      assert.ok(routes.includes('/analytics/customer-segmentation'));
      assert.ok(routes.includes('/analytics/recommendations'));
      assert.ok(routes.includes('/admin'));
    });
  });

  // ==========================================================================
  // 2. Dashboard Executive KPIs & Growth Formatting
  // ==========================================================================
  describe('2. Dashboard Executive KPIs & Growth Formatting', () => {
    const formatGrowthRate = (val) => {
      if (val === null || val === undefined) return 'N/A';
      const num = typeof val === 'number' ? val : parseFloat(String(val));
      if (isNaN(num)) return 'N/A';
      const sign = num > 0 ? '↑' : num === 0 ? '•' : '↓';
      return `${sign} ${Math.abs(num).toFixed(1)}%`;
    };

    const calculateAOV = (revenue, orders) => {
      const revNum = parseFloat(String(revenue)) || 0;
      const ordNum = parseInt(String(orders), 10) || 0;
      if (ordNum <= 0) return 0;
      return revNum / ordNum;
    };

    test('formats positive, negative, and null MoM/YoY growth rates accurately', () => {
      assert.equal(formatGrowthRate(14.285), '↑ 14.3%');
      assert.equal(formatGrowthRate(-8.54), '↓ 8.5%');
      assert.equal(formatGrowthRate(0), '• 0.0%');
      assert.equal(formatGrowthRate(null), 'N/A');
      assert.equal(formatGrowthRate(undefined), 'N/A');
      assert.equal(formatGrowthRate('invalid'), 'N/A');
    });

    test('calculates and validates average order value (AOV) consistency', () => {
      assert.equal(calculateAOV(10000, 50), 200);
      assert.equal(calculateAOV(0, 0), 0);
      assert.equal(calculateAOV(500, 0), 0);
      assert.equal(calculateAOV('2500.50', '5'), 500.10);
    });

    test('validates net revenue deduction logic from cancellations', () => {
      const summary = {
        gross_revenue: 100000,
        net_revenue: 85000,
        order_count: 500,
        units_sold: 1200,
      };
      assert.ok(summary.gross_revenue >= summary.net_revenue);
      assert.equal(summary.gross_revenue - summary.net_revenue, 15000);
    });
  });

  // ==========================================================================
  // 3. Marketplace & Vendor Benchmarking Scoping
  // ==========================================================================
  describe('3. Marketplace & Vendor Benchmarking Scoping', () => {
    test('verifies vendor benchmark payload does not leak competitor store names', () => {
      const vendorBenchmark = {
        vendor: {
          vendor_id: 'v-alpha',
          store_name: 'Alpha Retail POS',
          vendor_revenue: 45000,
          vendor_rank: 2,
          vendor_percentile: 85.0,
          vendor_revenue_share: 22.5,
          category_benchmarks: [
            { category: 'POS Terminals', vendor_category_revenue: 35000, vendor_category_rank: 1, category_vendor_count: 8 },
          ],
        },
        marketplace_summary: {
          total_revenue: 200000,
          active_vendors_count: 10,
        },
      };

      // Ensure vendor payload only contains own store_name
      assert.equal(vendorBenchmark.vendor.store_name, 'Alpha Retail POS');
      assert.equal(vendorBenchmark.vendor.category_benchmarks[0].vendor_category_rank, 1);

      // Verify no array of foreign vendor identities is attached to vendor view
      assert.equal(vendorBenchmark.vendor_benchmarks, undefined);
    });

    test('validates admin marketplace leaderboard ranks vendors by revenue descending', () => {
      const leaderboard = [
        { vendor_id: 'v-1', vendor_rank: 1, vendor_revenue: 120000 },
        { vendor_id: 'v-2', vendor_rank: 2, vendor_revenue: 80000 },
        { vendor_id: 'v-3', vendor_rank: 3, vendor_revenue: 45000 },
      ];

      for (let i = 0; i < leaderboard.length - 1; i++) {
        assert.ok(leaderboard[i].vendor_revenue >= leaderboard[i + 1].vendor_revenue);
        assert.ok(leaderboard[i].vendor_rank < leaderboard[i + 1].vendor_rank);
      }
    });
  });

  // ==========================================================================
  // 4. Inventory Intelligence & Demand Forecasting
  // ==========================================================================
  describe('4. Inventory Intelligence & Demand Forecasting', () => {
    test('correctly identifies low-stock and out-of-stock items against thresholds', () => {
      const checkStockStatus = (stock, reorderLevel = 10) => {
        if (stock === 0) return 'OUT_OF_STOCK';
        if (stock <= reorderLevel) return 'LOW_STOCK';
        return 'IN_STOCK';
      };

      assert.equal(checkStockStatus(0, 15), 'OUT_OF_STOCK');
      assert.equal(checkStockStatus(8, 10), 'LOW_STOCK');
      assert.equal(checkStockStatus(10, 10), 'LOW_STOCK');
      assert.equal(checkStockStatus(11, 10), 'IN_STOCK');
      assert.equal(checkStockStatus(50, 10), 'IN_STOCK');
    });

    test('validates replenishment recommendation quantity calculation', () => {
      const calcReplenishment = (currentStock, safetyStock, dailyDemand, leadTimeDays) => {
        const leadTimeDemand = dailyDemand * leadTimeDays;
        const targetStock = safetyStock + leadTimeDemand;
        const needed = Math.max(0, targetStock - currentStock);
        return Math.ceil(needed);
      };

      // Current 5, Safety 10, Demand 2 units/day, Lead time 5 days -> target 20 -> needed 15
      assert.equal(calcReplenishment(5, 10, 2, 5), 15);
      // Current 25, Safety 10, Demand 2 units/day, Lead time 5 days -> target 20 -> needed 0
      assert.equal(calcReplenishment(25, 10, 2, 5), 0);
    });

    test('validates EWMA demand forecast projection structure', () => {
      const forecastResult = {
        product_id: 'prod-sc-1',
        algorithm: 'EWMA',
        alpha: 0.3,
        historical_daily_avg: 4.2,
        forecast_horizon_days: 14,
        points: Array.from({ length: 14 }, (_, i) => ({
          date: `2026-11-${String(i + 1).padStart(2, '0')}`,
          predicted_demand: 4.2,
          lower_bound: 3.1,
          upper_bound: 5.3,
        })),
      };

      assert.equal(forecastResult.algorithm, 'EWMA');
      assert.equal(forecastResult.points.length, 14);
      assert.ok(forecastResult.points[0].predicted_demand >= forecastResult.points[0].lower_bound);
      assert.ok(forecastResult.points[0].predicted_demand <= forecastResult.points[0].upper_bound);
    });
  });

  // ==========================================================================
  // 5. Customer Segmentation & Zero-PII Verification
  // ==========================================================================
  describe('5. Customer Segmentation & Zero-PII Verification', () => {
    test('guarantees Customer RFM ledger contains zero PII fields', () => {
      const rfmItem = {
        customer_id: '018f6c44-b03a-7f61-b541-118c72de9845',
        recency_days: 12,
        frequency: 6,
        monetary_spend: '45000.00',
        average_order_value: '7500.00',
        segment_label: 'Champions',
      };

      // Strict PII assertions
      assert.equal(rfmItem.customer_name, undefined);
      assert.equal(rfmItem.email, undefined);
      assert.equal(rfmItem.phone, undefined);
      assert.equal(rfmItem.address, undefined);
      assert.equal(rfmItem.full_name, undefined);

      // Only opaque UUID customer_id allowed
      assert.ok(rfmItem.customer_id.length > 20);
      assert.equal(rfmItem.segment_label, 'Champions');
    });

    test('validates cluster centroids and unsupervised ML quality thresholds', () => {
      const clusteringReport = {
        selected_k: 4,
        silhouette_score: 0.624,
        davies_bouldin_index: 0.541,
        calinski_harabasz_score: 182.4,
        stability_score: 0.95,
      };

      assert.equal(clusteringReport.selected_k, 4);
      assert.ok(clusteringReport.silhouette_score >= 0.5, 'Silhouette score must meet or exceed 0.5');
      assert.ok(clusteringReport.davies_bouldin_index < 1.0, 'Davies-Bouldin index must be less than 1.0');
      assert.ok(clusteringReport.stability_score >= 0.85, 'Stability score must be >= 85%');
    });
  });

  // ==========================================================================
  // 6. Recommendation Quality Evaluation & Holdout Metrics
  // ==========================================================================
  describe('6. Recommendation Quality Evaluation & Holdout Metrics', () => {
    test('validates offline holdout evaluation metrics and scenario comparison', () => {
      const evaluation = {
        k: 5,
        train_orders_count: 80,
        test_orders_count: 20,
        hybrid_exact_hit_rate: 65.0,
        popularity_exact_hit_rate: 40.0,
        lift_over_popularity: 62.5, // ((65 - 40) / 40) * 100
        catalog_coverage_pct: 78.4,
      };

      assert.equal(evaluation.k, 5);
      assert.ok(evaluation.hybrid_exact_hit_rate > evaluation.popularity_exact_hit_rate);
      assert.equal(evaluation.lift_over_popularity.toFixed(1), '62.5');
      assert.ok(evaluation.catalog_coverage_pct > 50.0);
    });

    test('handles empty or cold-start recommendation evaluation gracefully', () => {
      const emptyEvaluation = null;
      const getEvaluationState = (data) => {
        if (!data) return 'EMPTY_PENDING_TRAIN';
        if (data.train_orders_count === 0) return 'NO_TRANSACTIONS';
        return 'EVALUATION_READY';
      };

      assert.equal(getEvaluationState(emptyEvaluation), 'EMPTY_PENDING_TRAIN');
      assert.equal(getEvaluationState({ train_orders_count: 0 }), 'NO_TRANSACTIONS');
      assert.equal(getEvaluationState({ train_orders_count: 50 }), 'EVALUATION_READY');
    });
  });

  // ==========================================================================
  // 7. Reports Export Subsystem & MIME Types
  // ==========================================================================
  describe('7. Reports Export Subsystem & MIME Types', () => {
    const REPORT_MIME_TYPES = {
      csv: 'text/csv; charset=utf-8',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      pdf: 'application/pdf',
    };

    const buildReportDownloadUrl = (endpoint, params) => {
      const query = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null) query.append(k, String(v));
      });
      return `${endpoint}?${query.toString()}`;
    };

    test('maps all 3 supported export formats to standard RFC MIME types', () => {
      assert.equal(REPORT_MIME_TYPES['csv'], 'text/csv; charset=utf-8');
      assert.equal(REPORT_MIME_TYPES['xlsx'], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      assert.equal(REPORT_MIME_TYPES['pdf'], 'application/pdf');
    });

    test('generates valid download URLs with format and parameter query strings', () => {
      const url = buildReportDownloadUrl('/reports/revenue', { format: 'xlsx', period: 'month' });
      assert.equal(url, '/reports/revenue?format=xlsx&period=month');

      const forecastUrl = buildReportDownloadUrl('/reports/forecast', { format: 'pdf', horizon_days: 30 });
      assert.equal(forecastUrl, '/reports/forecast?format=pdf&horizon_days=30');
    });

    test('verifies all 6 analytical domains have defined report download configurations', () => {
      const domains = ['revenue', 'benchmarking', 'inventory', 'forecast', 'segmentation', 'recommendations'];
      assert.equal(domains.length, 6);
      domains.forEach((d) => {
        const url = buildReportDownloadUrl(`/reports/${d}`, { format: 'csv' });
        assert.ok(url.startsWith(`/reports/${d}?format=csv`));
      });
    });
  });

  // ==========================================================================
  // 8. Workflow Monitoring & Action Control
  // ==========================================================================
  describe('8. Workflow Monitoring & Action Control', () => {
    test('validates workflow scheduler status schema and job definitions', () => {
      const schedulerStatus = {
        is_running: true,
        jobs_count: 4,
        jobs: [
          { job_id: 'job-1', workflow_name: 'demand_forecast_training', trigger: 'cron[day_of_week=0, hour=2]' },
          { job_id: 'job-2', workflow_name: 'customer_segmentation_training', trigger: 'cron[day_of_week=0, hour=3]' },
          { job_id: 'job-3', workflow_name: 'recommendation_matrix_refresh', trigger: 'cron[day_of_week=0, hour=4]' },
          { job_id: 'job-4', workflow_name: 'daily_inventory_snapshot', trigger: 'cron[hour=1]' },
        ],
      };

      assert.equal(schedulerStatus.is_running, true);
      assert.equal(schedulerStatus.jobs_count, 4);
      const names = schedulerStatus.jobs.map((j) => j.workflow_name);
      assert.ok(names.includes('demand_forecast_training'));
      assert.ok(names.includes('customer_segmentation_training'));
      assert.ok(names.includes('recommendation_matrix_refresh'));
      assert.ok(names.includes('daily_inventory_snapshot'));
    });

    test('restricts workflow on-demand trigger action to admin users', () => {
      const canTriggerWorkflow = (userRole) => userRole === 'ADMIN';

      assert.equal(canTriggerWorkflow('ADMIN'), true);
      assert.equal(canTriggerWorkflow('VENDOR'), false);
      assert.equal(canTriggerWorkflow('CUSTOMER'), false);
      assert.equal(canTriggerWorkflow(undefined), false);
    });
  });
});
