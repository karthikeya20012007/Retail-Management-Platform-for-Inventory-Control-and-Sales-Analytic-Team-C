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
def test_setup_data(db_session: Session):
    """Seed minimal test data for testing inventory catalog status and recommendation preview."""
    # 1. Admin user
    admin = User(
        email=f"admin_{uuid.uuid4().hex[:6]}@example.com",
        hashed_password="fakehash",
        full_name="Admin Test User",
        role=UserRole.ADMIN,
        account_status=AccountStatus.ACTIVE,
    )
    db_session.add(admin)

    # 2. Vendor user & profile
    v_user = User(
        email=f"vendor_{uuid.uuid4().hex[:6]}@example.com",
        hashed_password="fakehash",
        full_name="Vendor Test User",
        role=UserRole.VENDOR,
        account_status=AccountStatus.ACTIVE,
    )
    db_session.add(v_user)
    db_session.flush()

    vendor = VendorProfile(
        user_id=v_user.id,
        store_name="Hardware Direct Store",
        status=VendorStatus.APPROVED,
    )
    db_session.add(vendor)
    db_session.flush()

    # 3. Customer user & profile
    c_user = User(
        email=f"cust_{uuid.uuid4().hex[:6]}@example.com",
        hashed_password="fakehash",
        full_name="Customer Buyer Test",
        role=UserRole.CUSTOMER,
        account_status=AccountStatus.ACTIVE,
    )
    db_session.add(c_user)
    db_session.flush()

    customer = CustomerProfile(user_id=c_user.id)
    db_session.add(customer)
    db_session.flush()

    # 4. Products: one OUT_OF_STOCK (0), one LOW_STOCK (10 <= 15), one HEALTHY (50 > 15)
    p_oos = Product(
        vendor_id=vendor.id,
        title="Out of Stock 2D Scanner",
        sku=f"SKU-OOS-{uuid.uuid4().hex[:4]}",
        price=Decimal("4999.00"),
        category="Barcode Scanners",
        stock_quantity=0,
        reorder_level=15,
        safety_stock=5,
        lead_time_days=7,
        is_published=True,
    )
    p_low = Product(
        vendor_id=vendor.id,
        title="Low Stock ESL Display Tag",
        sku=f"SKU-LOW-{uuid.uuid4().hex[:4]}",
        price=Decimal("1250.00"),
        category="Electronic Shelf Labels",
        stock_quantity=10,
        reorder_level=15,
        safety_stock=5,
        lead_time_days=7,
        is_published=True,
    )
    p_healthy = Product(
        vendor_id=vendor.id,
        title="Healthy Stock POS Thermal Roll",
        sku=f"SKU-HLT-{uuid.uuid4().hex[:4]}",
        price=Decimal("850.00"),
        category="Receipt Printers & Consumables",
        stock_quantity=100,
        reorder_level=15,
        safety_stock=5,
        lead_time_days=5,
        is_published=True,
    )
    db_session.add_all([p_oos, p_low, p_healthy])
    db_session.flush()

    # 5. Completed order for customer on p_healthy and p_low
    order = Order(
        customer_id=customer.id,
        total_amount=Decimal("2100.00"),
        status=OrderStatus.COMPLETED,
    )
    db_session.add(order)
    db_session.flush()

    oi1 = OrderItem(
        order_id=order.id,
        product_id=p_healthy.id,
        vendor_id=vendor.id,
        quantity=2,
        unit_price=Decimal("850.00"),
        subtotal=Decimal("1700.00"),
    )
    oi2 = OrderItem(
        order_id=order.id,
        product_id=p_low.id,
        vendor_id=vendor.id,
        quantity=1,
        unit_price=Decimal("1250.00"),
        subtotal=Decimal("1250.00"),
    )
    db_session.add_all([oi1, oi2])
    db_session.commit()

    return {
        "admin": admin,
        "vendor": vendor,
        "customer": customer,
        "p_oos": p_oos,
        "p_low": p_low,
        "p_healthy": p_healthy,
    }


