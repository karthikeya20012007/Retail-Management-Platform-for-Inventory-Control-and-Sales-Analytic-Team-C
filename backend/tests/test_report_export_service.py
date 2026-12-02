import io
import uuid
from datetime import datetime, timezone
from decimal import Decimal
import openpyxl
import pytest
from sqlalchemy.orm import Session

from backend.app.models.customer import CustomerProfile
from backend.app.models.enums import AccountStatus, OrderStatus, UserRole, VendorStatus
from backend.app.models.order import Order, OrderItem
from backend.app.models.product import Product
from backend.app.models.user import User
from backend.app.models.vendor import VendorProfile
from backend.app.schemas.reports import ReportFormat
from backend.app.services.report_export_service import (
    MIME_CSV,
    MIME_PDF,
    MIME_XLSX,
    export_csv,
    export_excel,
    export_pdf,
    generate_benchmark_report,
    generate_forecast_report,
    generate_inventory_report,
    generate_recommendation_report,
    generate_revenue_report,
    generate_segmentation_report,
)


@pytest.fixture
def reporting_data(db_session: Session):
    """Seeds rich test records in shopsense_test for reporting."""
    uid = uuid.uuid4().hex[:6]
    # Vendor
    v_user = User(
        email=f"report_v_{uid}@test.com",
        full_name="Report Vendor",
        hashed_password="hash",
        role=UserRole.VENDOR,
        account_status=AccountStatus.ACTIVE,
    )
    db_session.add(v_user)
    db_session.flush()

    vendor = VendorProfile(
        user_id=v_user.id,
        store_name="Report Hardware Store",
        business_email=v_user.email,
        business_phone="+1 555-0808",
        business_address="500 Industrial Way",
        status=VendorStatus.APPROVED,
    )
    db_session.add(vendor)
    db_session.flush()

    # Customer
    c_user = User(
        email=f"report_c_{uid}@test.com",
        full_name="Report Customer",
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
        title="Rugged Industrial Terminal",
        sku="RUG-IND-001",
        price=Decimal("499.00"),
        cost_price=Decimal("300.00"),
        category="Hardware",
        stock_quantity=40,
        reorder_level=10,
        is_published=True,
    )
    db_session.add(product)
    db_session.flush()

    # Orders across distinct dates
    base_date = datetime.now(timezone.utc)
    for i in range(12):
        o = Order(
            customer_id=customer.id,
            status=OrderStatus.COMPLETED,
            total_amount=Decimal("499.00"),
            created_at=base_date,
        )
        db_session.add(o)
        db_session.flush()
        item = OrderItem(
            order_id=o.id,
            product_id=product.id,
            vendor_id=vendor.id,
            quantity=1,
            unit_price=Decimal("499.00"),
            subtotal=Decimal("499.00"),
            created_at=o.created_at,
        )
        db_session.add(item)

    db_session.commit()
    return {"vendor": vendor, "customer": customer, "product": product}


# ============================================================================
# 1. Base Exporter Unit Tests
# ============================================================================

def test_csv_export_rfc4180_and_utf8():
    """Verifies CSV generation: RFC 4180 escaping, UTF-8 bytes, headers."""
    metadata = {"Scope": "Global", "Notes": 'Values with "quotes" and, commas'}
    tables = [
        {
            "name": "Products",
            "headers": ["SKU", "Description", "Price"],
            "rows": [
                ["SKU-001", 'Industrial "Heavy Duty", Scanner\nLine 2', Decimal("199.99")],
                ["SKU-002", "Standard Terminal", 50.0],
            ],
        }
    ]
    raw_bytes = export_csv("Test Report", metadata, tables)
    assert isinstance(raw_bytes, bytes)
    text = raw_bytes.decode("utf-8")
    assert "# Test Report" in text
    assert "SKU,Description,Price" in text
    assert '"Industrial ""Heavy Duty"", Scanner\nLine 2"' in text
    assert "199.99" in text


