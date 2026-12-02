# backend/tests/integration/test_benchmarking_integration.py
"""
Integration tests for Milestone 3 Phase 2:
- Advanced Revenue Analytics Endpoints
- Marketplace Benchmarking Endpoints
- Cross-role authorization and compatibility routes
"""

import pytest
from fastapi import status
from backend.tests.integration.utils import record_route


def test_admin_revenue_advanced_integration(admin_headers, client):
    """Verifies admin access to advanced revenue analytics."""
    resp = client.get("/api/v1/analytics/admin/revenue/advanced?period=day", headers=admin_headers)
    record_route("GET", "/api/v1/analytics/admin/revenue/advanced")
    assert resp.status_code == status.HTTP_200_OK
    data = resp.json()
    assert "summary" in data
    assert "trend" in data
    assert "growth" in data
    assert "category_share" in data
    assert "gross_revenue" in data["summary"]
    assert "net_revenue" in data["summary"]
    assert "average_order_value" in data["summary"]


def test_vendor_revenue_advanced_integration(approved_vendor_headers, client):
    """Verifies approved vendor access to scoped advanced revenue analytics."""
    resp = client.get("/api/v1/analytics/vendor/revenue/advanced?period=week", headers=approved_vendor_headers)
    record_route("GET", "/api/v1/analytics/vendor/revenue/advanced")
    assert resp.status_code == status.HTTP_200_OK
    data = resp.json()
    assert "summary" in data
    assert "trend" in data
    assert "category_share" in data


def test_admin_benchmarks_integration(admin_headers, client):
    """Verifies admin access to platform-wide marketplace benchmarks."""
    resp = client.get("/api/v1/analytics/admin/benchmarks", headers=admin_headers)
    record_route("GET", "/api/v1/analytics/admin/benchmarks")
    assert resp.status_code == status.HTTP_200_OK
    data = resp.json()
    assert "marketplace_summary" in data
    assert "vendor_benchmarks" in data
    assert "total_revenue" in data["marketplace_summary"]
    assert "active_vendors_count" in data["marketplace_summary"]


def test_vendor_benchmarks_integration(approved_vendor_headers, client):
    """Verifies approved vendor access to vendor-scoped benchmark."""
    resp = client.get("/api/v1/analytics/vendor/benchmarks", headers=approved_vendor_headers)
    record_route("GET", "/api/v1/analytics/vendor/benchmarks")
    assert resp.status_code == status.HTTP_200_OK
    data = resp.json()
    assert "vendor" in data
    assert "marketplace_summary" in data
    assert "vendor_rank" in data["vendor"]
    assert "vendor_percentile" in data["vendor"]
    assert "vendor_revenue_share" in data["vendor"]


def test_benchmarks_authorization_matrix(customer_headers, client):
    """
    Verifies that customers cannot access benchmarking or advanced revenue:
    - Customer receives 403 Forbidden
    - Anonymous receives 401 Unauthorized
    """
    # Customer forbidden
    assert client.get("/api/v1/analytics/admin/benchmarks", headers=customer_headers).status_code == status.HTTP_403_FORBIDDEN
    assert client.get("/api/v1/analytics/vendor/benchmarks", headers=customer_headers).status_code == status.HTTP_403_FORBIDDEN
    assert client.get("/api/v1/analytics/admin/revenue/advanced", headers=customer_headers).status_code == status.HTTP_403_FORBIDDEN
    assert client.get("/api/v1/analytics/vendor/revenue/advanced", headers=customer_headers).status_code == status.HTTP_403_FORBIDDEN

    # Anonymous unauthorized
    assert client.get("/api/v1/analytics/admin/benchmarks").status_code == status.HTTP_401_UNAUTHORIZED
    assert client.get("/api/v1/analytics/vendor/benchmarks").status_code == status.HTTP_401_UNAUTHORIZED
    assert client.get("/api/v1/analytics/admin/revenue/advanced").status_code == status.HTTP_401_UNAUTHORIZED
    assert client.get("/api/v1/analytics/vendor/revenue/advanced").status_code == status.HTTP_401_UNAUTHORIZED


def test_benchmarks_compat_routes(admin_headers, approved_vendor_headers, client):
    """Verifies root-level compatibility routes without /api/v1 prefix."""
    resp_admin = client.get("/analytics/admin/benchmarks", headers=admin_headers)
    record_route("GET", "/analytics/admin/benchmarks")
    assert resp_admin.status_code == status.HTTP_200_OK

    resp_vendor = client.get("/analytics/vendor/benchmarks", headers=approved_vendor_headers)
    record_route("GET", "/analytics/vendor/benchmarks")
    assert resp_vendor.status_code == status.HTTP_200_OK
