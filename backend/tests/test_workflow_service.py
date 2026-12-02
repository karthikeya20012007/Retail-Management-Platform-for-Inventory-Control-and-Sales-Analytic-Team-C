import time
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from unittest.mock import MagicMock, patch

import pytest
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.models.customer import CustomerProfile
from backend.app.models.enums import AccountStatus, OrderStatus, UserRole, VendorStatus
from backend.app.models.order import Order, OrderItem
from backend.app.models.product import Product
from backend.app.models.user import User
from backend.app.models.vendor import VendorProfile
from backend.app.services.workflow_service import (
    STATUS_FAILED,
    STATUS_RUNNING,
    STATUS_SKIPPED,
    STATUS_SUCCESS,
    TRIGGER_MANUAL,
    TRIGGER_SCHEDULED,
    VALID_WORKFLOWS,
    WORKFLOW_CUSTOMER_SEGMENTATION,
    WORKFLOW_DEMAND_FORECAST,
    WORKFLOW_INVENTORY_SNAPSHOT,
    WORKFLOW_RECOMMENDATION_REFRESH,
    acquire_workflow_guard,
    execute_workflow,
    get_execution_by_id,
    get_execution_history,
    get_scheduler,
    get_scheduler_status,
    init_execution_ledger,
    is_workflow_running,
    record_execution_finish,
    record_execution_start,
    release_workflow_guard,
    run_customer_segmentation_workflow,
    run_demand_forecast_workflow,
    run_inventory_snapshot_workflow,
    run_recommendation_refresh_workflow,
    sanitize_error_message,
    shutdown_scheduler,
    start_scheduler,
)


@pytest.fixture
def temp_ledger(tmp_path):
    """Provides an isolated SQLite ledger path for each test."""
    db_file = str(tmp_path / "test_ledger.db")
    init_execution_ledger(db_file)
    return db_file


@pytest.fixture
def workflow_test_data(db_session: Session):
    """Seeds minimal data in shopsense_test for workflow execution testing."""
    # Vendor
    v_user = User(
        email=f"workflow_v_{uuid.uuid4().hex[:6]}@test.com",
        full_name="Workflow Vendor",
        hashed_password="hash",
        role=UserRole.VENDOR,
        account_status=AccountStatus.ACTIVE,
    )
    db_session.add(v_user)
    db_session.flush()

    vendor = VendorProfile(
        user_id=v_user.id,
        store_name="Workflow Store",
        business_email=v_user.email,
        business_phone="+1 555-0999",
        business_address="123 Workflow Blvd",
        status=VendorStatus.APPROVED,
    )
    db_session.add(vendor)
    db_session.flush()

    # Customer
    c_user = User(
        email=f"workflow_c_{uuid.uuid4().hex[:6]}@test.com",
        full_name="Workflow Customer",
        hashed_password="hash",
        role=UserRole.CUSTOMER,
        account_status=AccountStatus.ACTIVE,
    )
    db_session.add(c_user)
    db_session.flush()

    customer = CustomerProfile(user_id=c_user.id)
    db_session.add(customer)
    db_session.flush()

    # Product
    product = Product(
        vendor_id=vendor.id,
        title="Automated Scanner Pro",
        price=Decimal("199.99"),
        cost_price=Decimal("120.00"),
        category="Hardware",
        stock_quantity=50,
        reorder_level=10,
        is_published=True,
    )
    db_session.add(product)
    db_session.flush()

    # Orders across distinct days
    base_date = datetime.now(timezone.utc)
    for i in range(15):
        o = Order(
            customer_id=customer.id,
            status=OrderStatus.COMPLETED,
            total_amount=Decimal("199.99"),
            created_at=base_date,
        )
        db_session.add(o)
        db_session.flush()
        item = OrderItem(
            order_id=o.id,
            product_id=product.id,
            vendor_id=vendor.id,
            quantity=1,
            unit_price=Decimal("199.99"),
            subtotal=Decimal("199.99"),
            created_at=o.created_at,
        )
        db_session.add(item)

    db_session.commit()
    return {"vendor": vendor, "customer": customer, "product": product}


# ============================================================================
# Test Cases (1-16)
# ============================================================================

def test_1_workflow_registration():
    """1. Verifies that all expected workflows are registered in VALID_WORKFLOWS."""
    expected = {
        "demand_forecast",
        "customer_segmentation",
        "recommendation_refresh",
        "inventory_snapshot",
    }
    assert expected.issubset(VALID_WORKFLOWS)


