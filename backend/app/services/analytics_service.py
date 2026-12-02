import uuid
from datetime import date, datetime, timedelta
from decimal import Decimal
from typing import List, Optional
from sqlalchemy.orm import Session
from sqlalchemy import select, func, and_, desc, cast, Date, case

from backend.app.models.enums import OrderStatus, VendorStatus, REVENUE_RECOGNIZED_ORDER_STATUSES
from backend.app.models.order import Order, OrderItem
from backend.app.models.product import Product
from backend.app.models.category import Category
from backend.app.models.vendor import VendorProfile
from backend.app.schemas.analytics import (
    AdminOverviewMetrics,
    RevenueTrendPoint,
    VendorPerformanceItem,
    ProductPerformanceItem,
    CategoryPerformanceItem,
    AdminProductsAnalyticsResponse,
    VendorOverviewMetrics,
    VendorRevenueTrendPoint,
    RevenueSummaryMetrics,
    AdvancedRevenueTrendPoint,
    GrowthMetrics,
    CategoryRevenueShareItem,
    AdvancedRevenueAnalyticsResponse,
)


def get_admin_overview_metrics(db: Session) -> AdminOverviewMetrics:
    """Calculates high-level marketplace KPI metrics."""
    rev_stmt = (
        select(
            func.coalesce(func.sum(OrderItem.subtotal), 0),
            func.count(func.distinct(Order.id))
        )
        .select_from(Order)
        .join(OrderItem, OrderItem.order_id == Order.id)
        .where(Order.status.in_(REVENUE_RECOGNIZED_ORDER_STATUSES))
    )
    rev_row = db.execute(rev_stmt).one()
    total_revenue = Decimal(str(rev_row[0])).quantize(Decimal("0.01"))
    completed_orders = int(rev_row[1])

    total_orders = db.execute(select(func.count(Order.id))).scalar() or 0

    vendor_counts = db.execute(
        select(VendorProfile.status, func.count(VendorProfile.id))
        .group_by(VendorProfile.status)
    ).all()
    v_map = {row[0]: row[1] for row in vendor_counts}
    pending_v = v_map.get(VendorStatus.PENDING, 0)
    approved_v = v_map.get(VendorStatus.APPROVED, 0)
    rejected_v = v_map.get(VendorStatus.REJECTED, 0)
    total_v = pending_v + approved_v + rejected_v

    total_p = db.execute(select(func.count(Product.id))).scalar() or 0
    published_p = db.execute(
        select(func.count(Product.id)).where(Product.is_published.is_(True))
    ).scalar() or 0

    return AdminOverviewMetrics(
        total_revenue=total_revenue,
        completed_orders_count=completed_orders,
        total_orders_count=total_orders,
        total_vendors_count=total_v,
        approved_vendors_count=approved_v,
        pending_vendors_count=pending_v,
        rejected_vendors_count=rejected_v,
        total_products_count=total_p,
        published_products_count=published_p
    )


def get_admin_revenue_trend(
    db: Session,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None
) -> List[RevenueTrendPoint]:
    """Retrieves daily recognized revenue and order counts within date boundaries."""
    if not end_date:
        end_date = date.today()
    if not start_date:
        start_date = end_date - timedelta(days=30)

    start_dt = datetime.combine(start_date, datetime.min.time())
    end_dt = datetime.combine(end_date, datetime.max.time())

    day_col = cast(Order.created_at, Date).label("order_date")

    stmt = (
        select(
            day_col,
            func.coalesce(func.sum(OrderItem.subtotal), 0),
            func.count(func.distinct(Order.id))
        )
        .select_from(Order)
        .join(OrderItem, OrderItem.order_id == Order.id)
        .where(
            Order.status.in_(REVENUE_RECOGNIZED_ORDER_STATUSES),
            Order.created_at >= start_dt,
            Order.created_at <= end_dt
        )
        .group_by(day_col)
        .order_by(day_col.asc())
    )
    rows = db.execute(stmt).all()

    return [
        RevenueTrendPoint(
            date=str(row[0]),
            revenue=Decimal(str(row[1])).quantize(Decimal("0.01")),
            order_count=int(row[2])
        )
        for row in rows
    ]


