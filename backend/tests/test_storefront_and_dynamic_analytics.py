from datetime import datetime, timedelta, timezone
from decimal import Decimal
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.security import create_access_token, get_password_hash
from backend.app.main import app
from backend.app.models.customer import CustomerProfile
from backend.app.models.enums import AccountStatus, OrderStatus, UserRole, VendorStatus
from backend.app.models.order import Order, OrderItem
from backend.app.models.product import Product
from backend.app.models.user import User
from backend.app.models.vendor import VendorProfile


@pytest.fixture
def dynamic_analytics_env(db_session: Session):
    admin = User(
        email="dyn_admin@test.shopsense.in",
        full_name="Dynamic Admin",
        hashed_password=get_password_hash("Pass123!"),
        role=UserRole.ADMIN,
        account_status=AccountStatus.ACTIVE,
    )
    v1_user = User(
        email="dyn_v1@test.shopsense.in",
        full_name="Vendor One",
        hashed_password=get_password_hash("Pass123!"),
        role=UserRole.VENDOR,
        account_status=AccountStatus.ACTIVE,
    )
    v2_user = User(
        email="dyn_v2@test.shopsense.in",
        full_name="Vendor Two",
        hashed_password=get_password_hash("Pass123!"),
        role=UserRole.VENDOR,
        account_status=AccountStatus.ACTIVE,
    )
    c1_user = User(
        email="dyn_c1@test.shopsense.in",
        full_name="Customer One",
        hashed_password=get_password_hash("Pass123!"),
        role=UserRole.CUSTOMER,
        account_status=AccountStatus.ACTIVE,
    )
    c2_user = User(
        email="dyn_c2@test.shopsense.in",
        full_name="Customer Two",
        hashed_password=get_password_hash("Pass123!"),
        role=UserRole.CUSTOMER,
        account_status=AccountStatus.ACTIVE,
    )
    c3_user = User(
        email="dyn_c3@test.shopsense.in",
        full_name="Customer Three",
        hashed_password=get_password_hash("Pass123!"),
        role=UserRole.CUSTOMER,
        account_status=AccountStatus.ACTIVE,
    )
    db_session.add_all([admin, v1_user, v2_user, c1_user, c2_user, c3_user])
    db_session.flush()

    v1 = VendorProfile(user_id=v1_user.id, store_name="Alpha Scanners", status=VendorStatus.APPROVED)
    v2 = VendorProfile(user_id=v2_user.id, store_name="Beta RFID Systems", status=VendorStatus.APPROVED)
    c1 = CustomerProfile(user_id=c1_user.id)
    c2 = CustomerProfile(user_id=c2_user.id)
    c3 = CustomerProfile(user_id=c3_user.id)
    db_session.add_all([v1, v2, c1, c2, c3])
    db_session.flush()

    p1 = Product(
        vendor_id=v1.id,
        title="Alpha Handheld Scanner",
        category="Barcode & QR Scanners",
        sku="DYN-001",
        price=Decimal("10000.00"),
        stock_quantity=0,
        reorder_level=15,
        is_published=True,
    )
    p2 = Product(
        vendor_id=v1.id,
        title="Alpha Thermal Printer",
        category="Cash Drawers & Receipt Printers",
        sku="DYN-002",
        price=Decimal("15000.00"),
        stock_quantity=5,
        reorder_level=15,
        is_published=True,
    )
    p3 = Product(
        vendor_id=v2.id,
        title="Beta RFID Gate",
        category="RFID Tags & Smart Readers",
        sku="DYN-003",
        price=Decimal("40000.00"),
        stock_quantity=50,
        reorder_level=15,
        is_published=True,
    )
    db_session.add_all([p1, p2, p3])
    db_session.flush()

    now = datetime.now(timezone.utc)
    o_recent = Order(
        customer_id=c1.id,
        status=OrderStatus.COMPLETED,
        total_amount=Decimal("20000.00"),
        created_at=now - timedelta(days=2),
        updated_at=now - timedelta(days=2),
        items=[
            OrderItem(
                product_id=p1.id,
                vendor_id=v1.id,
                quantity=2,
                unit_price=Decimal("10000.00"),
                subtotal=Decimal("20000.00"),
            )
        ],
    )
    o_older_1 = Order(
        customer_id=c1.id,
        status=OrderStatus.COMPLETED,
        total_amount=Decimal("40000.00"),
        created_at=now - timedelta(days=45),
        updated_at=now - timedelta(days=45),
        items=[
            OrderItem(
                product_id=p3.id,
                vendor_id=v2.id,
                quantity=1,
                unit_price=Decimal("40000.00"),
                subtotal=Decimal("40000.00"),
            )
        ],
    )
    o_older_2 = Order(
        customer_id=c2.id,
        status=OrderStatus.COMPLETED,
        total_amount=Decimal("30000.00"),
        created_at=now - timedelta(days=20),
        updated_at=now - timedelta(days=20),
        items=[
            OrderItem(
                product_id=p2.id,
                vendor_id=v1.id,
                quantity=2,
                unit_price=Decimal("15000.00"),
                subtotal=Decimal("30000.00"),
            )
        ],
    )
    o_older_3 = Order(
        customer_id=c3.id,
        status=OrderStatus.COMPLETED,
        total_amount=Decimal("15000.00"),
        created_at=now - timedelta(days=30),
        updated_at=now - timedelta(days=30),
        items=[
            OrderItem(
                product_id=p2.id,
                vendor_id=v1.id,
                quantity=1,
                unit_price=Decimal("15000.00"),
                subtotal=Decimal("15000.00"),
            )
        ],
    )
    db_session.add_all([o_recent, o_older_1, o_older_2, o_older_3])
    db_session.commit()

    def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    client = TestClient(app)

    admin_tok = create_access_token(str(admin.id), "ADMIN")
    v1_tok = create_access_token(str(v1_user.id), "VENDOR")
    v2_tok = create_access_token(str(v2_user.id), "VENDOR")
    cust_tok = create_access_token(str(c1_user.id), "CUSTOMER")

    yield {
        "client": client,
        "admin_headers": {"Authorization": f"Bearer {admin_tok}"},
        "v1_headers": {"Authorization": f"Bearer {v1_tok}"},
        "v2_headers": {"Authorization": f"Bearer {v2_tok}"},
        "cust_headers": {"Authorization": f"Bearer {cust_tok}"},
        "v1": v1,
        "v2": v2,
        "p1": p1,
        "p3": p3,
    }
    app.dependency_overrides.clear()