def test_2_successful_execution(temp_ledger, db_session: Session, workflow_test_data):
    """2. Verifies successful execution and result capture."""
    res = execute_workflow(
        workflow_name=WORKFLOW_INVENTORY_SNAPSHOT,
        trigger_type=TRIGGER_MANUAL,
        db=db_session,
        ledger_path=temp_ledger,
    )
    assert res["status"] == STATUS_SUCCESS
    assert res["attempt"] == 1
    assert res["duration_ms"] >= 0
    assert "result" in res
    assert "total_products" in res["result"]


def test_3_failed_execution(temp_ledger):
    """3. Verifies failed execution records FAILED status in ledger."""
    def crash_runner(db=None):
        raise RuntimeError("Simulated Database Outage")

    with patch.dict(
        "backend.app.services.workflow_service.WORKFLOW_RUNNERS",
        {WORKFLOW_INVENTORY_SNAPSHOT: crash_runner},
    ):
        res = execute_workflow(
            workflow_name=WORKFLOW_INVENTORY_SNAPSHOT,
            trigger_type=TRIGGER_SCHEDULED,
            ledger_path=temp_ledger,
            max_retries=1,
            retry_delay_seconds=0.01,
        )
        assert res["status"] == STATUS_FAILED
        assert res["attempt"] == 1
        assert "Simulated Database Outage" in res["error"]


def test_4_retry_behavior(temp_ledger):
    """4. Verifies retry behavior executes up to max attempts upon transient failure."""
    call_count = 0

    def mock_runner(db=None):
        nonlocal call_count
        call_count += 1
        if call_count < 3:
            raise ValueError(f"Transient error #{call_count}")
        return {"status": "recovered"}

    with patch.dict(
        "backend.app.services.workflow_service.WORKFLOW_RUNNERS",
        {WORKFLOW_INVENTORY_SNAPSHOT: mock_runner},
    ):
        res = execute_workflow(
            workflow_name=WORKFLOW_INVENTORY_SNAPSHOT,
            ledger_path=temp_ledger,
            max_retries=3,
            retry_delay_seconds=0.01,
        )
        assert res["status"] == STATUS_SUCCESS
        assert res["attempt"] == 3
        assert call_count == 3


def test_5_maximum_3_attempts(temp_ledger):
    """5. Verifies workflow stops retrying after exactly 3 attempts."""
    call_count = 0

    def always_fail(db=None):
        nonlocal call_count
        call_count += 1
        raise ConnectionResetError(f"Connection reset #{call_count}")

    with patch.dict(
        "backend.app.services.workflow_service.WORKFLOW_RUNNERS",
        {WORKFLOW_INVENTORY_SNAPSHOT: always_fail},
    ):
        res = execute_workflow(
            workflow_name=WORKFLOW_INVENTORY_SNAPSHOT,
            ledger_path=temp_ledger,
            max_retries=3,
            retry_delay_seconds=0.01,
        )
        assert res["status"] == STATUS_FAILED
        assert res["attempt"] == 3
        assert call_count == 3
        assert "Connection reset #3" in res["error"]


def test_6_execution_duration(temp_ledger):
    """6. Verifies calculation of positive execution duration in milliseconds."""
    def delayed_runner(db=None):
        time.sleep(0.05)
        return {"done": True}

    with patch.dict(
        "backend.app.services.workflow_service.WORKFLOW_RUNNERS",
        {WORKFLOW_INVENTORY_SNAPSHOT: delayed_runner},
    ):
        res = execute_workflow(
            workflow_name=WORKFLOW_INVENTORY_SNAPSHOT,
            ledger_path=temp_ledger,
            max_retries=1,
        )
        assert res["status"] == STATUS_SUCCESS
        assert res["duration_ms"] >= 40


def test_7_execution_ledger(temp_ledger):
    """7. Verifies the SQLite execution ledger properly persists start, finish, and metadata."""
    exec_id = str(uuid.uuid4())
    record_execution_start(
        execution_id=exec_id,
        workflow_name=WORKFLOW_DEMAND_FORECAST,
        trigger_type=TRIGGER_SCHEDULED,
        attempt=1,
        db_path=temp_ledger,
    )

    rec1 = get_execution_by_id(exec_id, db_path=temp_ledger)
    assert rec1 is not None
    assert rec1["status"] == STATUS_RUNNING
    assert rec1["workflow_name"] == WORKFLOW_DEMAND_FORECAST

    record_execution_finish(
        execution_id=exec_id,
        status=STATUS_SUCCESS,
        duration_ms=150,
        attempt=1,
        result_summary={"forecasts": 10},
        db_path=temp_ledger,
    )

    rec2 = get_execution_by_id(exec_id, db_path=temp_ledger)
    assert rec2["status"] == STATUS_SUCCESS
    assert rec2["duration_ms"] == 150
    assert rec2["result_summary"] == {"forecasts": 10}


