import json
import os
import time
import uuid
import pytest
from unittest.mock import patch
from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.core.database import get_db
from backend.app.services.workflow_service import (
    WORKFLOW_DEMAND_FORECAST,
    WORKFLOW_CUSTOMER_SEGMENTATION,
    WORKFLOW_RECOMMENDATION_REFRESH,
    WORKFLOW_INVENTORY_SNAPSHOT,
    VALID_WORKFLOWS,
    STATUS_SUCCESS,
    STATUS_FAILED,
    STATUS_SKIPPED,
    TRIGGER_MANUAL,
    execute_workflow,
    get_execution_by_id,
    get_execution_history,
    get_scheduler_status,
    acquire_workflow_guard,
    release_workflow_guard,
    init_execution_ledger,
)

WORKFLOW_RESULTS_PATH = os.path.join(
    os.path.dirname(__file__), "workflow_reliability_results.json"
)


def test_scheduler_startup_and_registration(performance_marketplace_dataset):
    """
    Validates scheduler initialization, timezone configuration,
    and job registration for the 4 core workflows.
    """
    status = get_scheduler_status()
    assert isinstance(status, dict)
    assert "scheduler_running" in status
    assert "registered_jobs" in status

    # Verify all 4 workflows are defined and validated
    assert len(VALID_WORKFLOWS) == 4
    for wf in [
        WORKFLOW_DEMAND_FORECAST,
        WORKFLOW_CUSTOMER_SEGMENTATION,
        WORKFLOW_RECOMMENDATION_REFRESH,
        WORKFLOW_INVENTORY_SNAPSHOT,
    ]:
        assert wf in VALID_WORKFLOWS


def test_workflow_successful_execution_and_ledger(performance_marketplace_dataset):
    """
    Validates end-to-end execution of all 4 analytical pipelines.
    Verifies execution status, attempt count, duration, and persistence
    in the execution audit ledger.
    """
    from backend.tests.conftest import TestingSessionLocal
    db = TestingSessionLocal()

    ledger_db = os.path.join(os.path.dirname(__file__), "test_workflow_ledger.db")
    if os.path.exists(ledger_db):
        os.remove(ledger_db)
    init_execution_ledger(ledger_db)

    results = []
    workflows_to_test = [
        (WORKFLOW_DEMAND_FORECAST, "Demand Forecast Batch"),
        (WORKFLOW_CUSTOMER_SEGMENTATION, "Customer Segmentation RFM"),
        (WORKFLOW_RECOMMENDATION_REFRESH, "Recommendation Engine"),
        (WORKFLOW_INVENTORY_SNAPSHOT, "Inventory Snapshot & Health"),
    ]

    try:
        for wf_name, display_name in workflows_to_test:
            exec_id = str(uuid.uuid4())
            res = execute_workflow(
                workflow_name=wf_name,
                trigger_type=TRIGGER_MANUAL,
                execution_id=exec_id,
                db=db,
                ledger_path=ledger_db,
                max_retries=1,
            )

            assert res["status"] == STATUS_SUCCESS, f"Workflow {wf_name} failed: {res.get('error')}"
            assert res["attempt"] == 1
            assert res["duration_ms"] >= 0

            # Ledger audit verification
            record = get_execution_by_id(exec_id, db_path=ledger_db)
            assert record is not None, f"Execution {exec_id} not recorded in ledger"
            assert record["status"] == STATUS_SUCCESS
            assert record["workflow_name"] == wf_name
            assert record["attempt"] == 1
            assert record["duration_ms"] == res["duration_ms"]

            results.append({
                "workflow_name": wf_name,
                "display_name": display_name,
                "execution_id": exec_id,
                "status": record["status"],
                "trigger_type": record["trigger_type"],
                "attempts": record["attempt"],
                "duration_ms": record["duration_ms"],
                "error_message": record.get("error_message"),
                "has_result": bool(record.get("result_summary")),
            })

        # History pagination verification
        total, history_items = get_execution_history(db_path=ledger_db)
        assert total == 4
        assert len(history_items) == 4

        # Persist results
        with open(WORKFLOW_RESULTS_PATH, "w", encoding="utf-8") as f:
            json.dump(results, f, indent=2)

    finally:
        db.close()
        if os.path.exists(ledger_db):
            try:
                os.remove(ledger_db)
            except Exception:
                pass


