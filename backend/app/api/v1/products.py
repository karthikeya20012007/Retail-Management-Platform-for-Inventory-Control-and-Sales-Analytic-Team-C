import uuid
import math
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import select, func, or_, desc

from backend.app.core.database import get_db
from backend.app.models.enums import VendorStatus
from backend.app.models.product import Product
from backend.app.models.vendor import VendorProfile
from backend.app.schemas.product import (
    ProductResponse,
    ProductListResponse,
    CategoryCountItem,
    StorefrontVendorHighlight,
    StorefrontSummaryResponse,
)

router = APIRouter(prefix="/products", tags=["Public Product Catalog"])


@router.get(
    "/storefront-summary",
    response_model=StorefrontSummaryResponse,
    summary="Public storefront category and approved vendor highlights (Zero private analytics)"
)
def api_get_storefront_summary(db: Session = Depends(get_db)):
    cat_rows = db.execute(
        select(Product.category, func.count(Product.id))
        .where(Product.is_published.is_(True))
        .group_by(Product.category)
        .order_by(desc(func.count(Product.id)), Product.category.asc())
    ).all()

    category_counts = [
        CategoryCountItem(category=row[0], product_count=int(row[1]))
        for row in cat_rows
        if row[0]
    ]
    published_products_count = sum(c.product_count for c in category_counts)

    approved_vendors_count = db.execute(
        select(func.count(VendorProfile.id)).where(VendorProfile.status == VendorStatus.APPROVED)
    ).scalar() or 0

    vendor_rows = db.execute(
        select(
            VendorProfile.id,
            VendorProfile.store_name,
            func.max(Product.category).label("primary_category"),
            func.count(Product.id).label("published_count"),
        )
        .join(Product, Product.vendor_id == VendorProfile.id)
        .where(
            VendorProfile.status == VendorStatus.APPROVED,
            Product.is_published.is_(True),
        )
        .group_by(VendorProfile.id, VendorProfile.store_name)
        .order_by(desc("published_count"), VendorProfile.store_name.asc())
        .limit(4)
    ).all()

    featured_vendors = [
        StorefrontVendorHighlight(
            vendor_id=row[0],
            store_name=row[1],
            primary_category=row[2],
            published_product_count=int(row[3]),
        )
        for row in vendor_rows
    ]

    return StorefrontSummaryResponse(
        published_products_count=published_products_count,
        approved_vendors_count=int(approved_vendors_count),
        category_counts=category_counts,
        featured_vendors=featured_vendors,
    )


@router.get(
    "/categories",
    response_model=List[str],
    summary="List all distinct published product categories (Public)"
)
def api_list_categories(db: Session = Depends(get_db)):
    stmt = (
        select(Product.category)
        .where(Product.is_published.is_(True))
        .distinct()
        .order_by(Product.category.asc())
    )
    categories = db.execute(stmt).scalars().all()
    return categories


@router.get(
    "",
    response_model=ProductListResponse,
    summary="Browse public product catalog (Publicly accessible without login)"
)
def api_list_products(
    query: Optional[str] = Query(None, description="Search term in product title or description"),
    category: Optional[str] = Query(None, description="Filter by category"),
    stock_status: Optional[str] = Query(None, description="Filter by stock status: OUT_OF_STOCK, LOW_STOCK, IN_STOCK, HEALTHY"),
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(12, ge=1, le=100, description="Items per page"),
    db: Session = Depends(get_db)
):
    # Only return published products in the public catalog
    stmt = (
        select(Product)
        .options(joinedload(Product.vendor))
        .where(Product.is_published.is_(True))
    )

    if category:
        stmt = stmt.where(Product.category == category.strip())

    if stock_status:
        s_status = stock_status.upper().strip().replace("-", "_")
        if s_status == "OUT_OF_STOCK":
            stmt = stmt.where(Product.stock_quantity == 0)
        elif s_status == "LOW_STOCK":
            stmt = stmt.where(Product.stock_quantity > 0, Product.stock_quantity <= Product.reorder_level)
        elif s_status == "IN_STOCK":
            stmt = stmt.where(Product.stock_quantity > 0)
        elif s_status == "HEALTHY":
            stmt = stmt.where(Product.stock_quantity > Product.reorder_level)

    if query:
        search_filter = f"%{query.strip()}%"
        stmt = stmt.where(
            or_(
                Product.title.ilike(search_filter),
                Product.description.ilike(search_filter)
            )
        )

    # Count total
    count_stmt = select(func.count()).select_from(stmt.subquery())
    total = db.execute(count_stmt).scalar() or 0

    # Paginate and order by newest with secondary tie-breakers
    offset = (page - 1) * page_size
    stmt = stmt.order_by(Product.created_at.desc(), Product.title.asc(), Product.id.asc()).offset(offset).limit(page_size)
    products = db.execute(stmt).scalars().unique().all()

    items = []
    for p in products:
        item = ProductResponse.model_validate(p)
        if p.vendor:
            item.store_name = p.vendor.store_name
        items.append(item)

    total_pages = math.ceil(total / page_size) if total > 0 else 1

    return ProductListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages
    )


@router.get(
    "/{product_id}",
    response_model=ProductResponse,
    summary="View single product details (Publicly accessible without login)"
)
def api_get_product(
    product_id: uuid.UUID,
    db: Session = Depends(get_db)
):
    product = db.execute(
        select(Product)
        .options(joinedload(Product.vendor))
        .where(
            Product.id == product_id,
            Product.is_published.is_(True)
        )
    ).scalar_one_or_none()

    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Product with ID {product_id} not found."
        )

    res = ProductResponse.model_validate(product)
    if product.vendor:
        res.store_name = product.vendor.store_name
    return res
