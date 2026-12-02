import uuid
from decimal import Decimal
from typing import List, Optional
from pydantic import BaseModel, ConfigDict


class CategoryBenchmarkItem(BaseModel):
    """
    Performance benchmark within a specific product category.
    """
    category: str
    vendor_category_revenue: Decimal
    category_total_revenue: Decimal
    vendor_category_share: Decimal
    vendor_category_rank: int
    category_vendor_count: int

    model_config = ConfigDict(from_attributes=True)


class VendorBenchmarkItem(BaseModel):
    """
    Comprehensive vendor performance benchmark relative to the marketplace.
    """
    vendor_id: uuid.UUID
    store_name: str
    vendor_revenue: Decimal
    marketplace_revenue: Decimal
    vendor_revenue_share: Decimal
    vendor_order_count: int
    marketplace_order_count: int
    vendor_average_order_value: Decimal
    marketplace_average_order_value: Decimal
    vendor_units_sold: int
    marketplace_units_sold: int
    vendor_product_count: int
    vendor_rank: int
    vendor_percentile: Decimal
    category_benchmarks: List[CategoryBenchmarkItem] = []

    model_config = ConfigDict(from_attributes=True)


class MarketplaceBenchmarkSummary(BaseModel):
    """
    Marketplace-level baseline statistics for benchmarking.
    """
    total_revenue: Decimal
    total_order_count: int
    total_units_sold: int
    average_order_value: Decimal
    active_vendors_count: int
    total_products_count: int

    model_config = ConfigDict(from_attributes=True)


class AdminMarketplaceBenchmarkResponse(BaseModel):
    """
    Platform-wide marketplace benchmarking response for administrators.
    """
    marketplace_summary: MarketplaceBenchmarkSummary
    vendor_benchmarks: List[VendorBenchmarkItem]
    start_date: Optional[str] = None
    end_date: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class VendorBenchmarkResponse(BaseModel):
    """
    Vendor-scoped marketplace benchmark response for approved vendors.
    Provides competitive context while keeping competitor details confidential.
    """
    vendor: VendorBenchmarkItem
    marketplace_summary: MarketplaceBenchmarkSummary
    start_date: Optional[str] = None
    end_date: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)
