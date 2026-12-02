import json
import os
from datetime import date, datetime, timedelta
from decimal import Decimal
import pytest
from sqlalchemy.orm import Session
from fastapi.testclient import TestClient

from backend.app.models.enums import OrderStatus
from backend.app.models.order import Order, OrderItem
from backend.app.models.product import Product
from backend.app.models.customer import CustomerProfile
from backend.app.services.analytics_service import get_advanced_revenue_analysis
from backend.app.services.benchmarking_service import get_marketplace_benchmarks, get_vendor_benchmark
from backend.app.services.inventory_service import (
    get_inventory_summary,
    get_low_stock_alerts,
    get_replenishment_recommendations,
    get_inventory_turnover,
    get_product_demand_forecast,
)
from backend.app.services.customer_analytics_service import (
    get_customer_analytics_summary,
    get_customer_rfm_list,
    segment_customers,
)
from backend.app.services.recommendation_service import (
    evaluate_recommendation_quality,
    get_popular_products,
)

CONSISTENCY_RESULTS_PATH = os.path.join(
    os.path.dirname(__file__), "consistency_results.json"
)


def _is_close(val1, val2, tolerance=0.01) -> bool:
    """Calculates relative or absolute error tolerance."""
    if val1 is None and val2 is None:
        return True
    if val1 is None or val2 is None:
        return False
    try:
        v1 = float(val1)
        v2 = float(val2)
    except (ValueError, TypeError):
        return str(val1) == str(val2)

    if v1 == v2:
        return True
    denom = max(abs(v2), 1e-6)
    return abs(v1 - v2) / denom <= tolerance


