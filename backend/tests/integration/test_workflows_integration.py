import time
import uuid
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from backend.app.core.security import create_access_token
from backend.app.models.customer import CustomerProfile
from backend.app.models.enums import UserRole, VendorStatus
from backend.app.models.user import User
from backend.app.models.vendor import VendorProfile
from backend.app.services.workflow_service import (
    STATUS_SUCCESS,
    TRIGGER_MANUAL,
    WORKFLOW_INVENTORY_SNAPSHOT,
    record_execution_finish,
    record_execution_start,
)


def test_workflows_rbac_and_status(client: TestClient, admin_user: User, approved_vendor: tuple[User, VendorProfile], customer_user: tuple[User, CustomerProfile]):
    """
    Verifies RBAC access control on GET /api/v1/workflows/status:
    - Admin: 200 OK
    - Vendor: 403 Forbidden
    - Customer: 403 Forbidden
    - Anonymous: 401 Unauthorized
    """
    admin_token = create_access_token(subject=str(admin_user.id), role=UserRole.ADMIN.value)
    vendor_token = create_access_token(subject=str(approved_vendor[0].id), role=UserRole.VENDOR.value)
    cust_token = create_access_token(subject=str(customer_user[0].id), role=UserRole.CUSTOMER.value)

    # 1. Admin -> 200
    res_admin = client.get(
        "/api/v1/workflows/status",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert res_admin.status_code == 200
    data = res_admin.json()
    assert "scheduler_enabled" in data
    assert "registered_jobs" in data

    # 2. Vendor -> 403
    res_v = client.get(
        "/api/v1/workflows/status",
        headers={"Authorization": f"Bearer {vendor_token}"},
    )
    assert res_v.status_code == 403

    # 3. Customer -> 403
    res_c = client.get(
        "/api/v1/workflows/status",
        headers={"Authorization": f"Bearer {cust_token}"},
    )
    assert res_c.status_code == 403

    # 4. Anonymous -> 401
    res_anon = client.get("/api/v1/workflows/status")
    assert res_anon.status_code == 401


def test_workflows_history_pagination(client: TestClient, admin_user: User):
    """
    Verifies GET /api/v1/workflows/history:
    - Admin access
    - Pagination metadata
    - Filtering by workflow_name
    """
    admin_token = create_access_token(subject=str(admin_user.id), role=UserRole.ADMIN.value)

    # Insert test ledger records
    for i in range(5):
        exec_id = f"test-hist-{uuid.uuid4().hex[:8]}"
        record_execution_start(
            execution_id=exec_id,
            workflow_name=WORKFLOW_INVENTORY_SNAPSHOT,
            trigger_type=TRIGGER_MANUAL,
            attempt=1,
        )
        record_execution_finish(
            execution_id=exec_id,
            status=STATUS_SUCCESS,
            duration_ms=50 + i * 10,
            attempt=1,
        )

    res = client.get(
        "/api/v1/workflows/history?page=1&page_size=2&workflow_name=inventory_snapshot",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["total_records"] >= 5
    assert data["page"] == 1
    assert data["page_size"] == 2
    assert len(data["items"]) == 2
    assert data["items"][0]["workflow_name"] == "inventory_snapshot"


def test_trigger_workflow_run_endpoint(client: TestClient, admin_user: User, approved_vendor: tuple[User, VendorProfile]):
    """
    Verifies POST /api/v1/workflows/{workflow_name}/run:
    - Valid workflow -> 202 Accepted
    - Invalid workflow -> 400 Bad Request
    - Vendor -> 403 Forbidden
    """
    admin_token = create_access_token(subject=str(admin_user.id), role=UserRole.ADMIN.value)
    vendor_token = create_access_token(subject=str(approved_vendor[0].id), role=UserRole.VENDOR.value)

    # 1. Admin triggers valid workflow
    res_valid = client.post(
        f"/api/v1/workflows/{WORKFLOW_INVENTORY_SNAPSHOT}/run",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert res_valid.status_code == 202
    data = res_valid.json()
    assert data["workflow_name"] == WORKFLOW_INVENTORY_SNAPSHOT
    assert data["status"] == "PENDING"
    assert "execution_id" in data

    # 2. Admin triggers invalid workflow -> 400
    res_invalid = client.post(
        "/api/v1/workflows/invalid_workflow_xyz/run",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert res_invalid.status_code == 400
    assert "Unknown workflow" in res_invalid.json()["detail"]

    # 3. Vendor triggers workflow -> 403
    res_vendor = client.post(
        f"/api/v1/workflows/{WORKFLOW_INVENTORY_SNAPSHOT}/run",
        headers={"Authorization": f"Bearer {vendor_token}"},
    )
    assert res_vendor.status_code == 403


def test_workflow_execution_detail_endpoint(client: TestClient, admin_user: User):
    """
    Verifies GET /api/v1/workflows/executions/{execution_id}:
    - 200 for existing execution
    - 404 for nonexistent execution
    """
    admin_token = create_access_token(subject=str(admin_user.id), role=UserRole.ADMIN.value)

    exec_id = f"detail-test-{uuid.uuid4().hex[:8]}"
    record_execution_start(
        execution_id=exec_id,
        workflow_name=WORKFLOW_INVENTORY_SNAPSHOT,
        trigger_type=TRIGGER_MANUAL,
        attempt=1,
    )
    record_execution_finish(
        execution_id=exec_id,
        status=STATUS_SUCCESS,
        duration_ms=88,
        attempt=1,
        result_summary={"total_products": 42},
    )

    # Existing
    res = client.get(
        f"/api/v1/workflows/executions/{exec_id}",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["execution_id"] == exec_id
    assert data["status"] == "SUCCESS"
    assert data["duration_ms"] == 88

    # Nonexistent
    res_404 = client.get(
        "/api/v1/workflows/executions/nonexistent-id-99999",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert res_404.status_code == 404
