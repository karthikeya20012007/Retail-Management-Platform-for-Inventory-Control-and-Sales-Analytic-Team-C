import uuid
from decimal import Decimal
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from backend.app.core.security import create_access_token
from backend.app.models.customer import CustomerProfile
from backend.app.models.enums import UserRole, VendorStatus
from backend.app.models.product import Product
from backend.app.models.user import User
from backend.app.models.vendor import VendorProfile
from backend.app.services.report_export_service import MIME_CSV, MIME_PDF, MIME_XLSX


@pytest.fixture
def product_fixture(db_session: Session, approved_vendor: tuple[User, VendorProfile]) -> Product:
    user, vendor = approved_vendor
    p = Product(
        vendor_id=vendor.id,
        title="Integration Handheld Terminal",
        price=Decimal("250.00"),
        category="Hardware",
        stock_quantity=30,
        is_published=True,
    )
    db_session.add(p)
    db_session.commit()
    db_session.refresh(p)
    return p


def test_reports_revenue_rbac_and_formats(
    client: TestClient,
    admin_user: User,
    approved_vendor: tuple[User, VendorProfile],
    customer_user: tuple[User, CustomerProfile],
):
    """
    Verifies /api/v1/reports/revenue:
    - Admin: 200 OK for CSV, XLSX, PDF
    - Vendor: 200 OK (scoped)
    - Customer: 403 Forbidden
    - Anonymous: 401 Unauthorized
    """
    admin_token = create_access_token(subject=str(admin_user.id), role=UserRole.ADMIN.value)
    vendor_token = create_access_token(subject=str(approved_vendor[0].id), role=UserRole.VENDOR.value)
    cust_token = create_access_token(subject=str(customer_user[0].id), role=UserRole.CUSTOMER.value)

    # 1. Admin CSV
    res_admin_csv = client.get(
        "/api/v1/reports/revenue?format=csv&period=day",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert res_admin_csv.status_code == 200
    assert res_admin_csv.headers["content-type"] == MIME_CSV
    assert "attachment; filename=" in res_admin_csv.headers["content-disposition"]
    assert len(res_admin_csv.content) > 0

    # 2. Admin XLSX
    res_admin_xlsx = client.get(
        "/api/v1/reports/revenue?format=xlsx&period=day",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert res_admin_xlsx.status_code == 200
    assert res_admin_xlsx.headers["content-type"] == MIME_XLSX
    assert len(res_admin_xlsx.content) > 1000

    # 3. Admin PDF
    res_admin_pdf = client.get(
        "/api/v1/reports/revenue?format=pdf&period=day",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert res_admin_pdf.status_code == 200
    assert res_admin_pdf.headers["content-type"] == MIME_PDF
    assert res_admin_pdf.content.startswith(b"%PDF-")

    # 4. Vendor -> 200
    res_vendor = client.get(
        "/api/v1/reports/revenue?format=csv",
        headers={"Authorization": f"Bearer {vendor_token}"},
    )
    assert res_vendor.status_code == 200

    # 5. Customer -> 403
    res_cust = client.get(
        "/api/v1/reports/revenue?format=csv",
        headers={"Authorization": f"Bearer {cust_token}"},
    )
    assert res_cust.status_code == 403

    # 6. Anonymous -> 401
    res_anon = client.get("/api/v1/reports/revenue")
    assert res_anon.status_code == 401


def test_reports_validation_errors(client: TestClient, admin_user: User):
    """Verifies format and date range validation on reporting endpoints."""
    admin_token = create_access_token(subject=str(admin_user.id), role=UserRole.ADMIN.value)

    # 1. Invalid format
    res_fmt = client.get(
        "/api/v1/reports/revenue?format=invalid_fmt",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert res_fmt.status_code == 400
    assert "Unsupported format" in res_fmt.json()["detail"]

    # 2. Reversed dates
    res_dates = client.get(
        "/api/v1/reports/revenue?format=csv&start_date=2026-12-31&end_date=2026-01-01",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert res_dates.status_code == 400
    assert "start_date cannot be after end_date" in res_dates.json()["detail"]

    # 3. Invalid period
    res_period = client.get(
        "/api/v1/reports/revenue?format=csv&period=hourly",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert res_period.status_code == 400
    assert "Unsupported period" in res_period.json()["detail"]


def test_reports_benchmarking_and_inventory(
    client: TestClient,
    admin_user: User,
    approved_vendor: tuple[User, VendorProfile],
    customer_user: tuple[User, CustomerProfile],
):
    """Verifies benchmarking and inventory export endpoints and authorization."""
    admin_token = create_access_token(subject=str(admin_user.id), role=UserRole.ADMIN.value)
    vendor_token = create_access_token(subject=str(approved_vendor[0].id), role=UserRole.VENDOR.value)
    cust_token = create_access_token(subject=str(customer_user[0].id), role=UserRole.CUSTOMER.value)

    # Benchmarking (Admin + Vendor)
    res_b_admin = client.get("/api/v1/reports/benchmarking?format=csv", headers={"Authorization": f"Bearer {admin_token}"})
    assert res_b_admin.status_code == 200
    assert res_b_admin.headers["content-type"] == MIME_CSV

    res_b_vendor = client.get("/api/v1/reports/benchmarking?format=xlsx", headers={"Authorization": f"Bearer {vendor_token}"})
    assert res_b_vendor.status_code == 200
    assert res_b_vendor.headers["content-type"] == MIME_XLSX

    res_b_cust = client.get("/api/v1/reports/benchmarking?format=csv", headers={"Authorization": f"Bearer {cust_token}"})
    assert res_b_cust.status_code == 403

    # Inventory (Admin + Vendor)
    res_i_admin = client.get("/api/v1/reports/inventory?format=pdf", headers={"Authorization": f"Bearer {admin_token}"})
    assert res_i_admin.status_code == 200
    assert res_i_admin.headers["content-type"] == MIME_PDF

    res_i_vendor = client.get("/api/v1/reports/inventory?format=csv", headers={"Authorization": f"Bearer {vendor_token}"})
    assert res_i_vendor.status_code == 200


def test_reports_forecast_endpoint(
    client: TestClient,
    admin_user: User,
    approved_vendor: tuple[User, VendorProfile],
    customer_user: tuple[User, CustomerProfile],
    product_fixture: Product,
):
    """Verifies /api/v1/reports/forecast endpoint."""
    admin_token = create_access_token(subject=str(admin_user.id), role=UserRole.ADMIN.value)
    vendor_token = create_access_token(subject=str(approved_vendor[0].id), role=UserRole.VENDOR.value)
    cust_token = create_access_token(subject=str(customer_user[0].id), role=UserRole.CUSTOMER.value)

    # Admin forecast
    res_f = client.get(
        f"/api/v1/reports/forecast?product_id={product_fixture.id}&format=csv",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert res_f.status_code == 200
    assert res_f.headers["content-type"] == MIME_CSV

    # Vendor forecast for own product
    res_v = client.get(
        f"/api/v1/reports/forecast?product_id={product_fixture.id}&format=xlsx",
        headers={"Authorization": f"Bearer {vendor_token}"},
    )
    assert res_v.status_code == 200

    # Customer forecast -> 403
    res_c = client.get(
        f"/api/v1/reports/forecast?product_id={product_fixture.id}&format=csv",
        headers={"Authorization": f"Bearer {cust_token}"},
    )
    assert res_c.status_code == 403


def test_reports_admin_only_endpoints(
    client: TestClient,
    admin_user: User,
    approved_vendor: tuple[User, VendorProfile],
    customer_user: tuple[User, CustomerProfile],
):
    """Verifies that segmentation and recommendations reports are restricted to Admin."""
    admin_token = create_access_token(subject=str(admin_user.id), role=UserRole.ADMIN.value)
    vendor_token = create_access_token(subject=str(approved_vendor[0].id), role=UserRole.VENDOR.value)
    cust_token = create_access_token(subject=str(customer_user[0].id), role=UserRole.CUSTOMER.value)

    # 1. Segmentation
    res_seg_admin = client.get("/api/v1/reports/segmentation?format=csv", headers={"Authorization": f"Bearer {admin_token}"})
    assert res_seg_admin.status_code == 200

    res_seg_vendor = client.get("/api/v1/reports/segmentation?format=csv", headers={"Authorization": f"Bearer {vendor_token}"})
    assert res_seg_vendor.status_code == 403

    res_seg_cust = client.get("/api/v1/reports/segmentation?format=csv", headers={"Authorization": f"Bearer {cust_token}"})
    assert res_seg_cust.status_code == 403

    # 2. Recommendations
    res_rec_admin = client.get("/api/v1/reports/recommendations?format=csv", headers={"Authorization": f"Bearer {admin_token}"})
    assert res_rec_admin.status_code == 200

    res_rec_vendor = client.get("/api/v1/reports/recommendations?format=csv", headers={"Authorization": f"Bearer {vendor_token}"})
    assert res_rec_vendor.status_code == 403

    res_rec_cust = client.get("/api/v1/reports/recommendations?format=csv", headers={"Authorization": f"Bearer {cust_token}"})
    assert res_rec_cust.status_code == 403