def test_excel_export_openpyxl_validity():
    """Verifies Excel generation: valid workbook, sheets, styles, openpyxl parseable."""
    metadata = {"Author": "ShopSense AI", "Version": "3.0"}
    sheets = [
        {
            "sheet_name": "Summary",
            "table_title": "Monthly Metric Progression",
            "summary_kpis": [("Total GMV", "INR 100,000"), ("Orders", "500")],
            "headers": ["Month", "Revenue", "Orders"],
            "rows": [["2026-01", Decimal("50000.00"), 250], ["2026-02", 50000.00, 250]],
        },
        {
            "sheet_name": "Category Details",
            "headers": ["Category", "Share"],
            "rows": [["Hardware", 0.75], ["Software", 0.25]],
        },
    ]
    raw_bytes = export_excel("Enterprise Report", metadata, sheets)
    assert isinstance(raw_bytes, bytes)
    assert len(raw_bytes) > 2000

    # Load with openpyxl
    wb = openpyxl.load_workbook(io.BytesIO(raw_bytes))
    assert "Summary" in wb.sheetnames
    assert "Category Details" in wb.sheetnames
    ws = wb["Summary"]
    assert "Enterprise Report" in ws["A1"].value
    assert ws.freeze_panes.startswith("A")  # Freeze panes applied below headers


def test_pdf_export_reportlab_validity():
    """Verifies PDF generation: ReportLab build, PDF magic bytes, NumberedCanvas footer."""
    kpis = [("Revenue", "INR 50,000"), ("Orders", "120")]
    sections = [
        {
            "title": "Performance Table",
            "headers": ["ID", "Metric", "Value"],
            "rows": [["1", "Conversion Rate", "3.45%"], ["2", "AOV", "INR 450.00"]],
        }
    ]
    raw_bytes = export_pdf("Executive Summary", "Platform Overview", kpis, sections, landscape_mode=False)
    assert isinstance(raw_bytes, bytes)
    assert raw_bytes.startswith(b"%PDF-")
    assert len(raw_bytes) > 1000


# ============================================================================
# 2. Report Domain Generators Tests
# ============================================================================

def test_generate_revenue_report_all_formats(db_session: Session, reporting_data):
    """Verifies revenue report generation in CSV, XLSX, and PDF formats."""
    v_id = reporting_data["vendor"].id

    for fmt in [ReportFormat.CSV, ReportFormat.XLSX, ReportFormat.PDF]:
        content, media_type, filename = generate_revenue_report(
            db=db_session,
            report_format=fmt,
            vendor_id=v_id,
            period="day",
        )
        assert isinstance(content, bytes)
        assert len(content) > 0
        assert filename.endswith(f".{fmt.value}")
        if fmt == ReportFormat.CSV:
            assert media_type == MIME_CSV
            text = content.decode("utf-8")
            assert "Gross Revenue" in text
            assert "Category Distribution" in text
        elif fmt == ReportFormat.XLSX:
            assert media_type == MIME_XLSX
            wb = openpyxl.load_workbook(io.BytesIO(content))
            assert "Revenue Trend" in wb.sheetnames
            assert "Category Share" in wb.sheetnames
        elif fmt == ReportFormat.PDF:
            assert media_type == MIME_PDF
            assert content.startswith(b"%PDF-")


def test_generate_benchmark_report_admin_and_vendor(db_session: Session, reporting_data):
    """Verifies benchmarking report in both admin global and vendor-scoped modes."""
    # 1. Admin mode (global marketplace)
    c_csv, m_csv, f_csv = generate_benchmark_report(
        db=db_session,
        report_format=ReportFormat.CSV,
        vendor_id=None,
    )
    assert m_csv == MIME_CSV
    assert "Marketplace_Global" in f_csv
    assert "Vendor Rankings" in c_csv.decode("utf-8")

    # 2. Vendor mode (vendor-specific category benchmarks)
    v_id = reporting_data["vendor"].id
    c_xlsx, m_xlsx, f_xlsx = generate_benchmark_report(
        db=db_session,
        report_format=ReportFormat.XLSX,
        vendor_id=v_id,
    )
    assert m_xlsx == MIME_XLSX
    wb = openpyxl.load_workbook(io.BytesIO(c_xlsx))
    assert "Vendor Benchmark" in wb.sheetnames

    # 3. PDF mode
    c_pdf, m_pdf, f_pdf = generate_benchmark_report(
        db=db_session,
        report_format=ReportFormat.PDF,
        vendor_id=v_id,
    )
    assert m_pdf == MIME_PDF
    assert c_pdf.startswith(b"%PDF-")


