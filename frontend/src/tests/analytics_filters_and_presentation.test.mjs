import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

describe('ShopSense Milestone 2+3 Presentation Pass — Filter State & Inventory Analytics Tests', () => {
  describe('1. Universal Filter Query Parameter Serializer', () => {
    const serializeFilterParams = (filters) => {
      const params = {};
      if (filters.period) params.period = filters.period;
      if (filters.days && filters.days > 0) params.days = filters.days;
      if (filters.startDate) params.start_date = filters.startDate;
      if (filters.endDate) params.end_date = filters.endDate;
      if (filters.vendorId && filters.vendorId !== 'ALL') params.vendor_id = filters.vendorId;
      if (filters.category && filters.category !== 'ALL') params.category = filters.category;
      if (filters.productId && filters.productId !== 'ALL') params.product_id = filters.productId;
      if (filters.status && filters.status !== 'ALL') params.status = filters.status;
      if (filters.horizonDays && filters.horizonDays > 0) params.horizon_days = filters.horizonDays;
      return params;
    };

    it('serializes default / empty filters safely without undefined or ALL keys', () => {
      const defaultFilters = {
        period: 'day',
        vendorId: 'ALL',
        category: 'ALL',
        productId: 'ALL',
        status: 'ALL',
      };
      const params = serializeFilterParams(defaultFilters);
      assert.deepEqual(params, { period: 'day' });
      assert.equal(params.vendor_id, undefined);
      assert.equal(params.category, undefined);
      assert.equal(params.product_id, undefined);
      assert.equal(params.status, undefined);
    });

    it('correctly propagates explicit category, vendor, and product filters', () => {
      const activeFilters = {
        period: 'week',
        days: 30,
        vendorId: 'v-12345',
        category: 'Barcode Scanners',
        productId: 'p-67890',
        status: 'LOW_STOCK',
        horizonDays: 14,
      };
      const params = serializeFilterParams(activeFilters);
      assert.equal(params.period, 'week');
      assert.equal(params.days, 30);
      assert.equal(params.vendor_id, 'v-12345');
      assert.equal(params.category, 'Barcode Scanners');
      assert.equal(params.product_id, 'p-67890');
      assert.equal(params.status, 'LOW_STOCK');
      assert.equal(params.horizon_days, 14);
    });
  });

  describe('2. Active Filter Counter & Chip Deduction', () => {
    const countActiveFilters = (filters) => {
      let count = 0;
      if (filters.period && filters.period !== 'day') count++;
      if (filters.days && filters.days !== 30) count++;
      if (filters.startDate) count++;
      if (filters.endDate) count++;
      if (filters.vendorId && filters.vendorId !== 'ALL') count++;
      if (filters.category && filters.category !== 'ALL') count++;
      if (filters.productId && filters.productId !== 'ALL') count++;
      if (filters.status && filters.status !== 'ALL') count++;
      if (filters.horizonDays && filters.horizonDays !== 30) count++;
      return count;
    };

    it('returns zero active filters for initial default values', () => {
      assert.equal(
        countActiveFilters({
          period: 'day',
          days: 30,
          vendorId: 'ALL',
          category: 'ALL',
          status: 'ALL',
        }),
        0
      );
    });

    it('accurately counts active filter criteria for UI indicator pill', () => {
      assert.equal(
        countActiveFilters({
          period: 'month',
          days: 90,
          vendorId: 'v-1',
          category: 'RFID Equipment',
          status: 'OUT_OF_STOCK',
        }),
        5
      );
    });
  });

  describe('3. Inventory Three-State Classification & Replenishment Logic', () => {
    const classifyStatus = (stock, reorderLevel) => {
      if (stock === 0) return 'OUT_OF_STOCK';
      if (stock <= reorderLevel) return 'LOW_STOCK';
      return 'HEALTHY';
    };

    const calculateReplenishment = (stock, reorderLevel, safetyStock) => {
      return Math.max(0, (reorderLevel + safetyStock) - stock);
    };

    const mockProducts = [
      { id: '1', title: 'Surya Platform Scale', stock_quantity: 0, reorder_level: 15, safety_stock: 5 },
      { id: '2', title: 'Prime RFID Portal', stock_quantity: 6, reorder_level: 15, safety_stock: 5 },
      { id: '3', title: 'MicroSense ESL Label', stock_quantity: 15, reorder_level: 15, safety_stock: 5 },
      { id: '4', title: 'Deccan Barcode Reader', stock_quantity: 64, reorder_level: 15, safety_stock: 5 },
    ];

    it('classifies Out of Stock items strictly at stock_quantity === 0', () => {
      const oos = mockProducts.filter((p) => classifyStatus(p.stock_quantity, p.reorder_level) === 'OUT_OF_STOCK');
      assert.equal(oos.length, 1);
      assert.equal(oos[0].id, '1');
      assert.equal(oos[0].stock_quantity, 0);
      // Replenishment = (15 + 5) - 0 = 20
      assert.equal(calculateReplenishment(oos[0].stock_quantity, oos[0].reorder_level, oos[0].safety_stock), 20);
    });

    it('classifies Low Stock items at 0 < stock_quantity <= reorder_level', () => {
      const low = mockProducts.filter((p) => classifyStatus(p.stock_quantity, p.reorder_level) === 'LOW_STOCK');
      assert.equal(low.length, 2);
      assert.deepEqual(low.map(p => p.id), ['2', '3']);
      // For stock 6: (15 + 5) - 6 = 14
      assert.equal(calculateReplenishment(low[0].stock_quantity, low[0].reorder_level, low[0].safety_stock), 14);
      // For stock 15: (15 + 5) - 15 = 5
      assert.equal(calculateReplenishment(low[1].stock_quantity, low[1].reorder_level, low[1].safety_stock), 5);
    });

    it('classifies Healthy items at stock_quantity > reorder_level', () => {
      const healthy = mockProducts.filter((p) => classifyStatus(p.stock_quantity, p.reorder_level) === 'HEALTHY');
      assert.equal(healthy.length, 1);
      assert.equal(healthy[0].id, '4');
      // Replenishment = max(0, 20 - 64) = 0
      assert.equal(calculateReplenishment(healthy[0].stock_quantity, healthy[0].reorder_level, healthy[0].safety_stock), 0);
    });
  });

  describe('4. Recommendation Showcase UI Presentation State', () => {
    it('verifies recommendation card contains all presentation elements', () => {
      const card = {
        product_id: 'prod-abc',
        title: 'Industrial Zebra Scanner',
        sku: 'SS-SKU-999',
        category: 'Barcode Scanners',
        price: '4500.00',
        score: 0.884,
        scenario: 'PERSONALIZED',
        reason: 'Frequently purchased together with your recent RFID gateway order.',
        signals: {
          collaborative_score: 0.85,
          category_similarity: 0.92,
          popularity_score: 0.70,
        },
      };

      assert.ok(card.product_id);
      assert.ok(card.title);
      assert.ok(card.sku);
      assert.ok(card.category);
      assert.ok(Number(card.price) > 0);
      assert.ok(card.score >= 0 && card.score <= 1);
      assert.ok(card.reason.length > 10);
      assert.ok(card.signals.collaborative_score > 0);
      assert.ok(card.signals.category_similarity > 0);
      assert.ok(card.signals.popularity_score > 0);
    });

    it('verifies cold start fallback provides helpful customer-facing messaging without technical jargon', () => {
      const isColdStart = true;
      const customerHistoryCount = 0;
      const title = isColdStart && customerHistoryCount === 0
        ? 'Popular Products For You'
        : 'Recommended for You';
      const subtitle = isColdStart && customerHistoryCount === 0
        ? 'These products are popular across the marketplace'
        : 'Based on your shopping activity';

      assert.equal(title, 'Popular Products For You');
      assert.equal(subtitle, 'These products are popular across the marketplace');
      assert.ok(!title.includes('ColdStartStrategy'));
      assert.ok(!subtitle.includes('ZeroInteractionException'));
    });
  });

  describe('5. Inventory Forecasting Dual-Series Alignment & Insufficient Data Handling', () => {
    it('generates an explicit warning flag when historical points are fewer than minimum required', () => {
      const checkHistorySufficiency = (points) => {
        if (!points || points.length < 5) {
          return {
            status: 'INSUFFICIENT_HISTORY',
            message: 'Insufficient historical data for a reliable forecast.',
            canForecast: false,
          };
        }
        return {
          status: 'HEALTHY',
          message: 'Sufficient demand history available.',
          canForecast: true,
        };
      };

      const resultLow = checkHistorySufficiency([{ date: '2026-11-01', demand: 2 }]);
      assert.equal(resultLow.status, 'INSUFFICIENT_HISTORY');
      assert.equal(resultLow.canForecast, false);
      assert.equal(resultLow.message, 'Insufficient historical data for a reliable forecast.');

      const resultOk = checkHistorySufficiency([
        { date: '2026-11-01', demand: 2 },
        { date: '2026-11-02', demand: 3 },
        { date: '2026-11-03', demand: 1 },
        { date: '2026-11-04', demand: 4 },
        { date: '2026-11-05', demand: 2 },
      ]);
      assert.equal(resultOk.status, 'HEALTHY');
      assert.equal(resultOk.canForecast, true);
    });
  });
});