def get_admin_vendor_performance(
    db: Session,
    limit: int = 10
) -> List[VendorPerformanceItem]:
    """Ranks vendors by total recognized revenue generated across completed orders."""
    stmt = (
        select(
            VendorProfile.id,
            VendorProfile.store_name,
            func.coalesce(func.sum(OrderItem.subtotal), 0).label("revenue"),
            func.coalesce(func.sum(OrderItem.quantity), 0).label("items_sold"),
            func.count(func.distinct(OrderItem.order_id)).label("order_count")
        )
        .select_from(VendorProfile)
        .join(OrderItem, OrderItem.vendor_id == VendorProfile.id)
        .join(Order, OrderItem.order_id == Order.id)
        .where(Order.status.in_(REVENUE_RECOGNIZED_ORDER_STATUSES))
        .group_by(VendorProfile.id, VendorProfile.store_name)
        .order_by(desc("revenue"))
        .limit(limit)
    )
    rows = db.execute(stmt).all()

    return [
        VendorPerformanceItem(
            vendor_id=row[0],
            store_name=row[1],
            revenue=Decimal(str(row[2])).quantize(Decimal("0.01")),
            items_sold=int(row[3]),
            order_count=int(row[4])
        )
        for row in rows
    ]


def get_admin_product_analytics(
    db: Session,
    limit: int = 10
) -> AdminProductsAnalyticsResponse:
    """Calculates top product performance and category breakdowns for completed orders."""
    p_stmt = (
        select(
            Product.id,
            Product.title,
            Product.category,
            func.coalesce(func.sum(OrderItem.quantity), 0).label("units_sold"),
            func.coalesce(func.sum(OrderItem.subtotal), 0).label("revenue")
        )
        .select_from(Product)
        .join(OrderItem, OrderItem.product_id == Product.id)
        .join(Order, OrderItem.order_id == Order.id)
        .where(Order.status.in_(REVENUE_RECOGNIZED_ORDER_STATUSES))
        .group_by(Product.id, Product.title, Product.category)
        .order_by(desc("revenue"))
        .limit(limit)
    )
    p_rows = db.execute(p_stmt).all()

    top_products = [
        ProductPerformanceItem(
            product_id=row[0],
            title=row[1],
            category=row[2],
            units_sold=int(row[3]),
            revenue=Decimal(str(row[4])).quantize(Decimal("0.01"))
        )
        for row in p_rows
    ]

    c_stmt = (
        select(
            Product.category,
            func.coalesce(func.sum(OrderItem.quantity), 0).label("units_sold"),
            func.coalesce(func.sum(OrderItem.subtotal), 0).label("revenue")
        )
        .select_from(Product)
        .join(OrderItem, OrderItem.product_id == Product.id)
        .join(Order, OrderItem.order_id == Order.id)
        .where(Order.status.in_(REVENUE_RECOGNIZED_ORDER_STATUSES))
        .group_by(Product.category)
        .order_by(desc("revenue"))
    )
    c_rows = db.execute(c_stmt).all()

    category_breakdown = [
        CategoryPerformanceItem(
            category=row[0],
            units_sold=int(row[1]),
            revenue=Decimal(str(row[2])).quantize(Decimal("0.01"))
        )
        for row in c_rows
    ]

    return AdminProductsAnalyticsResponse(
        top_products=top_products,
        category_breakdown=category_breakdown
    )


