import uuid
from datetime import date
from typing import Optional, Tuple
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.dependencies import get_current_user, require_admin
from backend.app.models.enums import UserRole, VendorStatus
from backend.app.models.user import User
from backend.app.models.vendor import VendorProfile
from backend.app.schemas.reports import ReportFormat
from backend.app.services.report_export_service import (
    generate_benchmark_report,
    generate_forecast_report,
    generate_inventory_report,
    generate_recommendation_report,
    generate_revenue_report,
    generate_segmentation_report,
)

router = APIRouter(prefix="/reports", tags=["Reporting & Downloadable Analytics"])


def resolve_admin_or_vendor_scope(
    current_user: User = Depends(get_current_user),
    requested_vendor_id: Optional[uuid.UUID] = None,
    db: Session = Depends(get_db),
) -> Tuple[User, Optional[uuid.UUID]]:
    """
    Enforces authorization and scoping for reporting:
    - Admin: Allowed. Uses requested_vendor_id if specified, or None for platform global.
    - Approved Vendor: Allowed. Strictly forced to their own vendor_id (overriding any query param).
    - Customer: 403 Forbidden.
    """
    if current_user.role == UserRole.ADMIN:
        return current_user, requested_vendor_id

    if current_user.role == UserRole.VENDOR:
        vendor = current_user.vendor_profile
        if not vendor or vendor.status != VendorStatus.APPROVED:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your vendor account is not approved. Report export access is restricted.",
            )
        return current_user, vendor.id

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Access forbidden: Admin or Approved Vendor role required.",
    )


# ============================================================================
# 1. Advanced Revenue Analytics Export
# ============================================================================

@router.get(
    "/revenue",
    summary="Download Advanced Revenue Analytics Report (CSV, Excel, PDF)",
    response_class=Response,
)
def api_download_revenue_report(
    format: str = Query("csv", description="Target export format: csv, xlsx, or pdf"),
    period: str = Query("day", description="Aggregation granularity: day, week, month"),
    start_date: Optional[date] = Query(None, description="Start date (YYYY-MM-DD)"),
    end_date: Optional[date] = Query(None, description="End date (YYYY-MM-DD)"),
    vendor_id: Optional[uuid.UUID] = Query(None, description="Vendor ID filter (Admin only)"),
    user_and_scope: Tuple[User, Optional[uuid.UUID]] = Depends(resolve_admin_or_vendor_scope),
    db: Session = Depends(get_db),
):
    fmt_lower = format.lower()
    if fmt_lower not in ("csv", "xlsx", "pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported format '{format}'. Supported formats: csv, xlsx, pdf",
        )
    report_format = ReportFormat(fmt_lower)

    if period not in ("day", "week", "month"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported period '{period}'. Supported periods: day, week, month",
        )

    if start_date and end_date and start_date > end_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="start_date cannot be after end_date.",
        )

    _, effective_vendor_id = user_and_scope

    content, media_type, filename = generate_revenue_report(
        db=db,
        report_format=report_format,
        vendor_id=effective_vendor_id,
        period=period,
        start_date=start_date,
        end_date=end_date,
    )

    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ============================================================================
# 2. Marketplace & Vendor Benchmarking Export
# ============================================================================

@router.get(
    "/benchmarking",
    summary="Download Marketplace Benchmarking Report (CSV, Excel, PDF)",
    response_class=Response,
)
def api_download_benchmarking_report(
    format: str = Query("csv", description="Target export format: csv, xlsx, or pdf"),
    start_date: Optional[date] = Query(None, description="Start date (YYYY-MM-DD)"),
    end_date: Optional[date] = Query(None, description="End date (YYYY-MM-DD)"),
    vendor_id: Optional[uuid.UUID] = Query(None, description="Vendor ID filter (Admin only)"),
    user_and_scope: Tuple[User, Optional[uuid.UUID]] = Depends(resolve_admin_or_vendor_scope),
    db: Session = Depends(get_db),
):
    fmt_lower = format.lower()
    if fmt_lower not in ("csv", "xlsx", "pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported format '{format}'. Supported formats: csv, xlsx, pdf",
        )
    report_format = ReportFormat(fmt_lower)

    if start_date and end_date and start_date > end_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="start_date cannot be after end_date.",
        )

    _, effective_vendor_id = user_and_scope

    content, media_type, filename = generate_benchmark_report(
        db=db,
        report_format=report_format,
        vendor_id=effective_vendor_id,
        start_date=start_date,
        end_date=end_date,
    )

    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ============================================================================
