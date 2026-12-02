import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import pytest
from sqlalchemy.orm import Session

from backend.app.core.security import get_password_hash, create_access_token
from backend.app.models.category import Category
from backend.app.models.customer import CustomerProfile
from backend.app.models.enums import AccountStatus, OrderStatus, StockMovementType, UserRole, VendorStatus
from backend.app.models.order import Order, OrderItem
from backend.app.models.product import Product
from backend.app.models.stock_movement import StockMovement
from backend.app.models.user import User
from backend.app.models.vendor import VendorProfile


@pytest.fixture
def performance_marketplace_dataset(db_session: Session):
    """
    Seeds a realistic multi-vendor marketplace dataset into shopsense_test for
    performance benchmarking and consistency verification.
    """
    # 1. Admin User
    admin = User(
        email="perf_admin@shopsense.internal",
        full_name="Performance Admin",
        hashed_password=get_password_hash("AdminSecret123!"),
        role=UserRole.ADMIN,
        account_status=AccountStatus.ACTIVE,
    )
    db_session.add(admin)

    # 2. Vendors
    vendor_a_user = User(
        email="perf_vendor_a@shopsense.internal",
        full_name="Alpha Vendor Owner",
        hashed_password=get_password_hash("VendorPass123!"),
        role=UserRole.VENDOR,
        account_status=AccountStatus.ACTIVE,
    )
    db_session.add(vendor_a_user)
    db_session.flush()

    vendor_a = VendorProfile(
        user_id=vendor_a_user.id,
        store_name="Alpha Retail Systems",
        business_email="alpha@retail.com",
        business_phone="+1 555-0101",
        business_address="100 Enterprise Way",
        business_description="Enterprise POS and barcode systems",
        status=VendorStatus.APPROVED,
    )
    db_session.add(vendor_a)

    vendor_b_user = User(
        email="perf_vendor_b@shopsense.internal",
        full_name="Beta Vendor Owner",
        hashed_password=get_password_hash("VendorPass123!"),
        role=UserRole.VENDOR,
        account_status=AccountStatus.ACTIVE,
    )
    db_session.add(vendor_b_user)
    db_session.flush()

    vendor_b = VendorProfile(
        user_id=vendor_b_user.id,
        store_name="Beta Hardware Group",
        business_email="beta@hardware.com",
        business_phone="+1 555-0102",
        business_address="200 Logistics Blvd",
        business_description="Receipt printers and scales",
        status=VendorStatus.APPROVED,
    )
    db_session.add(vendor_b)

    # Pending Vendor
    vendor_pending_user = User(
        email="perf_vendor_pending@shopsense.internal",
        full_name="Pending Vendor",
        hashed_password=get_password_hash("VendorPass123!"),
        role=UserRole.VENDOR,
        account_status=AccountStatus.ACTIVE,
    )
    db_session.add(vendor_pending_user)
    db_session.flush()

    vendor_pending = VendorProfile(
        user_id=vendor_pending_user.id,
        store_name="Pending Store Corp",
        business_email="pending@corp.com",
        business_phone="+1 555-0103",
        business_address="300 Waiting Ave",
        status=VendorStatus.PENDING,
    )
    db_session.add(vendor_pending)

    # 3. Categories
    cat_pos = Category(name="POS Terminals", slug="pos-terminals", description="Point of sale hardware")
    cat_scanner = Category(name="Barcode Scanners", slug="barcode-scanners", description="Optical handheld scanners")
    cat_printer = Category(name="Receipt Printers", slug="receipt-printers", description="Thermal receipt printers")
    cat_scale = Category(name="Digital Scales", slug="digital-scales", description="Commercial weighing scales")
    db_session.add_all([cat_pos, cat_scanner, cat_printer, cat_scale])
    db_session.flush()

    # 4. Products (Vendor A: 4 products, Vendor B: 4 products)
    products_a = [
        Product(
            vendor_id=vendor_a.id,
            category="POS Terminals",
            category_id=cat_pos.id,
            title="Apex POS Terminal Pro",
            description="High-speed quad-core POS terminal with touch display",
            sku="APEX-POS-01",
            price=Decimal("1200.00"),
            cost_price=Decimal("700.00"),
            stock_quantity=45,
            reorder_level=20,
            safety_stock=10,
            lead_time_days=7,
            is_published=True,
        ),
        Product(
            vendor_id=vendor_a.id,
            category="POS Terminals",
            category_id=cat_pos.id,
            title="Compact Touchstation 10X",
            description="Sleek 10-inch retail touchstation for counters",
            sku="COMP-TOUCH-02",
            price=Decimal("850.00"),
            cost_price=Decimal("500.00"),
            stock_quantity=15,  # low stock
            reorder_level=25,
            safety_stock=10,
            lead_time_days=5,
            is_published=True,
        ),
        Product(
            vendor_id=vendor_a.id,
            category="Barcode Scanners",
            category_id=cat_scanner.id,
            title="OmniScan 2D Imager",
            description="Omnidirectional 2D barcode imager scanner",
            sku="OMNI-SCAN-03",
            price=Decimal("250.00"),
            cost_price=Decimal("120.00"),
            stock_quantity=80,
            reorder_level=30,
            safety_stock=15,
            lead_time_days=4,
            is_published=True,
        ),
        Product(
            vendor_id=vendor_a.id,
            category="Barcode Scanners",
            category_id=cat_scanner.id,
            title="Rugged Wireless Scanner",
            description="Industrial drop-resistant Bluetooth scanner",
            sku="RUG-SCAN-04",
            price=Decimal("380.00"),
            cost_price=Decimal("200.00"),
            stock_quantity=5,  # critically low
            reorder_level=15,
            safety_stock=8,
            lead_time_days=6,
            is_published=True,
        ),
    ]

    products_b = [
        Product(
            vendor_id=vendor_b.id,
            category="Receipt Printers",
            category_id=cat_printer.id,
            title="Thermal Receipt Master 80mm",
            description="Fast 250mm/s thermal receipt printer",
            sku="THRM-REC-05",
            price=Decimal("180.00"),
            cost_price=Decimal("90.00"),
            stock_quantity=110,
            reorder_level=40,
            safety_stock=20,
            lead_time_days=3,
            is_published=True,
        ),
        Product(
            vendor_id=vendor_b.id,
            category="Receipt Printers",
            category_id=cat_printer.id,
            title="Impact Kitchen Printer K2",
            description="Two-color impact ribbon printer for kitchens",
            sku="IMP-KITCH-06",
            price=Decimal("220.00"),
            cost_price=Decimal("110.00"),
            stock_quantity=35,
            reorder_level=20,
            safety_stock=10,
            lead_time_days=5,
            is_published=True,
        ),
        Product(
            vendor_id=vendor_b.id,
            category="Digital Scales",
            category_id=cat_scale.id,
            title="Precision Retail Scale 15kg",
            description="NTEP-certified dual-interval price computing scale",
            sku="PREC-SCALE-07",
            price=Decimal("340.00"),
            cost_price=Decimal("170.00"),
            stock_quantity=8,  # low stock
            reorder_level=15,
            safety_stock=5,
            lead_time_days=7,
            is_published=True,
        ),
        Product(
            vendor_id=vendor_b.id,
            category="Digital Scales",
            category_id=cat_scale.id,
            title="Heavy Duty Platform Scale",
            description="150kg stainless steel industrial bench scale",
            sku="HD-PLAT-08",
            price=Decimal("650.00"),
            cost_price=Decimal("350.00"),
            stock_quantity=22,
            reorder_level=10,
            safety_stock=5,
            lead_time_days=10,
            is_published=True,
        ),
    ]
    all_products = products_a + products_b
    db_session.add_all(all_products)
    db_session.flush()

    # 5. Customers
    customers = []
    for i in range(1, 6):
        c_user = User(
            email=f"perf_customer_{i}@shopsense.internal",
            full_name=f"Customer {i} Test",
            hashed_password=get_password_hash("CustPass123!"),
            role=UserRole.CUSTOMER,
            account_status=AccountStatus.ACTIVE,
        )
        db_session.add(c_user)
        db_session.flush()

        c_prof = CustomerProfile(
            user_id=c_user.id,
            shipping_address=f"{i*100} Customer Way",
            phone_number=f"+1 555-020{i}",
        )
        db_session.add(c_prof)
        customers.append((c_user, c_prof))
    db_session.flush()

    # 6. Orders across 60 days
    now = datetime.now(timezone.utc)
    orders_data = [
        # Customer 1: Champion (multiple orders, high value)
        (customers[0][1].id, [(all_products[0], 2), (all_products[2], 3)], now - timedelta(days=5), OrderStatus.COMPLETED),
        (customers[0][1].id, [(all_products[1], 1), (all_products[4], 4)], now - timedelta(days=20), OrderStatus.COMPLETED),
        # Customer 2: Loyal (moderate spend)
        (customers[1][1].id, [(all_products[2], 2), (all_products[4], 2)], now - timedelta(days=12), OrderStatus.COMPLETED),
        (customers[1][1].id, [(all_products[5], 2)], now - timedelta(days=35), OrderStatus.COMPLETED),
        # Customer 3: Recent single buyer
        (customers[2][1].id, [(all_products[0], 1), (all_products[6], 1)], now - timedelta(days=2), OrderStatus.COMPLETED),
        # Customer 4: At-risk (high spend, 55 days ago)
        (customers[3][1].id, [(all_products[0], 3), (all_products[7], 1)], now - timedelta(days=55), OrderStatus.COMPLETED),
        # Customer 5: Recent cancelled & refunded orders
        (customers[4][1].id, [(all_products[3], 1)], now - timedelta(days=8), OrderStatus.REFUNDED),
        (customers[4][1].id, [(all_products[1], 1)], now - timedelta(days=15), OrderStatus.CANCELLED),
    ]

    for cust_id, items, dt, status in orders_data:
        total = sum(p.price * qty for p, qty in items)

        order = Order(
            customer_id=cust_id,
            status=status,
            total_amount=total,
            created_at=dt,
            updated_at=dt,
        )
        db_session.add(order)
        db_session.flush()

        for prod, qty in items:
            item_total = prod.price * qty
            oi = OrderItem(
                order_id=order.id,
                product_id=prod.id,
                vendor_id=prod.vendor_id,
                quantity=qty,
                unit_price=prod.price,
                subtotal=item_total,
            )
            db_session.add(oi)

    # Stock movements
    for prod in all_products:
        sm = StockMovement(
            product_id=prod.id,
            movement_type=StockMovementType.PURCHASE_RESTOCK,
            change_quantity=prod.stock_quantity,
            previous_stock=0,
            new_stock=prod.stock_quantity,
            notes="INITIAL-SEED",
            created_at=now - timedelta(days=60),
        )
        db_session.add(sm)

    db_session.commit()

    db_session.commit()

    # Pre-generate tokens
    admin_token = create_access_token(subject=str(admin.id), role=admin.role.value)
    vendor_a_token = create_access_token(subject=str(vendor_a_user.id), role=vendor_a_user.role.value)
    vendor_b_token = create_access_token(subject=str(vendor_b_user.id), role=vendor_b_user.role.value)
    vendor_pending_token = create_access_token(subject=str(vendor_pending_user.id), role=vendor_pending_user.role.value)
    customer_token = create_access_token(subject=str(customers[0][0].id), role=customers[0][0].role.value)

    return {
        "admin": admin,
        "admin_headers": {"Authorization": f"Bearer {admin_token}"},
        "vendor_a": vendor_a,
        "vendor_a_user": vendor_a_user,
        "vendor_a_headers": {"Authorization": f"Bearer {vendor_a_token}"},
        "vendor_b": vendor_b,
        "vendor_b_user": vendor_b_user,
        "vendor_b_headers": {"Authorization": f"Bearer {vendor_b_token}"},
        "vendor_pending_headers": {"Authorization": f"Bearer {vendor_pending_token}"},
        "customer_headers": {"Authorization": f"Bearer {customer_token}"},
        "products": all_products,
        "customers": customers,
    }
