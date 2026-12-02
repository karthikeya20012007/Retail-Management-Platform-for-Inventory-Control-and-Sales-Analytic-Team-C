import uuid
from datetime import date
from typing import Optional
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.dependencies import require_admin, require_approved_vendor
from backend.app.models.user import User
from backend.app.models.vendor import VendorProfile
from backend.app.schemas.benchmarking import (
    AdminMarketplaceBenchmarkResponse,
    VendorBenchmarkResponse,
)
from backend.app.services.benchmarking_service import (
    get_marketplace_benchmarks,
    get_vendor_benchmark,
)

router = APIRouter(prefix="/analytics", tags=["Marketplace Benchmarking"])


@router.get(
    "/admin/benchmarks",
    response_model=AdminMarketplaceBenchmarkResponse,
    summary="Marketplace Benchmarks (Admin only)",
    description="Cross-vendor benchmarking metrics, market shares, percentile ranks, and category comparisons."
)
def api_get_admin_benchmarks(
    start_date: Optional[date] = Query(None, description="Start date (YYYY-MM-DD)"),
    end_date: Optional[date] = Query(None, description="End date (YYYY-MM-DD)"),
    category_id: Optional[uuid.UUID] = Query(None, description="Filter benchmark metrics to a specific category UUID"),
    category: Optional[str] = Query(None, description="Filter benchmark metrics to a specific category name"),
    vendor_id: Optional[uuid.UUID] = Query(None, description="Filter results to a specific vendor UUID"),
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return get_marketplace_benchmarks(
        db=db,
        start_date=start_date,
        end_date=end_date,
        category_id=category_id,
        vendor_id=vendor_id,
        category=category,
    )


@router.get(
    "/vendor/benchmarks",
    response_model=VendorBenchmarkResponse,
    summary="Vendor Marketplace Benchmark (Approved Vendor only)",
    description="Vendor-scoped benchmark comparing store performance, market share, AOV, and category rank against platform averages."
)
def api_get_vendor_benchmarks(
    start_date: Optional[date] = Query(None, description="Start date (YYYY-MM-DD)"),
    end_date: Optional[date] = Query(None, description="End date (YYYY-MM-DD)"),
    category: Optional[str] = Query(None, description="Filter benchmark metrics to a specific category name"),
    vendor: VendorProfile = Depends(require_approved_vendor),
    db: Session = Depends(get_db),
):
    return get_vendor_benchmark(
        db=db,
        vendor_id=vendor.id,
        start_date=start_date,
        end_date=end_date,
        category=category,
    )
