import uuid
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from backend.app.core.security import get_password_hash, create_access_token
from backend.app.main import app
from backend.app.models.customer import CustomerProfile
from backend.app.models.enums import AccountStatus, OrderStatus, UserRole, VendorStatus
from backend.app.models.order import Order, OrderItem
from backend.app.models.product import Product
from backend.app.models.category import Category
from backend.app.models.user import User
from backend.app.models.vendor import VendorProfile
from backend.app.services.analytics_service import get_advanced_revenue_analysis
from backend.app.services.benchmarking_service import (
    get_marketplace_benchmarks,
    get_vendor_benchmark,
)


@pytest.fixture
def analytics_test_data(db_session: Session):
    """
    Creates isolated test data with:
    - 1 Admin
    - 2 Approved Vendors (Vendor A, Vendor B)
    - 1 Customer
    - 2 Categories (POS Terminals, Barcode Scanners)
    - 3 Products
    - Multiple Orders (Completed, Refunded, Cancelled)
    """
    # 1. Admin
    admin_user = User(
        email="admin_analytics@test.com",
        full_name="Admin Analytics",
        hashed_password=get_password_hash("AdminPass123!"),
        role=UserRole.ADMIN,
        account_status=AccountStatus.ACTIVE,
    )
    db_session.add(admin_user)

    # 2. Vendor A (High Performer)
    v_a_user = User(
        email="vendor_a@test.com",
        full_name="Vendor A Owner",
        hashed_password=get_password_hash("VendorPass123!"),
        role=UserRole.VENDOR,
        account_status=AccountStatus.ACTIVE,
    )
    db_session.add(v_a_user)
    db_session.flush()

    vendor_a = VendorProfile(
        user_id=v_a_user.id,
        store_name="Store Alpha",
        status=VendorStatus.APPROVED,
    )
    db_session.add(vendor_a)

    # 3. Vendor B (Lower Performer)
    v_b_user = User(
        email="vendor_b@test.com",
        full_name="Vendor B Owner",
        hashed_password=get_password_hash("VendorPass123!"),
        role=UserRole.VENDOR,
        account_status=AccountStatus.ACTIVE,
    )
    db_session.add(v_b_user)
    db_session.flush()

    vendor_b = VendorProfile(
        user_id=v_b_user.id,
        store_name="Store Beta",
        status=VendorStatus.APPROVED,
    )
    db_session.add(vendor_b)

    # 4. Customer
    cust_user = User(
        email="customer_analytics@test.com",
        full_name="Analytics Customer",
        hashed_password=get_password_hash("CustPass123!"),
        role=UserRole.CUSTOMER,
        account_status=AccountStatus.ACTIVE,
    )
    db_session.add(cust_user)
    db_session.flush()

    customer = CustomerProfile(user_id=cust_user.id)
    db_session.add(customer)

    # 5. Categories
    cat_pos = Category(
        name="POS Terminals",
        slug="pos-terminals",
        is_active=True,
    )
    cat_scanners = Category(
        name="Barcode Scanners",
        slug="barcode-scanners",
        is_active=True,
    )
    db_session.add_all([cat_pos, cat_scanners])
    db_session.flush()

    # 6. Products
    p1 = Product(
        vendor_id=vendor_a.id,
        title="Alpha POS Terminal X1",
        price=Decimal("500.00"),
        category="Hardware",
        category_id=cat_pos.id,
        stock_quantity=50,
        is_published=True,
    )
    p2 = Product(
        vendor_id=vendor_a.id,
        title="Alpha QR Scanner 2D",
        price=Decimal("150.00"),
        category="Scanners",
        category_id=cat_scanners.id,
        stock_quantity=30,
        is_published=True,
    )
    p3 = Product(
        vendor_id=vendor_b.id,
        title="Beta Handheld Terminal",
        price=Decimal("200.00"),
        category="LegacyHardware",  # No category_id to test fallback
        category_id=None,
        stock_quantity=40,
        is_published=True,
    )
    db_session.add_all([p1, p2, p3])
    db_session.flush()

    # 7. Orders across dates
    # Order 1: Completed, Vendor A, $1000 (2 x p1)
    o1 = Order(
        customer_id=customer.id,
        status=OrderStatus.COMPLETED,
        total_amount=Decimal("1000.00"),
        created_at=datetime.now(timezone.utc) - timedelta(days=5),
    )
    db_session.add(o1)
    db_session.flush()
    i1 = OrderItem(
        order_id=o1.id,
        product_id=p1.id,
        vendor_id=vendor_a.id,
        quantity=2,
        unit_price=Decimal("500.00"),
        subtotal=Decimal("1000.00"),
        created_at=o1.created_at,
    )
    db_session.add(i1)

    # Order 2: Completed, Vendor A ($150) & Vendor B ($200) = $350
    o2 = Order(
        customer_id=customer.id,
        status=OrderStatus.COMPLETED,
        total_amount=Decimal("350.00"),
        created_at=datetime.now(timezone.utc) - timedelta(days=2),
    )
    db_session.add(o2)
    db_session.flush()
    i2_a = OrderItem(
        order_id=o2.id,
        product_id=p2.id,
        vendor_id=vendor_a.id,
        quantity=1,
        unit_price=Decimal("150.00"),
        subtotal=Decimal("150.00"),
        created_at=o2.created_at,
    )
    i2_b = OrderItem(
        order_id=o2.id,
        product_id=p3.id,
        vendor_id=vendor_b.id,
        quantity=1,
        unit_price=Decimal("200.00"),
        subtotal=Decimal("200.00"),
        created_at=o2.created_at,
    )
    db_session.add_all([i2_a, i2_b])

    # Order 3: Refunded order for Vendor A ($500)
    o3 = Order(
        customer_id=customer.id,
        status=OrderStatus.REFUNDED,
        total_amount=Decimal("500.00"),
        created_at=datetime.now(timezone.utc) - timedelta(days=1),
    )
    db_session.add(o3)
    db_session.flush()
    i3 = OrderItem(
        order_id=o3.id,
        product_id=p1.id,
        vendor_id=vendor_a.id,
        quantity=1,
        unit_price=Decimal("500.00"),
        subtotal=Decimal("500.00"),
        created_at=o3.created_at,
    )
    db_session.add(i3)

    # Order 4: Cancelled order (should be completely excluded from revenue)
    o4 = Order(
        customer_id=customer.id,
        status=OrderStatus.CANCELLED,
        total_amount=Decimal("1000.00"),
        created_at=datetime.now(timezone.utc) - timedelta(days=1),
    )
    db_session.add(o4)
    db_session.flush()
    i4 = OrderItem(
        order_id=o4.id,
        product_id=p1.id,
        vendor_id=vendor_a.id,
        quantity=2,
        unit_price=Decimal("500.00"),
        subtotal=Decimal("1000.00"),
        created_at=o4.created_at,
    )
    db_session.add(i4)

    db_session.commit()

    return {
        "admin": admin_user,
        "vendor_a": vendor_a,
        "vendor_a_user": v_a_user,
        "vendor_b": vendor_b,
        "vendor_b_user": v_b_user,
        "customer": customer,
        "customer_user": cust_user,
        "cat_pos": cat_pos,
        "cat_scanners": cat_scanners,
        "p1": p1,
        "p2": p2,
        "p3": p3,
    }


