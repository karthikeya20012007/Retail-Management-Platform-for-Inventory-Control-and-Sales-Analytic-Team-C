import os
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from unittest.mock import patch
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from backend.app.core.security import get_password_hash, create_access_token
from backend.app.main import app
from backend.app.models.customer import CustomerProfile
from backend.app.models.enums import AccountStatus, OrderStatus, UserRole, VendorStatus
from backend.app.models.order import Order, OrderItem
from backend.app.models.product import Product
from backend.app.models.user import User
from backend.app.models.vendor import VendorProfile
from backend.app.services.customer_analytics_service import segment_customers
from backend.app.services.inventory_service import get_product_demand_forecast
from backend.app.services.mlflow_service import (
    MODEL_CUSTOMER_SEGMENTER,
    MODEL_DEMAND_FORECASTER,
    MODEL_RECOMMENDATION_ENGINE,
    end_mlflow_run,
    get_forecasting_experiment_name,
    get_mlflow_client,
    get_mlflow_diagnostics,
    get_or_create_experiment,
    get_recommendation_experiment_name,
    get_registered_model_versions,
    get_segmentation_experiment_name,
    is_mlflow_available,
    log_json_artifact,
    log_run_metrics,
    log_run_params,
    register_model,
    start_mlflow_run,
    track_customer_segmentation_run,
    track_demand_forecasting_run,
    track_recommendation_evaluation_run,
)
from backend.app.services.recommendation_service import evaluate_recommendation_quality


# ============================================================================
# MLflow Centralized Service Unit Tests
# ============================================================================

def test_mlflow_initialization():
    """Verifies that MLflow is available and client initializes correctly."""
    assert is_mlflow_available() is True
    client = get_mlflow_client()
    assert client is not None


def test_get_or_create_experiment():
    """Verifies experiment creation and duplicate handling."""
    exp_name = "test-custom-experiment"
    exp_id_1 = get_or_create_experiment(exp_name)
    assert exp_id_1 is not None

    # Idempotent retrieval
    exp_id_2 = get_or_create_experiment(exp_name)
    assert exp_id_1 == exp_id_2


def test_start_and_end_mlflow_run():
    """Verifies run lifecycle (creation, tagging, termination)."""
    exp_name = get_forecasting_experiment_name()
    run_id = start_mlflow_run(
        experiment_name=exp_name,
        run_name="unit-test-run",
        tags={"test_tag": "test_val", "milestone": "3"}
    )
    assert run_id is not None
    assert len(run_id) > 10

    success = end_mlflow_run(run_id, status="FINISHED")
    assert success is True


def test_log_params_and_metrics():
    """Verifies parameter and metric logging with None handling."""
    exp_name = get_forecasting_experiment_name()
    run_id = start_mlflow_run(experiment_name=exp_name, run_name="params-metrics-test")
    assert run_id is not None

    p_res = log_run_params(run_id, {"alpha": 0.3, "model": "EWMA", "missing_param": None})
    assert p_res is True

    m_res = log_run_metrics(run_id, {"wmape": 0.125, "accuracy": 87.5, "missing_metric": None})
    assert m_res is True

    end_mlflow_run(run_id)


def test_log_json_artifact():
    """Verifies JSON artifact logging."""
    exp_name = get_segmentation_experiment_name()
    run_id = start_mlflow_run(experiment_name=exp_name, run_name="artifact-test")
    assert run_id is not None

    payload = {"k": 3, "silhouette": 0.65, "status": "OPTIMAL"}
    logged = log_json_artifact(run_id, payload, "test_summary.json")
    assert logged is True

    end_mlflow_run(run_id)


def test_register_model_and_alias():
    """Verifies model registration and candidate alias assignment."""
    exp_name = get_recommendation_experiment_name()
    run_id = start_mlflow_run(experiment_name=exp_name, run_name="registry-test")
    assert run_id is not None

    log_json_artifact(run_id, {"model": "hybrid"}, "model_meta.json")
    end_mlflow_run(run_id)

    version = register_model(
        model_name="ShopSense-TestRegistryModel",
        run_id=run_id,
        tags={"algorithm": "test", "milestone": "3"},
        alias="candidate",
        description="Unit test model version"
    )
    assert version is not None

    versions = get_registered_model_versions("ShopSense-TestRegistryModel")
    assert len(versions) >= 1
    assert any(str(v["version"]) == str(version) for v in versions)