def test_public_storefront_summary_exposes_real_counts_and_zero_private_financials(dynamic_analytics_env):
    client = dynamic_analytics_env["client"]
    resp = client.get("/api/v1/products/storefront-summary")
    assert resp.status_code == 200
    data = resp.json()
    assert data["published_products_count"] == 3
    assert data["approved_vendors_count"] == 2
    assert len(data["category_counts"]) == 3
    assert len(data["featured_vendors"]) == 2
    vendor_payload = str(data["featured_vendors"])
    assert "revenue" not in vendor_payload.lower()
    assert "email" not in vendor_payload.lower()


def test_dynamic_revenue_filters_change_api_results(dynamic_analytics_env):
    client = dynamic_analytics_env["client"]
    headers = dynamic_analytics_env["admin_headers"]
    today = datetime.now(timezone.utc).date()
    d7 = (today - timedelta(days=7)).isoformat()
    d60 = (today - timedelta(days=60)).isoformat()
    end = today.isoformat()

    r_7d = client.get(f"/api/v1/analytics/admin/revenue/advanced?period=day&start_date={d7}&end_date={end}", headers=headers)
    r_60d = client.get(f"/api/v1/analytics/admin/revenue/advanced?period=day&start_date={d60}&end_date={end}", headers=headers)
    assert r_7d.status_code == 200 and r_60d.status_code == 200
    assert Decimal(str(r_7d.json()["summary"]["net_revenue"])) == Decimal("20000.00")
    assert Decimal(str(r_60d.json()["summary"]["net_revenue"])) == Decimal("105000.00")
    assert len(r_60d.json()["trend"]) == 4
    assert len(r_7d.json()["trend"]) == 1