# ============================================================================
# Service Unit Tests: Advanced Revenue Analytics
# ============================================================================

def test_advanced_revenue_summary_metrics(db_session: Session, analytics_test_data):
    """
    Verifies gross revenue, net revenue, order count, units sold, and AOV.
    Gross revenue: $1000 (o1) + $350 (o2) + $500 (o3 refunded) = $1850.00
    Net revenue: $1000 (o1) + $350 (o2) = $1350.00
    Order count: 2 completed orders (o1, o2)
    Units sold: 2 (i1) + 1 (i2_a) + 1 (i2_b) = 4 units
    AOV: $1350 / 2 = $675.00
    """
    resp = get_advanced_revenue_analysis(db_session, period="day")

    assert resp.summary.gross_revenue == Decimal("1850.00")
    assert resp.summary.net_revenue == Decimal("1350.00")
    assert resp.summary.order_count == 2
    assert resp.summary.units_sold == 4
    assert resp.summary.average_order_value == Decimal("675.00")


def test_advanced_revenue_vendor_scoping(db_session: Session, analytics_test_data):
    """
    Verifies vendor scoping:
    Vendor A has:
    - o1: $1000 completed (2 units)
    - o2: $150 completed (1 unit)
    - o3: $500 refunded (1 unit)
    Gross: $1650.00, Net: $1150.00, Order Count: 2, Units: 3, AOV: 1150 / 2 = 575.00
    """
    v_a = analytics_test_data["vendor_a"]
    resp = get_advanced_revenue_analysis(db_session, period="day", vendor_id=v_a.id)

    assert resp.summary.gross_revenue == Decimal("1650.00")
    assert resp.summary.net_revenue == Decimal("1150.00")
    assert resp.summary.order_count == 2
    assert resp.summary.units_sold == 3
    assert resp.summary.average_order_value == Decimal("575.00")