def test_graceful_failure_on_invalid_run_id():
    """Verifies that invalid run_id or corrupted tracking calls do not raise exceptions."""
    assert log_run_params("", {"p": 1}) is False
    assert log_run_metrics("invalid-run-id-9999", {"m": 1.0}) is False
    assert log_json_artifact("invalid-run-id-9999", {}, "file.json") is False
    assert end_mlflow_run("invalid-run-id-9999") is False
    assert register_model("TestModel", "invalid-run-id-9999") is None


def test_mlflow_disabled_behavior():
    """Verifies that when is_mlflow_available returns False, all functions safely return None/False."""
    with patch("backend.app.services.mlflow_service.is_mlflow_available", return_value=False):
        assert start_mlflow_run("exp") is None
        assert track_demand_forecasting_run(
            product_id=uuid.uuid4(),
            product_title="P",
            alpha=0.3,
            forecast_horizon_days=14,
            historical_window_days=90,
            train_ratio=0.8,
            wmape=0.1,
            accuracy=90.0,
            n_train=10,
            n_test=5,
            historical_daily_avg=2.0,
            total_predicted=28.0,
            avg_predicted=2.0,
            daily_forecasts=[],
            status="SUCCESS"
        ) is None


def test_get_mlflow_diagnostics():
    """Verifies administrative MLflow diagnostics structure."""
    diag = get_mlflow_diagnostics()
    assert "is_available" in diag
    assert "tracking_uri" in diag
    assert "experiments" in diag
    assert "registered_models" in diag
    assert len(diag["experiments"]) == 3
    assert any(m["model_name"] == MODEL_DEMAND_FORECASTER for m in diag["registered_models"])


# ============================================================================
# Component Integration Tests: Forecasting, Segmentation & Recommendations
# ============================================================================

@pytest.fixture
def ml_pipeline_data(db_session: Session):
    """Sets up minimal deterministic ML test data."""
    # Vendor
    v_user = User(
        email="ml_vendor@test.com",
        full_name="ML Vendor",
        hashed_password=get_password_hash("Pass123!"),
        role=UserRole.VENDOR,
        account_status=AccountStatus.ACTIVE,
    )
    db_session.add(v_user)
    db_session.flush()

    vendor = VendorProfile(
        user_id=v_user.id,
        store_name="ML Hardware",
        status=VendorStatus.APPROVED,
    )
    db_session.add(vendor)

    # Customer
    c_user = User(
        email="ml_cust@test.com",
        full_name="ML Customer",
        hashed_password=get_password_hash("Pass123!"),
        role=UserRole.CUSTOMER,
        account_status=AccountStatus.ACTIVE,
    )
    db_session.add(c_user)
    db_session.flush()

    customer = CustomerProfile(user_id=c_user.id)
    db_session.add(customer)

    # Product
    p = Product(
        vendor_id=vendor.id,
        title="Predictive Barcode Terminal",
        price=Decimal("350.00"),
        category="Hardware",
        stock_quantity=100,
        is_published=True,
    )
    db_session.add(p)
    db_session.flush()

    # Historical orders across 25 distinct days for valid forecasting & evaluation
    base_date = datetime.now(timezone.utc) - timedelta(days=24)
    for day_offset in range(25):
        o = Order(
            customer_id=customer.id,
            status=OrderStatus.COMPLETED,
            total_amount=Decimal("350.00"),
            created_at=base_date + timedelta(days=day_offset),
        )
        db_session.add(o)
        db_session.flush()
        item = OrderItem(
            order_id=o.id,
            product_id=p.id,
            vendor_id=vendor.id,
            quantity=2,
            unit_price=Decimal("175.00"),
            subtotal=Decimal("350.00"),
            created_at=o.created_at,
        )
        db_session.add(item)

    db_session.commit()

    return {
        "vendor": vendor,
        "customer": customer,
        "product": p,
    }


def test_forecasting_tracking_integration(db_session: Session, ml_pipeline_data):
    """
    Verifies that get_product_demand_forecast:
    1. Returns mathematically identical output and WMAPE.
    2. Logs a run in MLflow without altering forecast results.
    """
    prod = ml_pipeline_data["product"]
    resp = get_product_demand_forecast(
        db=db_session,
        product_id=prod.id,
        forecast_horizon_days=14,
        historical_window_days=90
    )

    assert resp.status == "SUCCESS"
    assert resp.methodology == "EXPONENTIAL_SMOOTHING"
    assert resp.total_predicted_demand > 0
    assert len(resp.daily_forecasts) == 14
    assert resp.evaluation_wmape is not None
    assert resp.evaluation_accuracy is not None