def get_vendor_overview_metrics(
    db: Session,
    vendor_id: uuid.UUID,
    store_name: str
) -> VendorOverviewMetrics:
    """Calculates vendor-scoped performance KPIs from completed orders."""
    rev_stmt = (
        select(
            func.coalesce(func.sum(OrderItem.subtotal), 0),
            func.count(func.distinct(OrderItem.order_id)),
            func.coalesce(func.sum(OrderItem.quantity), 0)
        )
        .select_from(OrderItem)
        .join(Order, OrderItem.order_id == Order.id)
        .where(
            OrderItem.vendor_id == vendor_id,
            Order.status.in_(REVENUE_RECOGNIZED_ORDER_STATUSES)
        )
    )
    rev_row = db.execute(rev_stmt).one()
    recognized_revenue = Decimal(str(rev_row[0])).quantize(Decimal("0.01"))
    completed_orders = int(rev_row[1])
    total_units_sold = int(rev_row[2])

    total_orders = db.execute(
        select(func.count(func.distinct(OrderItem.order_id)))
        .where(OrderItem.vendor_id == vendor_id)
    ).scalar() or 0

    total_p = db.execute(
        select(func.count(Product.id)).where(Product.vendor_id == vendor_id)
    ).scalar() or 0

    low_stock = db.execute(
        select(func.count(Product.id)).where(
            Product.vendor_id == vendor_id,
            Product.stock_quantity <= 5
        )
    ).scalar() or 0

    return VendorOverviewMetrics(
        vendor_id=vendor_id,
        store_name=store_name,
        recognized_revenue=recognized_revenue,
        completed_order_count=completed_orders,
        total_order_count=total_orders,
        total_products=total_p,
        low_stock_count=low_stock,
        total_units_sold=total_units_sold
    )


def get_vendor_revenue_trend(
    db: Session,
    vendor_id: uuid.UUID,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None
) -> List[VendorRevenueTrendPoint]:
    """Retrieves vendor-scoped daily revenue trend and units sold."""
    if not end_date:
        end_date = date.today()
    if not start_date:
        start_date = end_date - timedelta(days=30)

    start_dt = datetime.combine(start_date, datetime.min.time())
    end_dt = datetime.combine(end_date, datetime.max.time())

    day_col = cast(Order.created_at, Date).label("order_date")

    stmt = (
        select(
            day_col,
            func.coalesce(func.sum(OrderItem.subtotal), 0),
            func.coalesce(func.sum(OrderItem.quantity), 0)
        )
        .select_from(OrderItem)
        .join(Order, OrderItem.order_id == Order.id)
        .where(
            OrderItem.vendor_id == vendor_id,
            Order.status.in_(REVENUE_RECOGNIZED_ORDER_STATUSES),
            Order.created_at >= start_dt,
            Order.created_at <= end_dt
        )
        .group_by(day_col)
        .order_by(day_col.asc())
    )
    rows = db.execute(stmt).all()

    return [
        VendorRevenueTrendPoint(
            date=str(row[0]),
            revenue=Decimal(str(row[1])).quantize(Decimal("0.01")),
            units_sold=int(row[2])
        )
        for row in rows
    ]


def get_vendor_product_performance(
    db: Session,
    vendor_id: uuid.UUID
) -> List[ProductPerformanceItem]:
    """Detailed performance list of all products belonging to the authenticated vendor."""
    sales_sub = (
        select(
            OrderItem.product_id,
            func.coalesce(func.sum(OrderItem.quantity), 0).label("units_sold"),
            func.coalesce(func.sum(OrderItem.subtotal), 0).label("revenue")
        )
        .join(Order, OrderItem.order_id == Order.id)
        .where(
            OrderItem.vendor_id == vendor_id,
            Order.status.in_(REVENUE_RECOGNIZED_ORDER_STATUSES)
        )
        .group_by(OrderItem.product_id)
        .subquery()
    )

    stmt = (
        select(
            Product.id,
            Product.title,
            Product.category,
            Product.price,
            Product.stock_quantity,
            Product.is_published,
            func.coalesce(sales_sub.c.units_sold, 0).label("units_sold"),
            func.coalesce(sales_sub.c.revenue, 0).label("revenue")
        )
        .outerjoin(sales_sub, sales_sub.c.product_id == Product.id)
        .where(Product.vendor_id == vendor_id)
        .order_by(desc("revenue"), desc(Product.created_at))
    )
    rows = db.execute(stmt).all()

    return [
        ProductPerformanceItem(
            product_id=row[0],
            title=row[1],
            category=row[2],
            price=Decimal(str(row[3])).quantize(Decimal("0.01")),
            current_stock=int(row[4]),
            is_published=bool(row[5]),
            units_sold=int(row[6]),
            revenue=Decimal(str(row[7])).quantize(Decimal("0.01")),
            is_low_stock=bool(row[4] <= 5)
        )
        for row in rows
    ]