def test_inventory_catalog_status_classification(client: TestClient, test_setup_data: dict):
    """Verifies /inventory/catalog-status correctly classifies products into OUT_OF_STOCK, LOW_STOCK, and HEALTHY."""
    admin = test_setup_data["admin"]
    token = create_access_token(subject=str(admin.id), role=admin.role.value)
    headers = {"Authorization": f"Bearer {token}"}

    res = client.get("/api/v1/inventory/catalog-status", headers=headers)
    assert res.status_code == 200
    data = res.json()

    assert "items" in data
    assert "total" in data
    assert data["out_of_stock_count"] >= 1
    assert data["low_stock_count"] >= 1
    assert data["healthy_stock_count"] >= 1

    # Check status filters
    res_oos = client.get("/api/v1/inventory/catalog-status?status_filter=OUT_OF_STOCK", headers=headers)
    assert res_oos.status_code == 200
    oos_items = res_oos.json()["items"]
    assert len(oos_items) >= 1
    for item in oos_items:
        assert item["stock_status"] == "OUT_OF_STOCK"
        assert item["current_stock"] == 0

    res_low = client.get("/api/v1/inventory/catalog-status?status_filter=LOW_STOCK", headers=headers)
    assert res_low.status_code == 200
    low_items = res_low.json()["items"]
    assert len(low_items) >= 1
    for item in low_items:
        assert item["stock_status"] == "LOW_STOCK"
        assert 0 < item["current_stock"] <= item["reorder_level"]

    res_healthy = client.get("/api/v1/inventory/catalog-status?status_filter=HEALTHY", headers=headers)
    assert res_healthy.status_code == 200
    healthy_items = res_healthy.json()["items"]
    assert len(healthy_items) >= 1
    for item in healthy_items:
        assert item["stock_status"] == "HEALTHY"
        assert item["current_stock"] > item["reorder_level"]


def test_inventory_forecast_includes_historical_points(client: TestClient, test_setup_data: dict):
    """Verifies that /inventory/forecast includes historical_points and forecast_interval."""
    admin = test_setup_data["admin"]
    p_healthy = test_setup_data["p_healthy"]
    token = create_access_token(subject=str(admin.id), role=admin.role.value)
    headers = {"Authorization": f"Bearer {token}"}

    res = client.get(f"/api/v1/inventory/forecast?product_id={p_healthy.id}&forecast_horizon_days=14", headers=headers)
    assert res.status_code == 200
    data = res.json()

    assert data["product_id"] == str(p_healthy.id)
    assert "daily_forecasts" in data
    assert "historical_points" in data
    assert isinstance(data["historical_points"], list)
    assert data.get("forecast_interval") == "DAILY"


def test_recommendation_showcase_preview_scenarios(client: TestClient, test_setup_data: dict):
    """Verifies /recommendations/preview endpoint across all supported demonstration scenarios."""
    admin = test_setup_data["admin"]
    customer = test_setup_data["customer"]
    p_healthy = test_setup_data["p_healthy"]
    token = create_access_token(subject=str(admin.id), role=admin.role.value)
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Popular scenario
    res_pop = client.get("/api/v1/recommendations/preview?scenario=POPULAR&limit=4", headers=headers)
    assert res_pop.status_code == 200
    data_pop = res_pop.json()
    assert data_pop["scenario"] == "POPULAR"
    assert "recommendations" in data_pop
    assert len(data_pop["recommendations"]["items"]) >= 1

    # 2. Similar scenario
    res_sim = client.get(f"/api/v1/recommendations/preview?scenario=SIMILAR&product_id={p_healthy.id}&limit=4", headers=headers)
    assert res_sim.status_code == 200
    data_sim = res_sim.json()
    assert data_sim["scenario"] == "SIMILAR"
    assert data_sim.get("reference_product") is not None
    assert data_sim["reference_product"]["product_id"] == str(p_healthy.id)

    # 3. Personalized scenario
    res_pers = client.get(f"/api/v1/recommendations/preview?scenario=PERSONALIZED&customer_id={customer.id}&limit=4", headers=headers)
    assert res_pers.status_code == 200
    data_pers = res_pers.json()
    assert data_pers["scenario"] == "PERSONALIZED"
    assert data_pers.get("active_customer") is not None
    assert data_pers["active_customer"]["customer_id"] == str(customer.id)

    # 4. Cold-start scenario
    res_cold = client.get("/api/v1/recommendations/preview?scenario=COLD_START&limit=4", headers=headers)
    assert res_cold.status_code == 200
    data_cold = res_cold.json()
    assert data_cold["scenario"] == "COLD_START"
    assert "recommendations" in data_cold

    # 5. Non-admin RBAC protection
    cust_token = create_access_token(subject=str(test_setup_data["customer"].user_id), role=UserRole.CUSTOMER.value)
    res_forbidden = client.get("/api/v1/recommendations/preview", headers={"Authorization": f"Bearer {cust_token}"})
    assert res_forbidden.status_code == 403