def test_advanced_revenue_aggregation_periods(db_session: Session, analytics_test_data):
    """
    Verifies daily, weekly, and monthly trend bucket aggregations.
    """
    daily = get_advanced_revenue_analysis(db_session, period="day")
    assert daily.period == "day"
    assert len(daily.trend) >= 1

    weekly = get_advanced_revenue_analysis(db_session, period="week")
    assert weekly.period == "week"
    assert len(weekly.trend) >= 1

    monthly = get_advanced_revenue_analysis(db_session, period="month")
    assert monthly.period == "month"
    assert len(monthly.trend) >= 1


def test_advanced_revenue_category_share_and_fallback(db_session: Session, analytics_test_data):
    """
    Verifies category revenue share:
    - POS Terminals: $1000 (74.07%)
    - LegacyHardware (no category_id, uses Product.category): $200 (14.81%)
    - Barcode Scanners: $150 (11.11%)
    Total = $1350.00
    """
    resp = get_advanced_revenue_analysis(db_session, period="day")
    cat_map = {c.category: c for c in resp.category_share}

    assert "POS Terminals" in cat_map
    assert cat_map["POS Terminals"].revenue == Decimal("1000.00")
    assert cat_map["POS Terminals"].units_sold == 2

    # Fallback to Product.category string for p3
    assert "LegacyHardware" in cat_map
    assert cat_map["LegacyHardware"].revenue == Decimal("200.00")

    assert "Barcode Scanners" in cat_map
    assert cat_map["Barcode Scanners"].revenue == Decimal("150.00")

    total_share = sum(c.revenue_share for c in resp.category_share)
    assert abs(total_share - Decimal("100.00")) <= Decimal("0.05")


def test_advanced_revenue_empty_window_and_zero_division(db_session: Session, analytics_test_data):
    """
    Verifies that a future or empty date range returns 0.00 and no exceptions.
    """
    future_start = date.today() + timedelta(days=100)
    future_end = date.today() + timedelta(days=110)
    resp = get_advanced_revenue_analysis(db_session, start_date=future_start, end_date=future_end)

    assert resp.summary.gross_revenue == Decimal("0.00")
    assert resp.summary.net_revenue == Decimal("0.00")
    assert resp.summary.order_count == 0
    assert resp.summary.units_sold == 0
    assert resp.summary.average_order_value == Decimal("0.00")
    assert len(resp.trend) == 0
    assert len(resp.category_share) == 0


def test_advanced_revenue_invalid_period_raises_value_error(db_session: Session):
    """Verifies that an unsupported period raises ValueError."""
    with pytest.raises(ValueError, match="Invalid period 'quarter'"):
        get_advanced_revenue_analysis(db_session, period="quarter")


# ============================================================================
# Service Unit Tests: Marketplace Benchmarking
# ============================================================================