# 3. Inventory Analytics & Valuation Export
# ============================================================================

@router.get(
    "/inventory",
    summary="Download Inventory Intelligence & Valuation Report (CSV, Excel, PDF)",
    response_class=Response,
)
def api_download_inventory_report(
    format: str = Query("csv", description="Target export format: csv, xlsx, or pdf"),
    vendor_id: Optional[uuid.UUID] = Query(None, description="Vendor ID filter (Admin only)"),
    user_and_scope: Tuple[User, Optional[uuid.UUID]] = Depends(resolve_admin_or_vendor_scope),
    db: Session = Depends(get_db),
):
    fmt_lower = format.lower()
    if fmt_lower not in ("csv", "xlsx", "pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported format '{format}'. Supported formats: csv, xlsx, pdf",
        )
    report_format = ReportFormat(fmt_lower)

    _, effective_vendor_id = user_and_scope

    content, media_type, filename = generate_inventory_report(
        db=db,
        report_format=report_format,
        vendor_id=effective_vendor_id,
    )

    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ============================================================================
# 4. Product Demand Forecasting Export
# ============================================================================

@router.get(
    "/forecast",
    summary="Download Product Demand Forecasting Report (CSV, Excel, PDF)",
    response_class=Response,
)
def api_download_forecast_report(
    product_id: uuid.UUID = Query(..., description="Target Product ID"),
    format: str = Query("csv", description="Target export format: csv, xlsx, or pdf"),
    forecast_horizon_days: int = Query(14, ge=1, le=60, description="Forecast horizon days"),
    historical_window_days: int = Query(90, ge=14, le=365, description="Historical sales window days"),
    user_and_scope: Tuple[User, Optional[uuid.UUID]] = Depends(resolve_admin_or_vendor_scope),
    db: Session = Depends(get_db),
):
    fmt_lower = format.lower()
    if fmt_lower not in ("csv", "xlsx", "pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported format '{format}'. Supported formats: csv, xlsx, pdf",
        )
    report_format = ReportFormat(fmt_lower)

    _, effective_vendor_id = user_and_scope

    content, media_type, filename = generate_forecast_report(
        db=db,
        report_format=report_format,
        product_id=product_id,
        forecast_horizon_days=forecast_horizon_days,
        historical_window_days=historical_window_days,
        vendor_id=effective_vendor_id,
    )

    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ============================================================================
# 5. Customer RFM Segmentation Export (Admin Only, Anonymized)
# ============================================================================

@router.get(
    "/segmentation",
    summary="Download Customer RFM Segmentation Report (Admin Only, Anonymized)",
    response_class=Response,
)
def api_download_segmentation_report(
    format: str = Query("csv", description="Target export format: csv, xlsx, or pdf"),
    observation_window_days: int = Query(365, ge=30, le=730, description="Customer observation window"),
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    fmt_lower = format.lower()
    if fmt_lower not in ("csv", "xlsx", "pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported format '{format}'. Supported formats: csv, xlsx, pdf",
        )
    report_format = ReportFormat(fmt_lower)

    content, media_type, filename = generate_segmentation_report(
        db=db,
        report_format=report_format,
        observation_window_days=observation_window_days,
    )

    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ============================================================================
# 6. Recommendation Quality Evaluation Export (Admin Only)
# ============================================================================

@router.get(
    "/recommendations",
    summary="Download Recommendation Offline Evaluation Report (Admin Only)",
    response_class=Response,
)
def api_download_recommendation_report(
    format: str = Query("csv", description="Target export format: csv, xlsx, or pdf"),
    k: int = Query(5, ge=1, le=20, description="Recommendation rank cut-off"),
    train_ratio: float = Query(0.8, ge=0.5, le=0.9, description="Holdout chronological split train ratio"),
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    fmt_lower = format.lower()
    if fmt_lower not in ("csv", "xlsx", "pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported format '{format}'. Supported formats: csv, xlsx, pdf",
        )
    report_format = ReportFormat(fmt_lower)

    content, media_type, filename = generate_recommendation_report(
        db=db,
        report_format=report_format,
        k=k,
        train_ratio=train_ratio,
    )

    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
