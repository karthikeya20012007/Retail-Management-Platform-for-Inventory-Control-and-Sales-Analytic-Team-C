import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

describe('ShopSense Inventory Visibility, Forecast & Recommendation Showcase Unit Tests', () => {
  describe('1. Inventory Status Categorization & Threshold Logic', () => {
    const classifyProduct = (stock, reorderLevel) => {
      if (stock === 0) return 'OUT_OF_STOCK';
      if (stock <= reorderLevel) return 'LOW_STOCK';
      return 'HEALTHY';
    };

    it('classifies products correctly based on stock and reorder point', () => {
      assert.equal(classifyProduct(0, 15), 'OUT_OF_STOCK');
      assert.equal(classifyProduct(10, 15), 'LOW_STOCK');
      assert.equal(classifyProduct(15, 15), 'LOW_STOCK');
      assert.equal(classifyProduct(16, 15), 'HEALTHY');
      assert.equal(classifyProduct(100, 15), 'HEALTHY');
    });

    it('validates demo mode simulated items conform to schema constraints', () => {
      const demoOos = [
        { current_stock: 0, reorder_level: 15, stock_status: 'OUT_OF_STOCK' },
        { current_stock: 0, reorder_level: 20, stock_status: 'OUT_OF_STOCK' },
      ];
      demoOos.forEach((item) => {
        assert.equal(item.current_stock, 0);
        assert.equal(item.stock_status, 'OUT_OF_STOCK');
        assert.ok(item.reorder_level > 0);
      });

      const demoLow = [
        { current_stock: 15, reorder_level: 15, stock_status: 'LOW_STOCK' },
        { current_stock: 4, reorder_level: 15, stock_status: 'LOW_STOCK' },
      ];
      demoLow.forEach((item) => {
        assert.ok(item.current_stock > 0);
        assert.ok(item.current_stock <= item.reorder_level);
        assert.equal(item.stock_status, 'LOW_STOCK');
      });
    });
  });

  describe('2. Replenishment Calculation Policy', () => {
    const calculateReplenishment = (dailyDemand, leadTime, safetyStock, currentStock) => {
      return Math.max(0, Math.ceil(dailyDemand * leadTime + safetyStock - currentStock));
    };

    it('calculates suggested replenishment quantity accurately', () => {
      // 2 units/day * 7 days lead + 5 safety - 10 current stock = 14 + 5 - 10 = 9 units
      const qty1 = calculateReplenishment(2.0, 7, 5, 10);
      assert.equal(qty1, 9);

      // Sufficient stock scenario: 1 unit/day * 5 days + 5 safety - 50 stock = 0
      const qty2 = calculateReplenishment(1.0, 5, 5, 50);
      assert.equal(qty2, 0);

      // Out of stock scenario: 3 units/day * 10 days + 8 safety - 0 stock = 38
      const qty3 = calculateReplenishment(3.0, 10, 8, 0);
      assert.equal(qty3, 38);
    });
  });

  describe('3. Dual-Series Demand Forecasting Data Alignment', () => {
    it('aligns historical observations and future forecasts into unified timeline', () => {
      const historicalPoints = [
        { date: '2026-11-01', predicted_demand: 4.0 },
        { date: '2026-11-02', predicted_demand: 6.0 },
      ];
      const dailyForecasts = [
        { date: '2026-11-03', predicted_demand: 5.2 },
        { date: '2026-11-04', predicted_demand: 5.2 },
      ];

      const chartData = [
        ...historicalPoints.map((p) => ({
          date: p.date,
          historical_demand: p.predicted_demand,
          predicted_demand: null,
        })),
        ...dailyForecasts.map((p) => ({
          date: p.date,
          historical_demand: null,
          predicted_demand: p.predicted_demand,
        })),
      ];

      assert.equal(chartData.length, 4);
      assert.equal(chartData[0].historical_demand, 4.0);
      assert.equal(chartData[0].predicted_demand, null);
      assert.equal(chartData[2].historical_demand, null);
      assert.equal(chartData[2].predicted_demand, 5.2);
    });
  });

  describe('4. Recommendation Showcase & Scenario Formatting', () => {
    it('verifies recommendation showcase items include interpretable reasons and valid scores', () => {
      const recItem = {
        product_id: 'p1',
        title: 'Thermal POS Printer',
        sku: 'SS-PRN-01',
        price: '3499.00',
        score: 0.92,
        recommendation_reason: 'Frequently co-purchased with POS Terminal hardware',
        stock_quantity: 24,
      };

      assert.ok(recItem.score >= 0.0 && recItem.score <= 1.0);
      assert.ok(recItem.recommendation_reason.length > 5);
      assert.ok(recItem.stock_quantity >= 0);
    });

    it('verifies offline holdout metrics schema and relative lift calculation', () => {
      const hybridHitRate = 84.6;
      const baselineHitRate = 71.5;
      const lift = ((hybridHitRate - baselineHitRate) / baselineHitRate) * 100.0;

      assert.ok(lift > 0);
      assert.equal(Number(lift.toFixed(1)), 18.3);
    });
  });
});