def get_advanced_revenue_analysis(
    db: Session,
    period: str = "day",
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    vendor_id: Optional[uuid.UUID] = None,
    category: Optional[str] = None,
    product_id: Optional[uuid.UUID] = None,
) -> AdvancedRevenueAnalyticsResponse:
    """
    Advanced revenue analytics and trend breakdown.

    Revenue Calculation Business Semantics:
    ---------------------------------------
    - gross_revenue: Total sales volume billed across completed and refunded orders.
    - net_revenue: Realized revenue strictly from completed orders (Order.status == COMPLETED).
      Refunded orders are treated as contra-revenue deductions. When no refunded orders exist
      in the requested period, net_revenue equals gross_revenue under the current schema.
    - order_count: Count of distinct completed orders generating realized revenue.
    - units_sold: Total item units sold in completed orders.
    - average_order_value (AOV): net_revenue / order_count (0.00 when order_count is 0).

    Growth Calculation:
    -------------------
    - mom_growth: Comparative percentage growth between current month and previous month.
      Formula: ((current_month - previous_month) / previous_month) * 100.
      Null if previous_month is 0 or unavailable to avoid infinite values.
    - yoy_growth: Comparative percentage growth against the same month in the prior year.
      Formula: ((current_month - prior_year_month) / prior_year_month) * 100.
      Null if prior_year_month is 0 or unavailable.

    Category Attribution:
    ---------------------
    Uses the hierarchical category relationship when available (Category.name via Product.category_id),
    falling back to Product.category (legacy field) so no products are silently dropped.
    """
    if period not in ("day", "week", "month"):
        raise ValueError(f"Invalid period '{period}'. Must be one of: 'day', 'week', 'month'.")

    if not end_date:
        end_date = date.today()
    if not start_date:
        if period == "day":
            start_date = end_date - timedelta(days=30)
        elif period == "week":
            start_date = end_date - timedelta(days=84)
        else:
            start_date = end_date - timedelta(days=365)

    start_dt = datetime.combine(start_date, datetime.min.time())
    end_dt = datetime.combine(end_date, datetime.max.time())

    # 1. Summary Metrics
    summary_stmt = (
        select(
            func.coalesce(
                func.sum(
                    case(
                        (Order.status.in_([OrderStatus.COMPLETED, OrderStatus.REFUNDED]), OrderItem.subtotal),
                        else_=0,
                    )
                ),
                0,
            ).label("gross_revenue"),
            func.coalesce(
                func.sum(
                    case(
                        (Order.status == OrderStatus.COMPLETED, OrderItem.subtotal),
                        else_=0,
                    )
                ),
                0,
            ).label("net_revenue"),
            func.count(
                func.distinct(
                    case(
                        (Order.status == OrderStatus.COMPLETED, Order.id),
                        else_=None,
                    )
                )
            ).label("order_count"),
            func.coalesce(
                func.sum(
                    case(
                        (Order.status == OrderStatus.COMPLETED, OrderItem.quantity),
                        else_=0,
                    )
                ),
                0,
            ).label("units_sold"),
        )
        .select_from(OrderItem)
        .join(Order, OrderItem.order_id == Order.id)
        .where(
            Order.status.in_([OrderStatus.COMPLETED, OrderStatus.REFUNDED]),
            Order.created_at >= start_dt,
            Order.created_at <= end_dt,
        )
    )
    if vendor_id:
        summary_stmt = summary_stmt.where(OrderItem.vendor_id == vendor_id)
    if product_id:
        summary_stmt = summary_stmt.where(OrderItem.product_id == product_id)
    if category:
        summary_stmt = (
            summary_stmt.join(Product, OrderItem.product_id == Product.id)
            .outerjoin(Category, Product.category_id == Category.id)
            .where(func.lower(func.coalesce(Category.name, Product.category)) == category.lower())
        )

    summary_row = db.execute(summary_stmt).one()
    gross_rev = Decimal(str(summary_row[0])).quantize(Decimal("0.01"))
    net_rev = Decimal(str(summary_row[1])).quantize(Decimal("0.01"))
    order_cnt = int(summary_row[2])
    units_sold = int(summary_row[3])
    aov = (net_rev / order_cnt).quantize(Decimal("0.01")) if order_cnt > 0 else Decimal("0.00")

    # 2. Trend Buckets
    trunc_col = cast(func.date_trunc(period, Order.created_at), Date).label("period_bucket")
    trend_stmt = (
        select(
            trunc_col,
            func.coalesce(
                func.sum(
                    case(
                        (Order.status.in_([OrderStatus.COMPLETED, OrderStatus.REFUNDED]), OrderItem.subtotal),
                        else_=0,
                    )
                ),
                0,
            ).label("gross_revenue"),
            func.coalesce(
                func.sum(
                    case(
                        (Order.status == OrderStatus.COMPLETED, OrderItem.subtotal),
                        else_=0,
                    )
                ),
                0,
            ).label("net_revenue"),
            func.count(
                func.distinct(
                    case(
                        (Order.status == OrderStatus.COMPLETED, Order.id),
                        else_=None,
                    )
                )
            ).label("order_count"),
            func.coalesce(
                func.sum(
                    case(
                        (Order.status == OrderStatus.COMPLETED, OrderItem.quantity),
                        else_=0,
                    )
                ),
                0,
            ).label("units_sold"),
        )
        .select_from(OrderItem)
        .join(Order, OrderItem.order_id == Order.id)
        .where(
            Order.status.in_([OrderStatus.COMPLETED, OrderStatus.REFUNDED]),
            Order.created_at >= start_dt,
            Order.created_at <= end_dt,
        )
    )
    if vendor_id:
        trend_stmt = trend_stmt.where(OrderItem.vendor_id == vendor_id)
    if product_id:
        trend_stmt = trend_stmt.where(OrderItem.product_id == product_id)
    if category:
        trend_stmt = (
            trend_stmt.join(Product, OrderItem.product_id == Product.id)
            .outerjoin(Category, Product.category_id == Category.id)
            .where(func.lower(func.coalesce(Category.name, Product.category)) == category.lower())
        )

    trend_stmt = trend_stmt.group_by(trunc_col).order_by(trunc_col.asc())
    trend_rows = db.execute(trend_stmt).all()

    trend_points = [
        AdvancedRevenueTrendPoint(
            period=str(row[0]),
            gross_revenue=Decimal(str(row[1])).quantize(Decimal("0.01")),
            net_revenue=Decimal(str(row[2])).quantize(Decimal("0.01")),
            order_count=int(row[3]),
            units_sold=int(row[4]),
            average_order_value=(Decimal(str(row[2])) / int(row[3])).quantize(Decimal("0.01"))
            if int(row[3]) > 0
            else Decimal("0.00"),
        )
        for row in trend_rows
    ]

    # 3. Growth Metrics (MoM, YoY)
    ref_date = end_date or date.today()
    cur_m_start = date(ref_date.year, ref_date.month, 1)
    cur_m_end = ref_date

    last_day_prev_month = cur_m_start - timedelta(days=1)
    prev_m_start = date(last_day_prev_month.year, last_day_prev_month.month, 1)
    prev_m_end = min(
        date(prev_m_start.year, prev_m_start.month, min(ref_date.day, last_day_prev_month.day)),
        last_day_prev_month,
    )

    py_year = ref_date.year - 1
    try:
        py_m_start = date(py_year, ref_date.month, 1)
        py_day = min(ref_date.day, 28) if ref_date.month == 2 else ref_date.day
        py_m_end = date(py_year, ref_date.month, py_day)
    except ValueError:
        py_m_start = date(py_year, ref_date.month, 1)
        py_m_end = date(py_year, ref_date.month, 28)

    def _get_rev_between(d_start: date, d_end: date) -> Decimal:
        s_dt = datetime.combine(d_start, datetime.min.time())
        e_dt = datetime.combine(d_end, datetime.max.time())
        q = (
            select(func.coalesce(func.sum(OrderItem.subtotal), 0))
            .select_from(OrderItem)
            .join(Order, OrderItem.order_id == Order.id)
            .where(
                Order.status == OrderStatus.COMPLETED,
                Order.created_at >= s_dt,
                Order.created_at <= e_dt,
            )
        )
        if vendor_id:
            q = q.where(OrderItem.vendor_id == vendor_id)
        if product_id:
            q = q.where(OrderItem.product_id == product_id)
        if category:
            q = (
                q.join(Product, OrderItem.product_id == Product.id)
                .outerjoin(Category, Product.category_id == Category.id)
                .where(func.lower(func.coalesce(Category.name, Product.category)) == category.lower())
            )
        return Decimal(str(db.execute(q).scalar() or 0))

    cur_rev = _get_rev_between(cur_m_start, cur_m_end)
    prev_rev = _get_rev_between(prev_m_start, prev_m_end)
    py_rev = _get_rev_between(py_m_start, py_m_end)

    mom = None
    if prev_rev > Decimal("0"):
        mom = (((cur_rev - prev_rev) / prev_rev) * 100).quantize(Decimal("0.01"))

    yoy = None
    if py_rev > Decimal("0"):
        yoy = (((cur_rev - py_rev) / py_rev) * 100).quantize(Decimal("0.01"))

    # 4. Category Revenue Share
    cat_expr = func.coalesce(Category.name, Product.category).label("category_name")
    cat_stmt = (
        select(
            cat_expr,
            func.coalesce(func.sum(OrderItem.subtotal), 0).label("cat_revenue"),
            func.coalesce(func.sum(OrderItem.quantity), 0).label("units_sold"),
        )
        .select_from(OrderItem)
        .join(Order, OrderItem.order_id == Order.id)
        .join(Product, OrderItem.product_id == Product.id)
        .outerjoin(Category, Product.category_id == Category.id)
        .where(
            Order.status == OrderStatus.COMPLETED,
            Order.created_at >= start_dt,
            Order.created_at <= end_dt,
        )
    )
    if vendor_id:
        cat_stmt = cat_stmt.where(OrderItem.vendor_id == vendor_id)
    if product_id:
        cat_stmt = cat_stmt.where(OrderItem.product_id == product_id)
    if category:
        cat_stmt = cat_stmt.where(func.lower(cat_expr) == category.lower())

    cat_stmt = cat_stmt.group_by(cat_expr).order_by(desc("cat_revenue"))
    cat_rows = db.execute(cat_stmt).all()

    total_cat_rev = sum(Decimal(str(r[1])) for r in cat_rows)
    category_shares = []
    for r in cat_rows:
        c_name = r[0] or "Uncategorized"
        c_rev = Decimal(str(r[1])).quantize(Decimal("0.01"))
        c_units = int(r[2])
        share = (
            (c_rev / total_cat_rev * 100).quantize(Decimal("0.01"))
            if total_cat_rev > Decimal("0")
            else Decimal("0.00")
        )
        category_shares.append(
            CategoryRevenueShareItem(
                category=c_name,
                revenue=c_rev,
                units_sold=c_units,
                revenue_share=share,
            )
        )

    return AdvancedRevenueAnalyticsResponse(
        summary=RevenueSummaryMetrics(
            gross_revenue=gross_rev,
            net_revenue=net_rev,
            order_count=order_cnt,
            units_sold=units_sold,
            average_order_value=aov,
        ),
        trend=trend_points,
        growth=GrowthMetrics(
            mom_growth=mom,
            yoy_growth=yoy,
        ),
        category_share=category_shares,
        period=period,
        start_date=start_date.isoformat(),
        end_date=end_date.isoformat(),
    )