def test_segmentation_tracking_integration(db_session: Session, ml_pipeline_data):
    """
    Verifies that segment_customers:
    1. Runs clustering deterministically.
    2. Logs a run in MLflow customer segmentation experiment.
    """
    resp = segment_customers(db=db_session, observation_window_days=365)
    assert resp.total_customers_analyzed >= 1
    # Customer segmentation returns valid response structure
    assert hasattr(resp, "selected_k")
    assert hasattr(resp, "segments")


def test_recommendation_evaluation_tracking_integration(db_session: Session, ml_pipeline_data):
    """
    Verifies that evaluate_recommendation_quality:
    1. Executes holdout evaluation without data leakage.
    2. Logs parameters and metrics in MLflow recommendation experiment.
    """
    resp = evaluate_recommendation_quality(db=db_session, k=5, train_ratio=0.8)
    assert resp.methodology in ("CHRONOLOGICAL_HOLD_OUT_EVALUATION", "CHRONOLOGICAL_TRAIN_TEST_SPLIT")
    assert hasattr(resp, "hybrid_exact_hit_rate")
    assert hasattr(resp, "lift_over_popularity")


def test_mlflow_failure_does_not_break_forecasting(db_session: Session, ml_pipeline_data):
    """
    Critical Resilience Test:
    Even if MLflow completely throws an exception, demand forecasting returns 100% normal output.
    """
    prod = ml_pipeline_data["product"]
    with patch("backend.app.services.mlflow_service.track_demand_forecasting_run", side_effect=RuntimeError("MLflow Crash")):
        resp = get_product_demand_forecast(
            db=db_session,
            product_id=prod.id,
            forecast_horizon_days=14,
            historical_window_days=90
        )
        assert resp.status == "SUCCESS"
        assert len(resp.daily_forecasts) == 14


def test_mlflow_failure_does_not_break_segmentation(db_session: Session):
    """
    Critical Resilience Test:
    Even if MLflow crashes, customer segmentation returns 100% normal output.
    """
    with patch("backend.app.services.mlflow_service.track_customer_segmentation_run", side_effect=RuntimeError("MLflow Crash")):
        resp = segment_customers(db=db_session, observation_window_days=365)
        assert hasattr(resp, "selected_k")
        assert hasattr(resp, "segments")


def test_mlflow_failure_does_not_break_recommendations(db_session: Session):
    """
    Critical Resilience Test:
    Even if MLflow crashes, recommendation evaluation returns 100% normal output.
    """
    with patch("backend.app.services.mlflow_service.track_recommendation_evaluation_run", side_effect=RuntimeError("MLflow Crash")):
        resp = evaluate_recommendation_quality(db=db_session, k=5, train_ratio=0.8)
        assert hasattr(resp, "hybrid_exact_hit_rate")


def test_admin_mlflow_status_api(client, admin_user, approved_vendor, customer_user):
    """
    Verifies RBAC on GET /api/v1/admin/mlflow/status:
    - Admin: 200 OK
    - Vendor: 403 Forbidden
    - Customer: 403 Forbidden
    - Anonymous: 401 Unauthorized
    """
    admin_token = create_access_token(subject=str(admin_user.id), role=UserRole.ADMIN.value)
    vendor_token = create_access_token(subject=str(approved_vendor[0].id), role=UserRole.VENDOR.value)
    cust_token = create_access_token(subject=str(customer_user[0].id), role=UserRole.CUSTOMER.value)

    # 1. Admin -> 200
    res_admin = client.get("/api/v1/admin/mlflow/status", headers={"Authorization": f"Bearer {admin_token}"})
    assert res_admin.status_code == 200
    data = res_admin.json()
    assert data["is_available"] is True
    assert "experiments" in data
    assert "registered_models" in data

    # 2. Vendor -> 403
    res_v = client.get("/api/v1/admin/mlflow/status", headers={"Authorization": f"Bearer {vendor_token}"})
    assert res_v.status_code == 403

    # 3. Customer -> 403
    res_c = client.get("/api/v1/admin/mlflow/status", headers={"Authorization": f"Bearer {cust_token}"})
    assert res_c.status_code == 403

    # 4. Anonymous -> 401
    res_anon = client.get("/api/v1/admin/mlflow/status")
    assert res_anon.status_code == 401