def test_marketplace_benchmarks_service(db_session: Session, analytics_test_data):
    """
    Verifies marketplace overview benchmarks:
    - Marketplace total realized revenue: $1350.00
    - Total completed orders: 2
    - Active vendors: 2 (Vendor A, Vendor B)
    - Vendor A revenue: $1150.00 (rank 1, share 85.19%)
    - Vendor B revenue: $200.00 (rank 2, share 14.81%)
    """
    resp = get_marketplace_benchmarks(db_session)

    assert resp.marketplace_summary.total_revenue == Decimal("1350.00")
    assert resp.marketplace_summary.total_order_count == 2
    assert resp.marketplace_summary.active_vendors_count == 2
    assert resp.marketplace_summary.total_products_count == 3

    assert len(resp.vendor_benchmarks) == 2
    v_a_item = resp.vendor_benchmarks[0]
    assert v_a_item.store_name == "Store Alpha"
    assert v_a_item.vendor_revenue == Decimal("1150.00")
    assert v_a_item.vendor_rank == 1
    assert v_a_item.vendor_percentile == Decimal("100.00")
    assert v_a_item.vendor_revenue_share == Decimal("85.19")

    v_b_item = resp.vendor_benchmarks[1]
    assert v_b_item.store_name == "Store Beta"
    assert v_b_item.vendor_revenue == Decimal("200.00")
    assert v_b_item.vendor_rank == 2
    assert v_b_item.vendor_percentile == Decimal("50.00")
    assert v_b_item.vendor_revenue_share == Decimal("14.81")


def test_vendor_benchmark_scoped_service(db_session: Session, analytics_test_data):
    """
    Verifies vendor-scoped benchmark response:
    Vendor B sees their own rank (2), percentile (50%), and platform totals,
    without competitor rows.
    """
    v_b = analytics_test_data["vendor_b"]
    resp = get_vendor_benchmark(db_session, vendor_id=v_b.id)

    assert resp.vendor.store_name == "Store Beta"
    assert resp.vendor.vendor_revenue == Decimal("200.00")
    assert resp.vendor.vendor_rank == 2
    assert resp.vendor.vendor_percentile == Decimal("50.00")
    assert resp.marketplace_summary.total_revenue == Decimal("1350.00")


def test_vendor_category_benchmarks(db_session: Session, analytics_test_data):
    """
    Verifies category-level benchmarking inside vendor benchmark:
    Vendor A has POS Terminals ($1000 of $1000 = 100% share, rank 1 of 1).
    """
    v_a = analytics_test_data["vendor_a"]
    resp = get_vendor_benchmark(db_session, vendor_id=v_a.id)

    cat_pos = next((c for c in resp.vendor.category_benchmarks if c.category == "POS Terminals"), None)
    assert cat_pos is not None
    assert cat_pos.vendor_category_revenue == Decimal("1000.00")
    assert cat_pos.category_total_revenue == Decimal("1000.00")
    assert cat_pos.vendor_category_share == Decimal("100.00")
    assert cat_pos.vendor_category_rank == 1
    assert cat_pos.category_vendor_count == 1


# ============================================================================
# API Integration & RBAC Tests
# ============================================================================

def test_admin_advanced_revenue_api_authorization(client, analytics_test_data):
    """
    Verifies GET /api/v1/analytics/admin/revenue/advanced RBAC:
    - Admin: 200 OK
    - Vendor: 403 Forbidden
    - Customer: 403 Forbidden
    - Anonymous: 401 Unauthorized
    """
    admin_token = create_access_token(subject=str(analytics_test_data["admin"].id), role=UserRole.ADMIN.value)
    vendor_token = create_access_token(subject=str(analytics_test_data["vendor_a_user"].id), role=UserRole.VENDOR.value)
    cust_token = create_access_token(subject=str(analytics_test_data["customer_user"].id), role=UserRole.CUSTOMER.value)

    # 1. Admin -> 200
    res_admin = client.get("/api/v1/analytics/admin/revenue/advanced", headers={"Authorization": f"Bearer {admin_token}"})
    assert res_admin.status_code == 200
    data = res_admin.json()
    assert "summary" in data
    assert "trend" in data
    assert "growth" in data
    assert "category_share" in data

    # 2. Vendor -> 403
    res_v = client.get("/api/v1/analytics/admin/revenue/advanced", headers={"Authorization": f"Bearer {vendor_token}"})
    assert res_v.status_code == 403

    # 3. Customer -> 403
    res_c = client.get("/api/v1/analytics/admin/revenue/advanced", headers={"Authorization": f"Bearer {cust_token}"})
    assert res_c.status_code == 403

    # 4. Anonymous -> 401
    res_anon = client.get("/api/v1/analytics/admin/revenue/advanced")
    assert res_anon.status_code == 401