def test_inventory_status_and_forecast_respond_dynamically(dynamic_analytics_env):
    client = dynamic_analytics_env["client"]
    headers = dynamic_analytics_env["admin_headers"]
    p1 = dynamic_analytics_env["p1"]
    p3 = dynamic_analytics_env["p3"]

    all_res = client.get("/api/v1/inventory/catalog-status", headers=headers).json()
    oos_res = client.get("/api/v1/inventory/catalog-status?status_filter=OUT_OF_STOCK", headers=headers).json()
    low_res = client.get("/api/v1/inventory/catalog-status?status_filter=LOW_STOCK", headers=headers).json()
    healthy_res = client.get("/api/v1/inventory/catalog-status?status_filter=HEALTHY", headers=headers).json()
    assert all_res["total"] == 3
    assert oos_res["total"] == 1
    assert low_res["total"] == 1
    assert healthy_res["total"] == 1

    f_p1_7 = client.get(f"/api/v1/inventory/forecast?product_id={p1.id}&forecast_horizon_days=7&historical_window_days=90", headers=headers).json()
    f_p1_30 = client.get(f"/api/v1/inventory/forecast?product_id={p1.id}&forecast_horizon_days=30&historical_window_days=90", headers=headers).json()
    f_p3_14 = client.get(f"/api/v1/inventory/forecast?product_id={p3.id}&forecast_horizon_days=14&historical_window_days=90", headers=headers).json()
    assert len(f_p1_7["daily_forecasts"]) == 7
    assert len(f_p1_30["daily_forecasts"]) == 30
    assert f_p1_7["product_id"] != f_p3_14["product_id"]
    assert f_p1_7["total_predicted_demand"] != f_p3_14["total_predicted_demand"]


def test_benchmarking_and_rbac_strict_vendor_isolation(dynamic_analytics_env):
    client = dynamic_analytics_env["client"]
    v1_headers = dynamic_analytics_env["v1_headers"]
    v2_headers = dynamic_analytics_env["v2_headers"]
    cust_headers = dynamic_analytics_env["cust_headers"]

    # Admin analytics must block vendor and customer callers
    assert client.get("/api/v1/analytics/admin/benchmarks", headers=v1_headers).status_code == 403
    assert client.get("/api/v1/analytics/admin/revenue/advanced", headers=cust_headers).status_code == 403
    assert client.get("/api/v1/customer-analytics/segments", headers=v1_headers).status_code == 403

    # Vendor A vs Vendor B see strictly their own scoped figures
    b1 = client.get("/api/v1/analytics/vendor/benchmarks", headers=v1_headers).json()
    b2 = client.get("/api/v1/analytics/vendor/benchmarks", headers=v2_headers).json()
    assert Decimal(str(b1["vendor"]["vendor_revenue"])) == Decimal("65000.00")
    assert Decimal(str(b2["vendor"]["vendor_revenue"])) == Decimal("40000.00")
    assert b1["vendor"]["store_name"] == "Alpha Scanners"
    assert b2["vendor"]["store_name"] == "Beta RFID Systems"


def test_dashboard_segmentation_and_recommendations_endpoints_originate_from_db(dynamic_analytics_env):
    client = dynamic_analytics_env["client"]
    headers = dynamic_analytics_env["admin_headers"]
    v1_headers = dynamic_analytics_env["v1_headers"]

    # Dashboard overview metrics match seeded test orders/products
    admin_ov = client.get("/api/v1/analytics/admin/overview", headers=headers)
    v1_ov = client.get("/api/v1/analytics/vendor/overview", headers=v1_headers)
    assert admin_ov.status_code == 200 and v1_ov.status_code == 200
    assert Decimal(str(admin_ov.json()["total_revenue"])) == Decimal("105000.00")
    assert Decimal(str(v1_ov.json()["recognized_revenue"])) == Decimal("65000.00")

    # Segmentation summary, clusters, and RFM list match real active buyers
    seg_sum = client.get("/api/v1/customer-analytics/summary?observation_window_days=365", headers=headers)
    clusters = client.get("/api/v1/customer-analytics/segments?observation_window_days=365", headers=headers)
    rfm = client.get("/api/v1/customer-analytics/rfm?observation_window_days=365", headers=headers)
    assert seg_sum.status_code == 200 and clusters.status_code == 200 and rfm.status_code == 200
    assert seg_sum.json()["active_purchasing_customers"] == 3
    assert Decimal(str(seg_sum.json()["total_recognized_spend"])) == Decimal("105000.00")
    assert clusters.json()["status"] == "SUCCESS"
    assert rfm.json()["total"] == 3
    assert all(item["segment_label"] for item in rfm.json()["items"])

    # Recommendation showcase & offline evaluation respond dynamically
    rec_pop = client.get("/api/v1/recommendations/preview?scenario=POPULAR&limit=3", headers=headers)
    rec_eval = client.get("/api/v1/recommendations/evaluation?k=5&train_ratio=0.8", headers=headers)
    assert rec_pop.status_code == 200 and rec_eval.status_code == 200
    assert len(rec_pop.json()["recommendations"]["items"]) == 3
    assert rec_eval.json()["k"] == 5