def test_bi_data_consistency_across_all_domains(
    client: TestClient, db_session: Session, performance_marketplace_dataset
):
    """
    Validates >= 99% data consistency between authoritative database calculations /
    backend services and the API responses consumed by the BI frontend.
    """
    d = performance_marketplace_dataset
    admin_h = d["admin_headers"]
    vendor_a_h = d["vendor_a_headers"]
    vendor_a = d["vendor_a"]
    all_products = d["products"]

    results = []

    # =========================================================================
    # Domain 1: Revenue Analytics
    # =========================================================================
    start_date = date.today() - timedelta(days=60)
    end_date = date.today()
    start_dt = datetime.combine(start_date, datetime.min.time())
    end_dt = datetime.combine(end_date, datetime.max.time())

    completed_orders = (
        db_session.query(Order)
        .filter(
            Order.status == OrderStatus.COMPLETED,
            Order.created_at >= start_dt,
            Order.created_at <= end_dt,
        )
        .all()
    )
    refunded_orders = (
        db_session.query(Order)
        .filter(
            Order.status == OrderStatus.REFUNDED,
            Order.created_at >= start_dt,
            Order.created_at <= end_dt,
        )
        .all()
    )
    db_order_count = len(completed_orders)
    db_completed_rev = sum(float(o.total_amount) for o in completed_orders)
    db_refunded_rev = sum(float(o.total_amount) for o in refunded_orders)
    db_gross_revenue = db_completed_rev + db_refunded_rev
    db_net_revenue = db_completed_rev
    db_items = (
        db_session.query(OrderItem)
        .join(Order, OrderItem.order_id == Order.id)
        .filter(
            Order.status == OrderStatus.COMPLETED,
            Order.created_at >= start_dt,
            Order.created_at <= end_dt,
        )
        .all()
    )
    db_units_sold = sum(i.quantity for i in db_items)
    db_aov = db_net_revenue / db_order_count if db_order_count > 0 else 0.0

    res_rev = client.get(
        f"/api/v1/analytics/admin/revenue/advanced?start_date={start_date}&end_date={end_date}",
        headers=admin_h,
    )
    assert res_rev.status_code == 200
    api_rev_summary = res_rev.json()["summary"]

    revenue_metrics = [
        ("Gross Revenue", db_gross_revenue, float(api_rev_summary["gross_revenue"])),
        ("Net Revenue", db_net_revenue, float(api_rev_summary["net_revenue"])),
        ("Order Count", db_order_count, int(api_rev_summary["order_count"])),
        ("Units Sold", db_units_sold, int(api_rev_summary["units_sold"])),
        ("Average Order Value (AOV)", db_aov, float(api_rev_summary["average_order_value"])),
    ]

    rev_matches = sum(1 for _, db_v, api_v in revenue_metrics if _is_close(db_v, api_v))
    results.append({
        "domain": "Revenue",
        "metrics": len(revenue_metrics),
        "matching": rev_matches,
        "mismatched": len(revenue_metrics) - rev_matches,
        "consistency_pct": round(rev_matches / len(revenue_metrics) * 100, 2),
    })

    # =========================================================================
    # Domain 2: Marketplace Benchmarking
    # =========================================================================
    authoritative_benchmarks = get_marketplace_benchmarks(db=db_session)
    res_bench = client.get("/api/v1/analytics/admin/benchmarks", headers=admin_h)
    assert res_bench.status_code == 200
    api_bench = res_bench.json()
    api_mkt_sum = api_bench["marketplace_summary"]

    auth_vendor_a = get_vendor_benchmark(db=db_session, vendor_id=vendor_a.id)
    res_v_bench = client.get("/api/v1/analytics/vendor/benchmarks", headers=vendor_a_h)
    assert res_v_bench.status_code == 200
    api_v_bench = res_v_bench.json()
    api_v_data = api_v_bench["vendor"]

    bench_metrics = [
        ("Marketplace Total Revenue", float(authoritative_benchmarks.marketplace_summary.total_revenue), float(api_mkt_sum["total_revenue"])),
        ("Marketplace Total Orders", authoritative_benchmarks.marketplace_summary.total_order_count, api_mkt_sum["total_order_count"]),
        ("Marketplace Average Order Value", float(authoritative_benchmarks.marketplace_summary.average_order_value), float(api_mkt_sum["average_order_value"])),
        ("Active Vendors Count", authoritative_benchmarks.marketplace_summary.active_vendors_count, api_mkt_sum["active_vendors_count"]),
        ("Vendor A Revenue", float(auth_vendor_a.vendor.vendor_revenue), float(api_v_data["vendor_revenue"])),
        ("Vendor A Order Count", auth_vendor_a.vendor.vendor_order_count, api_v_data["vendor_order_count"]),
        ("Vendor A Revenue Share", float(auth_vendor_a.vendor.vendor_revenue_share), float(api_v_data["vendor_revenue_share"])),
        ("Vendor A Rank", auth_vendor_a.vendor.vendor_rank, api_v_data["vendor_rank"]),
        ("Vendor A Percentile", float(auth_vendor_a.vendor.vendor_percentile), float(api_v_data["vendor_percentile"])),
    ]

    bench_matches = sum(1 for _, db_v, api_v in bench_metrics if _is_close(db_v, api_v))
    results.append({
        "domain": "Benchmarking",
        "metrics": len(bench_metrics),
        "matching": bench_matches,
        "mismatched": len(bench_metrics) - bench_matches,
        "consistency_pct": round(bench_matches / len(bench_metrics) * 100, 2),
    })

    # =========================================================================
    # Domain 3: Inventory Analytics
    # =========================================================================
    auth_inv_summary = get_inventory_summary(db=db_session)
    res_inv = client.get("/api/v1/inventory/summary", headers=admin_h)
    assert res_inv.status_code == 200
    api_inv = res_inv.json()

    auth_low_stock = get_low_stock_alerts(db=db_session)
    res_low = client.get("/api/v1/inventory/low-stock", headers=admin_h)
    assert res_low.status_code == 200
    api_low = res_low.json()

    auth_replenish = get_replenishment_recommendations(db=db_session)
    res_replenish = client.get("/api/v1/inventory/replenishment", headers=admin_h)
    assert res_replenish.status_code == 200
    api_replenish = res_replenish.json()

    auth_turnover = get_inventory_turnover(db=db_session)
    res_turnover = client.get("/api/v1/inventory/turnover", headers=admin_h)
    assert res_turnover.status_code == 200
    api_turnover = res_turnover.json()

    inventory_metrics = [
        ("Total Products Tracked", auth_inv_summary.total_products, api_inv["total_products"]),
        ("Total Units in Stock", auth_inv_summary.total_units_in_stock, api_inv["total_units_in_stock"]),
        ("Total Inventory Cost Value", float(auth_inv_summary.total_inventory_cost_value or 0), float(api_inv["total_inventory_cost_value"] or 0)),
        ("Low Stock Alerts Count", auth_low_stock.total_alerts, api_low["total_alerts"]),
        ("Replenishment Items Count", auth_replenish.total_items, api_replenish["total_items"]),
        ("Inventory Turnover Ratio", float(auth_turnover.turnover_ratio or 0), float(api_turnover["turnover_ratio"] or 0)),
    ]

    inv_matches = sum(1 for _, db_v, api_v in inventory_metrics if _is_close(db_v, api_v))
    results.append({
        "domain": "Inventory",
        "metrics": len(inventory_metrics),
        "matching": inv_matches,
        "mismatched": len(inventory_metrics) - inv_matches,
        "consistency_pct": round(inv_matches / len(inventory_metrics) * 100, 2),
    })

    # =========================================================================
    # Domain 4: Customer Analytics & Segmentation
    # =========================================================================
    auth_cust_summary = get_customer_analytics_summary(db=db_session)
    res_cust_sum = client.get("/api/v1/customer-analytics/summary", headers=admin_h)
    assert res_cust_sum.status_code == 200
    api_cust_sum = res_cust_sum.json()

    auth_rfm = get_customer_rfm_list(db=db_session)
    res_rfm = client.get("/api/v1/customer-analytics/rfm", headers=admin_h)
    assert res_rfm.status_code == 200
    api_rfm = res_rfm.json()

    auth_segments = segment_customers(db=db_session)
    res_segments = client.get("/api/v1/customer-analytics/segments", headers=admin_h)
    assert res_segments.status_code == 200
    api_segments = res_segments.json()

    customer_metrics = [
        ("Total Customers", auth_cust_summary.total_customers, api_cust_sum["total_customers"]),
        ("Active Purchasing Customers", auth_cust_summary.active_purchasing_customers, api_cust_sum["active_purchasing_customers"]),
        ("Total Recognized Spend", float(auth_cust_summary.total_recognized_spend), float(api_cust_sum["total_recognized_spend"])),
        ("RFM Customer Records Total", auth_rfm.total, api_rfm["total"]),
        ("Customer Segments Count", len(auth_segments.segments), len(api_segments["segments"])),
    ]

    cust_matches = sum(1 for _, db_v, api_v in customer_metrics if _is_close(db_v, api_v))
    results.append({
        "domain": "Customer Analytics",
        "metrics": len(customer_metrics),
        "matching": cust_matches,
        "mismatched": len(customer_metrics) - cust_matches,
        "consistency_pct": round(cust_matches / len(customer_metrics) * 100, 2),
    })

    # =========================================================================
    # Domain 5: Recommendation Engine
    # =========================================================================
    auth_eval = evaluate_recommendation_quality(db=db_session)
    res_eval = client.get("/api/v1/recommendations/evaluation", headers=admin_h)
    assert res_eval.status_code == 200
    api_eval = res_eval.json()

    auth_popular = get_popular_products(db=db_session, limit=10)
    res_popular = client.get("/api/v1/recommendations/popular?limit=10")
    assert res_popular.status_code == 200
    api_popular = res_popular.json()

    recommendation_metrics = [
        ("K Evaluation Parameter", auth_eval.k, api_eval["k"]),
        ("Train Orders Count", auth_eval.train_orders_count, api_eval["train_orders_count"]),
        ("Test Orders Count", auth_eval.test_orders_count, api_eval["test_orders_count"]),
        ("Popular Items Total Returned", auth_popular.total_returned, api_popular["total_returned"]),
        ("Hybrid Exact Hit Rate", float(auth_eval.hybrid_exact_hit_rate), float(api_eval["hybrid_exact_hit_rate"])),
    ]

    rec_matches = sum(1 for _, db_v, api_v in recommendation_metrics if _is_close(db_v, api_v))
    results.append({
        "domain": "Recommendations",
        "metrics": len(recommendation_metrics),
        "matching": rec_matches,
        "mismatched": len(recommendation_metrics) - rec_matches,
        "consistency_pct": round(rec_matches / len(recommendation_metrics) * 100, 2),
    })

    # =========================================================================
    # Domain 6: Demand Forecasting
    # =========================================================================
    sample_prod = all_products[0]
    auth_forecast = get_product_demand_forecast(
        db=db_session,
        product_id=sample_prod.id,
        forecast_horizon_days=14,
        historical_window_days=90,
    )
    res_forecast = client.get(
        f"/api/v1/inventory/forecast?product_id={sample_prod.id}&horizon_days=14",
        headers=admin_h,
    )
    assert res_forecast.status_code == 200
    api_forecast = res_forecast.json()

    forecast_metrics = [
        ("Forecast Horizon Days", auth_forecast.forecast_horizon_days, api_forecast["forecast_horizon_days"]),
        ("Historical Window Days", auth_forecast.historical_window_days, api_forecast["historical_window_days"]),
        ("Daily Forecasts Count", len(auth_forecast.daily_forecasts), len(api_forecast["daily_forecasts"])),
        ("Total Predicted Demand", float(auth_forecast.total_predicted_demand), float(api_forecast["total_predicted_demand"])),
        ("Average Daily Demand", float(auth_forecast.average_daily_demand), float(api_forecast["average_daily_demand"])),
    ]

    fc_matches = sum(1 for _, db_v, api_v in forecast_metrics if _is_close(db_v, api_v))
    results.append({
        "domain": "Forecasting",
        "metrics": len(forecast_metrics),
        "matching": fc_matches,
        "mismatched": len(forecast_metrics) - fc_matches,
        "consistency_pct": round(fc_matches / len(forecast_metrics) * 100, 2),
    })

    # =========================================================================
    # Summary & Acceptance
    # =========================================================================
    total_metrics = sum(r["metrics"] for r in results)
    total_matching = sum(r["matching"] for r in results)
    total_mismatched = sum(r["mismatched"] for r in results)
    overall_consistency = round(total_matching / total_metrics * 100, 2)

    print("\n" + "=" * 80)
    print(f"{'Domain':<24} | {'Metrics':>8} | {'Matching':>9} | {'Mismatched':>10} | {'Consistency':>12}")
    print("-" * 80)
    for r in results:
        print(f"{r['domain']:<24} | {r['metrics']:>8} | {r['matching']:>9} | {r['mismatched']:>10} | {r['consistency_pct']:>11.2f}%")
    print("-" * 80)
    print(f"{'TOTAL / OVERALL':<24} | {total_metrics:>8} | {total_matching:>9} | {total_mismatched:>10} | {overall_consistency:>11.2f}%")
    print("=" * 80)

    summary_payload = {
        "domains": results,
        "total_metrics": total_metrics,
        "total_matching": total_matching,
        "total_mismatched": total_mismatched,
        "overall_consistency_pct": overall_consistency,
        "status": "PASS" if overall_consistency >= 99.0 else "FAIL",
    }

    with open(CONSISTENCY_RESULTS_PATH, "w", encoding="utf-8") as f:
        json.dump(summary_payload, f, indent=2)

    # Acceptance assertion: >= 99% consistency
    assert overall_consistency >= 99.0, f"BI Consistency {overall_consistency}% is below the 99% target SLA!"