def test_vendor_advanced_revenue_api_authorization(client, analytics_test_data):
    """
    Verifies GET /api/v1/analytics/vendor/revenue/advanced:
    - Approved Vendor: 200 OK
    - Customer: 403 Forbidden
    - Anonymous: 401 Unauthorized
    """
    vendor_token = create_access_token(subject=str(analytics_test_data["vendor_a_user"].id), role=UserRole.VENDOR.value)
    cust_token = create_access_token(subject=str(analytics_test_data["customer_user"].id), role=UserRole.CUSTOMER.value)

    # Approved Vendor -> 200
    res = client.get("/api/v1/analytics/vendor/revenue/advanced", headers={"Authorization": f"Bearer {vendor_token}"})
    assert res.status_code == 200
    data = res.json()
    assert data["summary"]["net_revenue"] == "1150.00"

    # Customer -> 403
    res_c = client.get("/api/v1/analytics/vendor/revenue/advanced", headers={"Authorization": f"Bearer {cust_token}"})
    assert res_c.status_code == 403

    # Anonymous -> 401
    res_anon = client.get("/api/v1/analytics/vendor/revenue/advanced")
    assert res_anon.status_code == 401


def test_admin_benchmarks_api(client, analytics_test_data):
    """
    Verifies GET /api/v1/analytics/admin/benchmarks:
    - Admin: 200 OK
    - Vendor: 403 Forbidden
    """
    admin_token = create_access_token(subject=str(analytics_test_data["admin"].id), role=UserRole.ADMIN.value)
    vendor_token = create_access_token(subject=str(analytics_test_data["vendor_a_user"].id), role=UserRole.VENDOR.value)

    res = client.get("/api/v1/analytics/admin/benchmarks", headers={"Authorization": f"Bearer {admin_token}"})
    assert res.status_code == 200
    body = res.json()
    assert body["marketplace_summary"]["total_revenue"] == "1350.00"
    assert len(body["vendor_benchmarks"]) == 2

    # Vendor cannot access admin benchmarks
    res_v = client.get("/api/v1/analytics/admin/benchmarks", headers={"Authorization": f"Bearer {vendor_token}"})
    assert res_v.status_code == 403


def test_vendor_benchmarks_api_isolation(client, analytics_test_data):
    """
    Verifies GET /api/v1/analytics/vendor/benchmarks:
    - Approved Vendor: 200 OK with their own benchmark
    - Returns only vendor's own score
    """
    vendor_token = create_access_token(subject=str(analytics_test_data["vendor_b_user"].id), role=UserRole.VENDOR.value)

    res = client.get("/api/v1/analytics/vendor/benchmarks", headers={"Authorization": f"Bearer {vendor_token}"})
    assert res.status_code == 200
    body = res.json()
    assert body["vendor"]["store_name"] == "Store Beta"
    assert body["vendor"]["vendor_rank"] == 2
    assert "vendor_benchmarks" not in body  # Competitor list is not exposed to vendor


def test_compat_root_level_routes(client, analytics_test_data):
    """
    Verifies that root-level compatibility routes work identically to /api/v1:
    - /analytics/admin/benchmarks
    - /analytics/vendor/benchmarks
    """
    admin_token = create_access_token(subject=str(analytics_test_data["admin"].id), role=UserRole.ADMIN.value)
    vendor_token = create_access_token(subject=str(analytics_test_data["vendor_a_user"].id), role=UserRole.VENDOR.value)

    res_admin = client.get("/analytics/admin/benchmarks", headers={"Authorization": f"Bearer {admin_token}"})
    assert res_admin.status_code == 200

    res_vendor = client.get("/analytics/vendor/benchmarks", headers={"Authorization": f"Bearer {vendor_token}"})
    assert res_vendor.status_code == 200

    res_admin = client.get("/analytics/admin/benchmarks", headers={"Authorization": f"Bearer {admin_token}"})
    assert res_admin.status_code == 200

    res_vendor = client.get("/analytics/vendor/benchmarks", headers={"Authorization": f"Bearer {vendor_token}"})
    assert res_vendor.status_code == 200