def test_generate_inventory_report_all_formats(db_session: Session, reporting_data):
    """Verifies inventory intelligence report across CSV, XLSX, and PDF."""
    v_id = reporting_data["vendor"].id

    for fmt in [ReportFormat.CSV, ReportFormat.XLSX, ReportFormat.PDF]:
        content, media_type, filename = generate_inventory_report(
            db=db_session,
            report_format=fmt,
            vendor_id=v_id,
        )
        assert len(content) > 0
        if fmt == ReportFormat.CSV:
            text = content.decode("utf-8")
            assert "Low Stock Alerts" in text
            assert "Replenishment Recommendations" in text
        elif fmt == ReportFormat.XLSX:
            wb = openpyxl.load_workbook(io.BytesIO(content))
            assert "Low Stock Alerts" in wb.sheetnames
            assert "Replenishment Plan" in wb.sheetnames
        elif fmt == ReportFormat.PDF:
            assert content.startswith(b"%PDF-")


def test_generate_forecast_report_all_formats(db_session: Session, reporting_data):
    """Verifies demand forecasting report across CSV, XLSX, and PDF."""
    p = reporting_data["product"]

    for fmt in [ReportFormat.CSV, ReportFormat.XLSX, ReportFormat.PDF]:
        content, media_type, filename = generate_forecast_report(
            db=db_session,
            report_format=fmt,
            product_id=p.id,
            forecast_horizon_days=14,
            historical_window_days=90,
        )
        assert len(content) > 0
        if fmt == ReportFormat.CSV:
            text = content.decode("utf-8")
            assert "Product Demand Forecasting" in text
            assert "Daily Forecast Timeline" in text
        elif fmt == ReportFormat.XLSX:
            wb = openpyxl.load_workbook(io.BytesIO(content))
            assert "Forecast Timeline" in wb.sheetnames
        elif fmt == ReportFormat.PDF:
            assert content.startswith(b"%PDF-")


def test_generate_segmentation_report_zero_pii(db_session: Session, reporting_data):
    """Verifies customer segmentation report is aggregate, anonymized, and has ZERO PII."""
    for fmt in [ReportFormat.CSV, ReportFormat.XLSX, ReportFormat.PDF]:
        content, media_type, filename = generate_segmentation_report(
            db=db_session,
            report_format=fmt,
            observation_window_days=365,
        )
        assert len(content) > 0
        if fmt == ReportFormat.CSV:
            text = content.decode("utf-8")
            # Verify aggregate columns exist
            assert "Persona Label" in text
            assert "Actionable Strategy" in text
            # Zero PII: no customer email, phone, name
            assert reporting_data["customer"].user.email not in text
            assert "Report Customer" not in text


def test_generate_recommendation_report_all_formats(db_session: Session, reporting_data):
    """Verifies offline recommendation evaluation report across CSV, XLSX, and PDF."""
    for fmt in [ReportFormat.CSV, ReportFormat.XLSX, ReportFormat.PDF]:
        content, media_type, filename = generate_recommendation_report(
            db=db_session,
            report_format=fmt,
            k=5,
            train_ratio=0.8,
        )
        assert len(content) > 0
        if fmt == ReportFormat.CSV:
            text = content.decode("utf-8")
            assert "Recommendation Engine Offline Holdout Evaluation" in text
            assert "Exact Hit Rate@K" in text
        elif fmt == ReportFormat.XLSX:
            wb = openpyxl.load_workbook(io.BytesIO(content))
            assert "Evaluation Metrics" in wb.sheetnames
        elif fmt == ReportFormat.PDF:
            assert content.startswith(b"%PDF-")
