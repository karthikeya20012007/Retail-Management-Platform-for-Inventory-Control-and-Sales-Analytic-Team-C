import json
import os
import sys
import time
import numpy as np
from decimal import Decimal
from fastapi.testclient import TestClient

# Add project root to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../../..")))

from backend.app.main import app
from backend.app.core.database import get_db, Base
from backend.app.core.config import settings
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

test_engine = create_engine(settings.TEST_DATABASE_URL, pool_pre_ping=True)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

Base.metadata.drop_all(bind=test_engine)
Base.metadata.create_all(bind=test_engine)

seed_session = TestingSessionLocal()

from backend.tests.performance.conftest import performance_marketplace_dataset

# Load fixture data
dataset = performance_marketplace_dataset.__wrapped__(seed_session)
seed_session.close()

def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()

app.dependency_overrides[get_db] = override_get_db
client = TestClient(app)

admin_h = dataset["admin_headers"]
vendor_h = dataset["vendor_a_headers"]

endpoints = [
    ("Advanced Revenue (Admin)", "/api/v1/analytics/admin/revenue/advanced", admin_h),
    ("Advanced Revenue (Vendor)", "/api/v1/analytics/vendor/revenue/advanced", vendor_h),
    ("Marketplace Benchmarks (Admin)", "/api/v1/analytics/admin/benchmarks", admin_h),
    ("Marketplace Benchmarks (Vendor)", "/api/v1/analytics/vendor/benchmarks", vendor_h),
    ("Inventory Summary", "/api/v1/inventory/summary", admin_h),
    ("Inventory Low Stock Alerts", "/api/v1/inventory/low-stock", admin_h),
    ("Inventory Replenishment", "/api/v1/inventory/replenishment", admin_h),
    ("Inventory Turnover", "/api/v1/inventory/turnover", admin_h),
    ("Customer Analytics Summary", "/api/v1/customer-analytics/summary", admin_h),
    ("Customer Segmentation Profiles", "/api/v1/customer-analytics/segments", admin_h),
    ("Customer RFM Distribution", "/api/v1/customer-analytics/rfm", admin_h),
    ("Recommendation Evaluation", "/api/v1/recommendations/evaluation", admin_h),
    ("Popular Recommendations", "/api/v1/recommendations/popular", {}),
    ("Workflow Scheduler Status", "/api/v1/workflows/status", admin_h),
    ("Workflow Execution History", "/api/v1/workflows/history", admin_h),
    ("MLflow Registry Diagnostics", "/api/v1/admin/mlflow/status", admin_h),
]

WARMUP_COUNT = 50
MEASURED_COUNT = 50

results = []

print("\n" + "=" * 105, flush=True)
print(f"{'Endpoint':<34} | {'N':>4} | {'Min':>6} | {'Mean':>6} | {'p50':>6} | {'p90':>6} | {'p95':>6} | {'p99':>6} | {'Max':>6} | {'Err':>4} | {'Status':>6}", flush=True)
print("-" * 105, flush=True)

for name, path, headers in endpoints:
    # Warm-up phase (50 requests)
    for _ in range(WARMUP_COUNT):
        _ = client.get(path, headers=headers)

    # Measurement phase (50 requests)
    latencies = []
    errors = 0
    for _ in range(MEASURED_COUNT):
        t0 = time.perf_counter()
        res = client.get(path, headers=headers)
        t1 = time.perf_counter()
        latencies.append((t1 - t0) * 1000.0)
        if res.status_code != 200:
            errors += 1

    arr = np.array(latencies)
    min_v = float(np.min(arr))
    mean_v = float(np.mean(arr))
    p50_v = float(np.percentile(arr, 50))
    p90_v = float(np.percentile(arr, 90))
    p95_v = float(np.percentile(arr, 95))
    p99_v = float(np.percentile(arr, 99))
    max_v = float(np.max(arr))
    status_str = "PASS" if p95_v <= 300.0 and errors == 0 else "FAIL"

    row = {
        "name": name,
        "path": path,
        "n": MEASURED_COUNT,
        "errors": errors,
        "min_ms": round(min_v, 2),
        "mean_ms": round(mean_v, 2),
        "p50_ms": round(p50_v, 2),
        "p90_ms": round(p90_v, 2),
        "p95_ms": round(p95_v, 2),
        "p99_ms": round(p99_v, 2),
        "max_ms": round(max_v, 2),
        "status": status_str,
    }
    results.append(row)

    print(f"{name:<34} | {MEASURED_COUNT:>4} | {min_v:>6.2f} | {mean_v:>6.2f} | {p50_v:>6.2f} | {p90_v:>6.2f} | {p95_v:>6.2f} | {p99_v:>6.2f} | {max_v:>6.2f} | {errors:>4} | {status_str:>6}", flush=True)

print("=" * 105, flush=True)

results_path = os.path.join(os.path.dirname(__file__), "benchmark_results.json")
with open(results_path, "w", encoding="utf-8") as f:
    json.dump(results, f, indent=2)

print(f"\nWrote benchmark results to {results_path}", flush=True)

test_engine.dispose()
