import uuid
import pytest
from decimal import Decimal
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from backend.app.models.enums import UserRole, AccountStatus, VendorStatus, OrderStatus
from backend.app.models.user import User
from backend.app.models.vendor import VendorProfile
from backend.app.models.customer import CustomerProfile
from backend.app.models.product import Product
from backend.app.models.order import Order, OrderItem
from backend.app.core.security import create_access_token


@pytest.fixture
def filter_test_data(db_session: Session):
    """Seed minimal test data for testing analytics query filters and replenishment calculations."""
    admin = User(
        email=f"filter_admin_{uuid.uuid4().hex[:6]}@example.com",
        hashed_password="fakehash",
        full_name="Filter Test Admin",
        role=UserRole.ADMIN,
        account_status=AccountStatus.ACTIVE,
    )
    db_session.add(admin)

    v_user1 = User(
        email=f"filter_vendor1_{uuid.uuid4().hex[:6]}@example.com",
        hashed_password="fakehash",
        full_name="Vendor One User",
        role=UserRole.VENDOR,
        account_status=AccountStatus.ACTIVE,
    )
    db_session.add(v_user1)
    db_session.flush()

    vendor1 = VendorProfile(
        user_id=v_user1.id,
        store_name="Industrial Automation Ltd",
        status=VendorStatus.APPROVED,
    )
    db_session.add(vendor1)

    v_user2 = User(
        email=f"filter_vendor2_{uuid.uuid4().hex[:6]}@example.com",
        hashed_password="fakehash",
        full_name="Vendor Two User",
        role=UserRole.VENDOR,
        account_status=AccountStatus.ACTIVE,
    )
    db_session.add(v_user2)
    db_session.flush()

    vendor2 = VendorProfile(
        user_id=v_user2.id,
        store_name="Retail Sensors Co",
        status=VendorStatus.APPROVED,
    )
    db_session.add(vendor2)
    db_session.flush()

    # Products with distinct categories and stock levels
    # Vendor 1: Barcode Scanners (OUT_OF_STOCK)
    p1 = Product(
        vendor_id=vendor1.id,
        title="Industrial 2D Barcode Scanner",
        sku=f"SKU-P1-{uuid.uuid4().hex[:4]}",
        price=Decimal("4500.00"),
        category="Barcode Scanners",
        stock_quantity=0,
        reorder_level=15,
        safety_stock=5,
        lead_time_days=7,
        is_published=True,
    )
    # Vendor 1: Barcode Scanners (LOW_STOCK)
    p2 = Product(
        vendor_id=vendor1.id,
        title="Wireless Barcode Scanner",
        sku=f"SKU-P2-{uuid.uuid4().hex[:4]}",
        price=Decimal("3200.00"),
        category="Barcode Scanners",
        stock_quantity=8,
        reorder_level=15,
        safety_stock=5,
        lead_time_days=5,
        is_published=True,
    )
    # Vendor 2: Electronic Shelf Labels (HEALTHY)
    p3 = Product(
        vendor_id=vendor2.id,
        title="2.9 inch E-Paper ESL Tag",
        sku=f"SKU-P3-{uuid.uuid4().hex[:4]}",
        price=Decimal("950.00"),
        category="Electronic Shelf Labels",
        stock_quantity=80,
        reorder_level=15,
        safety_stock=5,
        lead_time_days=4,
        is_published=True,
    )
    db_session.add_all([p1, p2, p3])
    db_session.commit()

    return {
        "admin": admin,
        "vendor1": vendor1,
        "vendor2": vendor2,
        "p1": p1,
        "p2": p2,
        "p3": p3,
    }


def test_inventory_catalog_category_and_vendor_filters(client: TestClient, filter_test_data: dict):
    """Verifies that /inventory/catalog-status filters by category and vendor correctly."""
    admin = filter_test_data["admin"]
    token = create_access_token(subject=str(admin.id), role=admin.role.value)
    headers = {"Authorization": f"Bearer {token}"}

    # Filter by category: Barcode Scanners
    res_cat = client.get("/api/v1/inventory/catalog-status?category=Barcode Scanners", headers=headers)
    assert res_cat.status_code == 200
    cat_items = res_cat.json()["items"]
    assert len(cat_items) >= 2
    for item in cat_items:
        assert item["category"] == "Barcode Scanners"

    # Filter by vendor1
    v1_id = str(filter_test_data["vendor1"].id)
    res_vendor = client.get(f"/api/v1/inventory/catalog-status?vendor_id={v1_id}", headers=headers)
    assert res_vendor.status_code == 200
    v_items = res_vendor.json()["items"]
    assert len(v_items) >= 2
    for item in v_items:
        assert item["vendor_id"] == v1_id


def test_inventory_recommended_replenishment_calculation(client: TestClient, filter_test_data: dict):
    """Verifies recommended_replenishment formula: max(0, (reorder_level + safety_stock) - stock_quantity)."""
    admin = filter_test_data["admin"]
    token = create_access_token(subject=str(admin.id), role=admin.role.value)
    headers = {"Authorization": f"Bearer {token}"}

    res = client.get("/api/v1/inventory/catalog-status", headers=headers)
    assert res.status_code == 200
    items = {item["product_id"]: item for item in res.json()["items"]}

    p1_id = str(filter_test_data["p1"].id)
    p2_id = str(filter_test_data["p2"].id)
    p3_id = str(filter_test_data["p3"].id)

    # p1: stock 0, reorder 15, safety 5 -> replenishment = 20
    assert items[p1_id]["stock_status"] == "OUT_OF_STOCK"
    assert items[p1_id]["recommended_replenishment"] == 20

    # p2: stock 8, reorder 15, safety 5 -> replenishment = 12
    assert items[p2_id]["stock_status"] == "LOW_STOCK"
    assert items[p2_id]["recommended_replenishment"] == 12

    # p3: stock 80, reorder 15, safety 5 -> replenishment = 0
    assert items[p3_id]["stock_status"] == "HEALTHY"
    assert items[p3_id]["recommended_replenishment"] == 0


def test_advanced_revenue_category_and_product_filters(client: TestClient, filter_test_data: dict):
    """Verifies that /analytics/admin/revenue/advanced accepts category and product_id without errors."""
    admin = filter_test_data["admin"]
    token = create_access_token(subject=str(admin.id), role=admin.role.value)
    headers = {"Authorization": f"Bearer {token}"}

    # With category filter
    res = client.get("/api/v1/analytics/admin/revenue/advanced?category=Barcode Scanners", headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert "summary" in data
    assert "trend" in data
    assert "category_share" in data

    # With product_id filter
    p1_id = str(filter_test_data["p1"].id)
    res_prod = client.get(f"/api/v1/analytics/admin/revenue/advanced?product_id={p1_id}", headers=headers)
    assert res_prod.status_code == 200

    # Missing / empty filters safety check
    res_empty = client.get("/api/v1/analytics/admin/revenue/advanced?category=NonExistentCategory999", headers=headers)
    assert res_empty.status_code == 200
    assert res_empty.json()["summary"]["order_count"] == 0


def test_marketplace_benchmarks_category_filter(client: TestClient, filter_test_data: dict):
    """Verifies that /analytics/admin/benchmarks accepts category filter safely."""
    admin = filter_test_data["admin"]
    token = create_access_token(subject=str(admin.id), role=admin.role.value)
    headers = {"Authorization": f"Bearer {token}"}

    res = client.get("/api/v1/analytics/admin/benchmarks?category=Barcode Scanners", headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert "marketplace_summary" in data
    assert "vendor_benchmarks" in data
