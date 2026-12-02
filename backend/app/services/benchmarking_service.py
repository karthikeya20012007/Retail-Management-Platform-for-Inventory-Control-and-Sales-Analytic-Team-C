import uuid
from datetime import date, datetime, timedelta
from decimal import Decimal
from typing import Dict, List, Optional
from sqlalchemy.orm import Session
from sqlalchemy import select, func, and_, desc

from backend.app.models.enums import OrderStatus, VendorStatus
from backend.app.models.order import Order, OrderItem
from backend.app.models.product import Product
from backend.app.models.category import Category
from backend.app.models.vendor import VendorProfile
from backend.app.schemas.benchmarking import (
    CategoryBenchmarkItem,
    VendorBenchmarkItem,
    MarketplaceBenchmarkSummary,
    AdminMarketplaceBenchmarkResponse,
    VendorBenchmarkResponse,
)


def get_marketplace_benchmarks(
    db: Session,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    category_id: Optional[uuid.UUID] = None,
    vendor_id: Optional[uuid.UUID] = None,
    category: Optional[str] = None,
) -> AdminMarketplaceBenchmarkResponse:
    """
    Marketplace-wide vendor benchmarking service.
    Aggregates realized performance across all approved vendors and computes competitive ranks,
    market shares, AOV benchmarks, and category-level rankings.
    """
    start_dt = datetime.combine(start_date, datetime.min.time()) if start_date else None
    end_dt = datetime.combine(end_date, datetime.max.time()) if end_date else None

    cat_name_filter = category.strip().lower() if category and category.strip() else None

    def _apply_category_filter(stmt):
        if category_id:
            stmt = stmt.where(Product.category_id == category_id)
        if cat_name_filter:
            stmt = stmt.outerjoin(Category, Product.category_id == Category.id).where(
                func.lower(func.coalesce(Category.name, Product.category)) == cat_name_filter
            )
        return stmt

    # 1. Total active approved vendors & catalog products
    total_active_vendors = (
        db.execute(
            select(func.count(VendorProfile.id)).where(VendorProfile.status == VendorStatus.APPROVED)
        ).scalar()
        or 0
    )

    prod_q = _apply_category_filter(
        select(func.count(Product.id)).where(Product.is_published.is_(True))
    )
    total_published_products = db.execute(prod_q).scalar() or 0

    # 2. Product counts per vendor
    prod_counts_stmt = _apply_category_filter(
        select(Product.vendor_id, func.count(Product.id)).where(Product.is_published.is_(True))
    )
    prod_counts_stmt = prod_counts_stmt.group_by(Product.vendor_id)
    vendor_prod_counts = {r[0]: int(r[1]) for r in db.execute(prod_counts_stmt).all()}

    # 3. Vendor Sales Subquery (COMPLETED orders only)
    sales_sub = (
        select(
            OrderItem.vendor_id,
            func.coalesce(func.sum(OrderItem.subtotal), 0).label("revenue"),
            func.count(func.distinct(OrderItem.order_id)).label("order_count"),
            func.coalesce(func.sum(OrderItem.quantity), 0).label("units_sold"),
        )
        .select_from(OrderItem)
        .join(Order, OrderItem.order_id == Order.id)
        .join(Product, OrderItem.product_id == Product.id)
        .where(Order.status == OrderStatus.COMPLETED)
    )
    if start_dt:
        sales_sub = sales_sub.where(Order.created_at >= start_dt)
    if end_dt:
        sales_sub = sales_sub.where(Order.created_at <= end_dt)
    sales_sub = _apply_category_filter(sales_sub)

    sales_sub = sales_sub.group_by(OrderItem.vendor_id).subquery()

    # 4. Query All Approved Vendors with Sales Attached
    v_stmt = (
        select(
            VendorProfile.id,
            VendorProfile.store_name,
            func.coalesce(sales_sub.c.revenue, 0).label("revenue"),
            func.coalesce(sales_sub.c.order_count, 0).label("order_count"),
            func.coalesce(sales_sub.c.units_sold, 0).label("units_sold"),
        )
        .select_from(VendorProfile)
        .outerjoin(sales_sub, sales_sub.c.vendor_id == VendorProfile.id)
        .where(VendorProfile.status == VendorStatus.APPROVED)
        .order_by(desc("revenue"), VendorProfile.store_name.asc())
    )
    vendor_rows = db.execute(v_stmt).all()

    # 5. Marketplace Totals (Distinct completed orders and platform-wide sums)
    mp_totals_stmt = (
        select(
            func.coalesce(func.sum(OrderItem.subtotal), 0).label("total_revenue"),
            func.count(func.distinct(Order.id)).label("total_orders"),
            func.coalesce(func.sum(OrderItem.quantity), 0).label("total_units"),
        )
        .select_from(OrderItem)
        .join(Order, OrderItem.order_id == Order.id)
        .join(Product, OrderItem.product_id == Product.id)
        .join(VendorProfile, OrderItem.vendor_id == VendorProfile.id)
        .where(
            Order.status == OrderStatus.COMPLETED,
            VendorProfile.status == VendorStatus.APPROVED,
        )
    )
    if start_dt:
        mp_totals_stmt = mp_totals_stmt.where(Order.created_at >= start_dt)
    if end_dt:
        mp_totals_stmt = mp_totals_stmt.where(Order.created_at <= end_dt)
    mp_totals_stmt = _apply_category_filter(mp_totals_stmt)

    mp_row = db.execute(mp_totals_stmt).one()
    mp_revenue = Decimal(str(mp_row[0])).quantize(Decimal("0.01"))
    mp_orders = int(mp_row[1])
    mp_units = int(mp_row[2])
    mp_aov = (mp_revenue / mp_orders).quantize(Decimal("0.01")) if mp_orders > 0 else Decimal("0.00")

    marketplace_summary = MarketplaceBenchmarkSummary(
        total_revenue=mp_revenue,
        total_order_count=mp_orders,
        total_units_sold=mp_units,
        average_order_value=mp_aov,
        active_vendors_count=total_active_vendors,
        total_products_count=total_published_products,
    )

    # 6. Category-level sales per vendor
    cat_sales_stmt = (
        select(
            OrderItem.vendor_id,
            func.coalesce(Category.name, Product.category).label("category_name"),
            func.coalesce(func.sum(OrderItem.subtotal), 0).label("cat_revenue"),
        )
        .select_from(OrderItem)
        .join(Order, OrderItem.order_id == Order.id)
        .join(Product, OrderItem.product_id == Product.id)
        .outerjoin(Category, Product.category_id == Category.id)
        .where(Order.status == OrderStatus.COMPLETED)
    )
    if start_dt:
        cat_sales_stmt = cat_sales_stmt.where(Order.created_at >= start_dt)
    if end_dt:
        cat_sales_stmt = cat_sales_stmt.where(Order.created_at <= end_dt)
    if category_id:
        cat_sales_stmt = cat_sales_stmt.where(Product.category_id == category_id)
    if cat_name_filter:
        cat_sales_stmt = cat_sales_stmt.where(
            func.lower(func.coalesce(Category.name, Product.category)) == cat_name_filter
        )

    cat_sales_stmt = cat_sales_stmt.group_by(
        OrderItem.vendor_id, func.coalesce(Category.name, Product.category)
    )
    cat_sales_rows = db.execute(cat_sales_stmt).all()

    # Organize category totals and ranks
    cat_totals: Dict[str, Decimal] = {}
    cat_vendor_revs: Dict[str, Dict[uuid.UUID, Decimal]] = {}
    for r in cat_sales_rows:
        v_id, c_name, c_rev_raw = r[0], r[1] or "Uncategorized", Decimal(str(r[2])).quantize(Decimal("0.01"))
        cat_totals[c_name] = cat_totals.get(c_name, Decimal("0.00")) + c_rev_raw
        if c_name not in cat_vendor_revs:
            cat_vendor_revs[c_name] = {}
        cat_vendor_revs[c_name][v_id] = c_rev_raw

    # Precalculate vendor rank inside each category
    cat_vendor_ranks: Dict[str, Dict[uuid.UUID, int]] = {}
    for c_name, v_dict in cat_vendor_revs.items():
        sorted_vendors = sorted(v_dict.items(), key=lambda x: x[1], reverse=True)
        cat_vendor_ranks[c_name] = {v_id: rank + 1 for rank, (v_id, _) in enumerate(sorted_vendors)}

    # 7. Build Vendor Benchmark Items with Rank & Percentile
    total_vendors_count = len(vendor_rows)
    vendor_benchmarks: List[VendorBenchmarkItem] = []

    for rank_idx, r in enumerate(vendor_rows):
        v_id = r[0]
        s_name = r[1]
        v_rev = Decimal(str(r[2])).quantize(Decimal("0.01"))
        v_orders = int(r[3])
        v_units = int(r[4])
        v_aov = (v_rev / v_orders).quantize(Decimal("0.01")) if v_orders > 0 else Decimal("0.00")
        v_prods = vendor_prod_counts.get(v_id, 0)

        rank = rank_idx + 1
        percentile = (
            Decimal(str(round(((total_vendors_count - rank + 1) / total_vendors_count) * 100, 2)))
            if total_vendors_count > 0
            else Decimal("100.00")
        )
        share = (
            (v_rev / mp_revenue * 100).quantize(Decimal("0.01"))
            if mp_revenue > Decimal("0")
            else Decimal("0.00")
        )

        # Category benchmarks for this vendor
        v_cat_benchmarks: List[CategoryBenchmarkItem] = []
        for c_name, v_dict in cat_vendor_revs.items():
            if v_id in v_dict:
                c_total = cat_totals[c_name]
                c_v_rev = v_dict[v_id]
                c_share = (
                    (c_v_rev / c_total * 100).quantize(Decimal("0.01"))
                    if c_total > Decimal("0")
                    else Decimal("0.00")
                )
                c_rank = cat_vendor_ranks[c_name].get(v_id, 1)
                c_v_count = len(v_dict)
                v_cat_benchmarks.append(
                    CategoryBenchmarkItem(
                        category=c_name,
                        vendor_category_revenue=c_v_rev,
                        category_total_revenue=c_total,
                        vendor_category_share=c_share,
                        vendor_category_rank=c_rank,
                        category_vendor_count=c_v_count,
                    )
                )

        item = VendorBenchmarkItem(
            vendor_id=v_id,
            store_name=s_name,
            vendor_revenue=v_rev,
            marketplace_revenue=mp_revenue,
            vendor_revenue_share=share,
            vendor_order_count=v_orders,
            marketplace_order_count=mp_orders,
            vendor_average_order_value=v_aov,
            marketplace_average_order_value=mp_aov,
            vendor_units_sold=v_units,
            marketplace_units_sold=mp_units,
            vendor_product_count=v_prods,
            vendor_rank=rank,
            vendor_percentile=percentile,
            category_benchmarks=v_cat_benchmarks,
        )
        vendor_benchmarks.append(item)

    if vendor_id:
        vendor_benchmarks = [b for b in vendor_benchmarks if b.vendor_id == vendor_id]

    return AdminMarketplaceBenchmarkResponse(
        marketplace_summary=marketplace_summary,
        vendor_benchmarks=vendor_benchmarks,
        start_date=start_date.isoformat() if start_date else None,
        end_date=end_date.isoformat() if end_date else None,
    )