def test_8_workflow_status():
    """8. Verifies get_scheduler_status returns valid metadata and jobs."""
    status = get_scheduler_status()
    assert "scheduler_enabled" in status
    assert "scheduler_running" in status
    assert "timezone" in status
    assert "registered_jobs" in status
    assert "currently_running_workflows" in status


def test_9_unknown_workflow_rejection(temp_ledger):
    """9. Verifies invalid workflow names are rejected without executing."""
    res = execute_workflow(
        workflow_name="non_existent_ml_job",
        ledger_path=temp_ledger,
    )
    assert res["status"] == STATUS_FAILED
    assert "Unknown workflow" in res["error"]


def test_10_scheduler_disabled_behavior():
    """10. Verifies scheduler does not start when SCHEDULER_ENABLED is False."""
    with patch.object(settings, "SCHEDULER_ENABLED", False):
        started = start_scheduler()
        assert started is False


def test_11_scheduler_startup():
    """11. Verifies start_scheduler starts BackgroundScheduler and registers jobs."""
    try:
        started = start_scheduler()
        assert started is True
        sched = get_scheduler()
        assert sched.running is True
        job_ids = [j.id for j in sched.get_jobs()]
        assert WORKFLOW_DEMAND_FORECAST in job_ids
        assert WORKFLOW_CUSTOMER_SEGMENTATION in job_ids
        assert WORKFLOW_RECOMMENDATION_REFRESH in job_ids
        assert WORKFLOW_INVENTORY_SNAPSHOT in job_ids
    finally:
        shutdown_scheduler(wait=False)


def test_12_scheduler_shutdown():
    """12. Verifies clean scheduler shutdown without hanging threads."""
    start_scheduler()
    shutdown = shutdown_scheduler(wait=False)
    assert shutdown is True
    sched_status = get_scheduler_status()
    assert sched_status["scheduler_running"] is False


def test_13_duplicate_scheduler_prevention():
    """13. Verifies calling start_scheduler multiple times does not launch duplicate threads."""
    try:
        assert start_scheduler() is True
        assert start_scheduler() is True
        sched = get_scheduler()
        assert sched.running is True
    finally:
        shutdown_scheduler(wait=False)


def test_14_manual_execution(temp_ledger, db_session: Session, workflow_test_data):
    """14. Verifies manual trigger creates an execution record marked with TRIGGER_MANUAL."""
    res = execute_workflow(
        workflow_name=WORKFLOW_CUSTOMER_SEGMENTATION,
        trigger_type=TRIGGER_MANUAL,
        db=db_session,
        ledger_path=temp_ledger,
    )
    assert res["status"] == STATUS_SUCCESS
    rec = get_execution_by_id(res["execution_id"], db_path=temp_ledger)
    assert rec["trigger_type"] == TRIGGER_MANUAL


def test_15_mlflow_failure_does_not_break_workflow(temp_ledger, db_session: Session, workflow_test_data):
    """15. Verifies workflow succeeds even if underlying MLflow tracking encounters errors."""
    with patch(
        "backend.app.services.mlflow_service.track_demand_forecasting_run",
        side_effect=RuntimeError("MLflow Tracking Service Offline"),
    ):
        res = execute_workflow(
            workflow_name=WORKFLOW_DEMAND_FORECAST,
            db=db_session,
            ledger_path=temp_ledger,
        )
        assert res["status"] == STATUS_SUCCESS
        assert res["result"]["products_forecasted"] >= 1


def test_16_service_failure_is_recorded_correctly(temp_ledger):
    """16. Verifies sanitized service failure message is recorded in ledger."""
    def leak_credentials_runner(db=None):
        raise RuntimeError("postgresql://admin:supersecret@db:5432/test failed")

    with patch.dict(
        "backend.app.services.workflow_service.WORKFLOW_RUNNERS",
        {WORKFLOW_CUSTOMER_SEGMENTATION: leak_credentials_runner},
    ):
        res = execute_workflow(
            workflow_name=WORKFLOW_CUSTOMER_SEGMENTATION,
            ledger_path=temp_ledger,
            max_retries=1,
        )
        assert res["status"] == STATUS_FAILED
        # Verify credentials were redacted
        assert "supersecret" not in res["error"]
        assert "***@" in res["error"]

        rec = get_execution_by_id(res["execution_id"], db_path=temp_ledger)
        assert "supersecret" not in rec["error_message"]