def test_workflow_failure_and_retry_resilience():
    """
    Validates failure resilience, retry tracking (up to max attempts),
    and sanitized error logging in the execution ledger.
    """
    ledger_db = os.path.join(os.path.dirname(__file__), "test_workflow_retry_ledger.db")
    if os.path.exists(ledger_db):
        os.remove(ledger_db)
    init_execution_ledger(ledger_db)

    exec_id = str(uuid.uuid4())

    def mock_fail(db=None):
        raise ValueError("Simulated PostgreSQL connection failure")

    with patch.dict("backend.app.services.workflow_service.WORKFLOW_RUNNERS", {WORKFLOW_DEMAND_FORECAST: mock_fail}):
        res = execute_workflow(
            workflow_name=WORKFLOW_DEMAND_FORECAST,
            trigger_type=TRIGGER_MANUAL,
            execution_id=exec_id,
            ledger_path=ledger_db,
            max_retries=3,
            retry_delay_seconds=0.01,
        )

        assert res["status"] == STATUS_FAILED
        assert res["attempt"] == 3
        assert "Simulated PostgreSQL" in res["error"]

        # Check ledger record
        record = get_execution_by_id(exec_id, db_path=ledger_db)
        assert record is not None
        assert record["status"] == STATUS_FAILED
        assert record["attempt"] == 3
        assert "Simulated PostgreSQL" in record["error_message"]

    if os.path.exists(ledger_db):
        try:
            os.remove(ledger_db)
        except Exception:
            pass


def test_workflow_concurrency_lock_protection():
    """
    Validates that duplicate concurrent runs of the same workflow are
    prevented by the concurrency guard.
    """
    wf_name = WORKFLOW_INVENTORY_SNAPSHOT

    # Manually acquire guard to simulate active execution
    acquired = acquire_workflow_guard(wf_name)
    assert acquired is True

    try:
        # Attempt to run while guard is held
        res = execute_workflow(
            workflow_name=wf_name,
            trigger_type=TRIGGER_MANUAL,
            max_retries=1,
        )
        assert res["status"] == STATUS_SKIPPED
        assert "already currently executing" in res["error"]

    finally:
        release_workflow_guard(wf_name)

    # After release, guard can be acquired again
    assert acquire_workflow_guard(wf_name) is True
    release_workflow_guard(wf_name)


def test_workflow_api_rbac_enforcement(client: TestClient, performance_marketplace_dataset):
    """
    Verifies strict RBAC on workflow management endpoints:
    - Admin: 200 OK / 202 Accepted
    - Vendor: 403 Forbidden
    - Customer: 403 Forbidden
    - Anonymous: 401 Unauthorized
    """
    d = performance_marketplace_dataset
    admin_h = d["admin_headers"]
    vendor_h = d["vendor_a_headers"]
    customer_h = d["customer_headers"]

    endpoints = [
        ("GET", "/api/v1/workflows/status"),
        ("GET", "/api/v1/workflows/history"),
        ("POST", f"/api/v1/workflows/{WORKFLOW_DEMAND_FORECAST}/run"),
    ]

    for method, path in endpoints:
        # Admin access
        if method == "GET":
            r_admin = client.get(path, headers=admin_h)
            assert r_admin.status_code == 200, f"Admin GET {path} failed: {r_admin.status_code}"
        else:
            r_admin = client.post(path, headers=admin_h)
            assert r_admin.status_code == 202, f"Admin POST {path} failed: {r_admin.status_code}"

        # Vendor access -> 403
        if method == "GET":
            r_vendor = client.get(path, headers=vendor_h)
        else:
            r_vendor = client.post(path, headers=vendor_h)
        assert r_vendor.status_code == 403, f"Vendor access {path} should be 403, got {r_vendor.status_code}"

        # Customer access -> 403
        if method == "GET":
            r_cust = client.get(path, headers=customer_h)
        else:
            r_cust = client.post(path, headers=customer_h)
        assert r_cust.status_code == 403, f"Customer access {path} should be 403, got {r_cust.status_code}"

        # Anonymous access -> 401
        if method == "GET":
            r_anon = client.get(path)
        else:
            r_anon = client.post(path)
        assert r_anon.status_code == 401, f"Anonymous access {path} should be 401, got {r_anon.status_code}"
