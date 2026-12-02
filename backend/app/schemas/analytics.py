import uuid
from decimal import Decimal
from typing import List, Optional
from pydantic import BaseModel, ConfigDict


class AdminOverviewMetrics(BaseModel):
    total_revenue: Decimal
    completed_orders_count: int
    total_orders_count: int
    total_vendors_count: int
    approved_vendors_count: int
    pending_vendors_count: int
    rejected_vendors_count: int
    total_products_count: int
    published_products_count: int

    model_config = ConfigDict(from_attributes=True)


class RevenueTrendPoint(BaseModel):
    date: str
    revenue: Decimal
    order_count: int

    model_config = ConfigDict(from_attributes=True)


class VendorPerformanceItem(BaseModel):
    vendor_id: uuid.UUID
    store_name: str
    revenue: Decimal
    items_sold: int
    order_count: int

    model_config = ConfigDict(from_attributes=True)


class ProductPerformanceItem(BaseModel):
    product_id: uuid.UUID
    title: str
    category: str
    units_sold: int
    revenue: Decimal
    current_stock: Optional[int] = None
    price: Optional[Decimal] = None
    is_published: Optional[bool] = None
    is_low_stock: Optional[bool] = None

    model_config = ConfigDict(from_attributes=True)


class CategoryPerformanceItem(BaseModel):
    category: str
    units_sold: int
    revenue: Decimal

    model_config = ConfigDict(from_attributes=True)


class AdminProductsAnalyticsResponse(BaseModel):
    top_products: List[ProductPerformanceItem]
    category_breakdown: List[CategoryPerformanceItem]

    model_config = ConfigDict(from_attributes=True)


class VendorOverviewMetrics(BaseModel):
    vendor_id: uuid.UUID
    store_name: str
    recognized_revenue: Decimal
    completed_order_count: int
    total_order_count: int
    total_products: int
    low_stock_count: int
    total_units_sold: int

    model_config = ConfigDict(from_attributes=True)


class VendorRevenueTrendPoint(BaseModel):
    date: str
    revenue: Decimal
    units_sold: int

    model_config = ConfigDict(from_attributes=True)


# ============================================================================
# Milestone 3 Phase 2 — Advanced Revenue Analytics Schemas
# ============================================================================

class RevenueSummaryMetrics(BaseModel):
    """
    Core revenue summary indicators.
    - gross_revenue: Total billed sales volume across completed and refunded orders.
    - net_revenue: Realized revenue strictly from completed orders (net of refunded contra-revenue).
    - order_count: Count of completed orders.
    - units_sold: Total item units sold across completed orders.
    - average_order_value: net_revenue divided by order_count (0.00 when order_count is 0).
    """
    gross_revenue: Decimal
    net_revenue: Decimal
    order_count: int
    units_sold: int
    average_order_value: Decimal

    model_config = ConfigDict(from_attributes=True)


class AdvancedRevenueTrendPoint(BaseModel):
    """
    Time-bucketed revenue metrics for trend visualization.
    """
    period: str
    gross_revenue: Decimal
    net_revenue: Decimal
    order_count: int
    units_sold: int
    average_order_value: Decimal

    model_config = ConfigDict(from_attributes=True)


class GrowthMetrics(BaseModel):
    """
    Period-over-period comparative growth rates.
    Null when prior comparison period baseline is 0 or unavailable to avoid infinite values.
    """
    mom_growth: Optional[Decimal] = None
    yoy_growth: Optional[Decimal] = None

    model_config = ConfigDict(from_attributes=True)


class CategoryRevenueShareItem(BaseModel):
    """
    Revenue and percentage contribution per product category.
    """
    category: str
    revenue: Decimal
    units_sold: int
    revenue_share: Decimal

    model_config = ConfigDict(from_attributes=True)


class AdvancedRevenueAnalyticsResponse(BaseModel):
    """
    Comprehensive analytical revenue response payload.
    """
    summary: RevenueSummaryMetrics
    trend: List[AdvancedRevenueTrendPoint]
    growth: GrowthMetrics
    category_share: List[CategoryRevenueShareItem]
    period: str
    start_date: str
    end_date: str

    model_config = ConfigDict(from_attributes=True)

