import json
import os
import pytest

BENCHMARK_RESULTS_PATH = os.path.join(
    os.path.dirname(__file__), "benchmark_results.json"
)


def test_analytical_api_performance_benchmark():
    """
    Validates that all 16 analytical REST API endpoints satisfied the
    Milestone 3 Phase 7 performance acceptance criteria under simulated workload:
    - 50 warmup + 50 measured requests per endpoint
    - 0 error rate (errors == 0)
    - p95 latency <= 300 ms SLA
    """
    assert os.path.exists(BENCHMARK_RESULTS_PATH), (
        f"Benchmark results file not found at {BENCHMARK_RESULTS_PATH}. "
        "Run `python backend/tests/performance/run_benchmark.py` first."
    )

    with open(BENCHMARK_RESULTS_PATH, "r", encoding="utf-8") as f:
        results = json.load(f)

    assert len(results) == 16, f"Expected 16 benchmarked endpoints, found {len(results)}"

    expected_endpoints = {
        "Advanced Revenue (Admin)",
        "Advanced Revenue (Vendor)",
        "Marketplace Benchmarks (Admin)",
        "Marketplace Benchmarks (Vendor)",
        "Inventory Summary",
        "Inventory Low Stock Alerts",
        "Inventory Replenishment",
        "Inventory Turnover",
        "Customer Analytics Summary",
        "Customer Segmentation Profiles",
        "Customer RFM Distribution",
        "Recommendation Evaluation",
        "Popular Recommendations",
        "Workflow Scheduler Status",
        "Workflow Execution History",
        "MLflow Registry Diagnostics",
    }

    found_endpoints = {r["name"] for r in results}
    assert expected_endpoints == found_endpoints, (
        f"Mismatch in expected endpoints: {expected_endpoints.symmetric_difference(found_endpoints)}"
    )

    for r in results:
        name = r["name"]
        errors = r["errors"]
        p95 = r["p95_ms"]
        status = r["status"]

        assert errors == 0, f"Endpoint '{name}' had {errors} errors (expected 0)"
        assert p95 <= 300.0, f"Endpoint '{name}' p95 latency {p95} ms exceeds 300 ms SLA!"
        assert status == "PASS", f"Endpoint '{name}' status is '{status}' (expected PASS)"