def get_vendor_benchmark(
    db: Session,
    vendor_id: uuid.UUID,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    category: Optional[str] = None,
) -> VendorBenchmarkResponse:
    """
    Vendor-scoped marketplace benchmark.
    Calculates the vendor's position relative to platform averages without leaking
    individual competitor identities or financial amounts.
    """
    all_benchmarks_resp = get_marketplace_benchmarks(
        db=db,
        start_date=start_date,
        end_date=end_date,
        vendor_id=None,  # Need full marketplace to determine rank/percentile
        category=category,
    )

    target_vendor_item = None
    for item in all_benchmarks_resp.vendor_benchmarks:
        if item.vendor_id == vendor_id:
            target_vendor_item = item
            break

    if not target_vendor_item:
        # Vendor has 0 sales or profile not in approved rows
        vendor_profile = db.execute(
            select(VendorProfile).where(VendorProfile.id == vendor_id)
        ).scalar_one_or_none()
        store_name = vendor_profile.store_name if vendor_profile else "My Store"
        target_vendor_item = VendorBenchmarkItem(
            vendor_id=vendor_id,
            store_name=store_name,
            vendor_revenue=Decimal("0.00"),
            marketplace_revenue=all_benchmarks_resp.marketplace_summary.total_revenue,
            vendor_revenue_share=Decimal("0.00"),
            vendor_order_count=0,
            marketplace_order_count=all_benchmarks_resp.marketplace_summary.total_order_count,
            vendor_average_order_value=Decimal("0.00"),
            marketplace_average_order_value=all_benchmarks_resp.marketplace_summary.average_order_value,
            vendor_units_sold=0,
            marketplace_units_sold=all_benchmarks_resp.marketplace_summary.total_units_sold,
            vendor_product_count=0,
            vendor_rank=len(all_benchmarks_resp.vendor_benchmarks) + 1,
            vendor_percentile=Decimal("0.00"),
            category_benchmarks=[],
        )

    return VendorBenchmarkResponse(
        vendor=target_vendor_item,
        marketplace_summary=all_benchmarks_resp.marketplace_summary,
        start_date=start_date.isoformat() if start_date else None,
        end_date=end_date.isoformat() if end_date else None,
    )
