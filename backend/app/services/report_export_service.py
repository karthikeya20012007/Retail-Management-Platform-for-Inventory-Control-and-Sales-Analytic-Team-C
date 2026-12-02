import csv
import io
import uuid
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Any, Dict, List, Optional, Tuple, Union

import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter, landscape
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy.orm import Session

from backend.app.schemas.reports import ReportFormat

# MIME Types
MIME_CSV = "text/csv; charset=utf-8"
MIME_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
MIME_PDF = "application/pdf"

MIME_MAP = {
    ReportFormat.CSV: MIME_CSV,
    ReportFormat.XLSX: MIME_XLSX,
    ReportFormat.PDF: MIME_PDF,
}


# ============================================================================
# 1. ReportLab Numbered Canvas for Dynamic Page Numbering
# ============================================================================

class NumberedCanvas(canvas.Canvas):
    """
    Two-pass canvas that dynamically calculates total pages
    and writes running headers/footers on each page.
    """
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_decorations(num_pages)
            canvas.Canvas.showPage(self)
        canvas.Canvas.save(self)

    def draw_page_decorations(self, page_count: int):
        self.saveState()
        self.setFont("Helvetica", 8)
        self.setFillColor(colors.HexColor("#64748B"))
        page_w = self._pagesize[0]
        # Footer
        self.drawString(36, 20, "ShopSense Enterprise Marketplace Analytics • Confidential")
        self.drawRightString(page_w - 36, 20, f"Page {self._pageNumber} of {page_count}")
        # Thin divider above footer
        self.setStrokeColor(colors.HexColor("#CBD5E1"))
        self.setLineWidth(0.5)
        self.line(36, 30, page_w - 36, 30)
        self.restoreState()


# ============================================================================
# 2. General Exporters (CSV, Excel, PDF)
# ============================================================================

def format_cell_value(val: Any) -> str:
    """Safely converts any value to clean, readable text."""
    if val is None:
        return ""
    if isinstance(val, (datetime, date)):
        return val.isoformat()
    if isinstance(val, Decimal):
        return f"{float(val):.2f}"
    if isinstance(val, float):
        return f"{val:.2f}"
    return str(val)


def export_csv(
    report_title: str,
    metadata: Dict[str, str],
    tables: List[Dict[str, Any]],
) -> bytes:
    """
    Generates a standards-compliant RFC 4180 UTF-8 CSV byte stream.
    Each table in `tables` has 'name', 'headers' (list), and 'rows' (list of lists).
    """
    output = io.StringIO()
    writer = csv.writer(output, quoting=csv.QUOTE_MINIMAL, lineterminator="\r\n")

    # Header commentary
    writer.writerow([f"# {report_title}"])
    for k, v in metadata.items():
        writer.writerow([f"# {k}: {v}"])
    writer.writerow([])

    # Tables
    for tbl_idx, tbl in enumerate(tables):
        if tbl.get("name"):
            writer.writerow([f"=== {tbl['name']} ==="])
        writer.writerow(tbl["headers"])
        for row in tbl["rows"]:
            writer.writerow([format_cell_value(c) for c in row])
        if tbl_idx < len(tables) - 1:
            writer.writerow([])

    return output.getvalue().encode("utf-8")


def export_excel(
    workbook_title: str,
    metadata: Dict[str, str],
    sheets_data: List[Dict[str, Any]],
) -> bytes:
    """
    Generates an enterprise-styled .xlsx workbook using openpyxl.
    Each item in `sheets_data` has 'sheet_name', 'headers', 'rows', and optional 'summary_kpis'.
    """
    wb = openpyxl.Workbook()
    # Remove default sheet
    wb.remove(wb.active)

    # Styles
    navy_header_fill = PatternFill(start_color="0F172A", end_color="0F172A", fill_type="solid")
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    meta_font = Font(name="Calibri", size=9, italic=True, color="64748B")
    title_font = Font(name="Calibri", size=14, bold=True, color="0F172A")
    kpi_title_font = Font(name="Calibri", size=10, bold=True, color="334155")
    kpi_val_font = Font(name="Calibri", size=11, bold=True, color="2563EB")
    border_thin = Border(
        left=Side(style="thin", color="E2E8F0"),
        right=Side(style="thin", color="E2E8F0"),
        top=Side(style="thin", color="E2E8F0"),
        bottom=Side(style="thin", color="E2E8F0"),
    )
    center_align = Alignment(horizontal="center", vertical="center")
    left_align = Alignment(horizontal="left", vertical="center")

    for s_idx, s_info in enumerate(sheets_data):
        ws = wb.create_sheet(title=s_info.get("sheet_name", f"Sheet{s_idx + 1}")[:31])
        ws.views.sheetView[0].showGridLines = True

        cur_row = 1
        # Title
        ws.cell(row=cur_row, column=1, value=f"ShopSense — {workbook_title}").font = title_font
        cur_row += 1

        # Metadata
        for k, v in metadata.items():
            ws.cell(row=cur_row, column=1, value=f"{k}: {v}").font = meta_font
            cur_row += 1
        cur_row += 1

        # Summary KPIs if provided
        kpis = s_info.get("summary_kpis", [])
        if kpis:
            ws.cell(row=cur_row, column=1, value="Executive Metrics Summary").font = kpi_title_font
            cur_row += 1
            for k, v in kpis:
                ws.cell(row=cur_row, column=1, value=k).font = meta_font
                ws.cell(row=cur_row, column=2, value=v).font = kpi_val_font
                cur_row += 1
            cur_row += 1

        # Table Section
        table_title = s_info.get("table_title")
        if table_title:
            ws.cell(row=cur_row, column=1, value=table_title).font = kpi_title_font
            cur_row += 1

        headers = s_info.get("headers", [])
        header_row_num = cur_row
        for col_idx, h_text in enumerate(headers, start=1):
            cell = ws.cell(row=cur_row, column=col_idx, value=h_text)
            cell.fill = navy_header_fill
            cell.font = header_font
            cell.alignment = left_align
            cell.border = border_thin
        cur_row += 1

        # Rows
        for r_data in s_info.get("rows", []):
            for col_idx, val in enumerate(r_data, start=1):
                cell = ws.cell(row=cur_row, column=col_idx)
                # Cast numbers cleanly
                if isinstance(val, (int, float, Decimal)):
                    cell.value = float(val)
                else:
                    cell.value = format_cell_value(val)
                cell.border = border_thin
                cell.alignment = left_align
            cur_row += 1

        # Freeze headers and enable autofilter
        ws.freeze_panes = f"A{header_row_num + 1}"
        if headers:
            last_col_letter = get_column_letter(len(headers))
            ws.auto_filter.ref = f"A{header_row_num}:{last_col_letter}{cur_row - 1}"

        # Adjust column widths automatically
        for col in ws.columns:
            max_len = 0
            col_letter = get_column_letter(col[0].column)
            for cell in col:
                if cell.value:
                    val_str = str(cell.value)
                    if len(val_str) > max_len and len(val_str) < 60:
                        max_len = len(val_str)
            ws.column_dimensions[col_letter].width = max(max_len + 3, 12)

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def export_pdf(
    report_title: str,
    subtitle: str,
    summary_kpis: List[Tuple[str, str]],
    sections: List[Dict[str, Any]],
    landscape_mode: bool = False,
) -> bytes:
    """
    Generates a publication-grade PDF report using ReportLab Flowables.
    """
    buf = io.BytesIO()
    page_size = landscape(letter) if landscape_mode else letter
    doc = SimpleDocTemplate(
        buf,
        pagesize=page_size,
        leftMargin=36,
        rightMargin=36,
        topMargin=36,
        bottomMargin=45,
    )

    base_styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "ReportTitle",
        parent=base_styles["Title"],
        fontName="Helvetica-Bold",
        fontSize=18,
        leading=22,
        textColor=colors.HexColor("#0F172A"),
        alignment=0,
    )
    sub_style = ParagraphStyle(
        "ReportSubtitle",
        parent=base_styles["Normal"],
        fontName="Helvetica",
        fontSize=9,
        leading=12,
        textColor=colors.HexColor("#64748B"),
        alignment=0,
    )
    section_h2 = ParagraphStyle(
        "SectionH2",
        parent=base_styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=12,
        leading=16,
        textColor=colors.HexColor("#1E293B"),
        spaceBefore=12,
        spaceAfter=6,
    )
    cell_style = ParagraphStyle(
        "TableCell",
        parent=base_styles["Normal"],
        fontName="Helvetica",
        fontSize=8,
        leading=10,
        textColor=colors.HexColor("#1E293B"),
    )
    cell_header = ParagraphStyle(
        "TableCellHeader",
        parent=base_styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=8,
        leading=10,
        textColor=colors.white,
    )

    story = []

    # Title & Subtitle Banner
    story.append(Paragraph("ShopSense Marketplace Intelligence", title_style))
    story.append(Paragraph(f"<b>{report_title}</b> • {subtitle}", sub_style))
    story.append(Spacer(1, 12))

    # Executive Summary KPIs Box
    if summary_kpis:
        story.append(Paragraph("Executive Performance Summary", section_h2))
        kpi_cells = []
        for i in range(0, len(summary_kpis), 2):
            pair = summary_kpis[i:i+2]
            row_items = []
            for label, val in pair:
                row_items.extend([
                    Paragraph(f"<b>{label}</b>", cell_style),
                    Paragraph(f"<font color='#2563EB'><b>{val}</b></font>", cell_style),
                ])
            if len(pair) == 1:
                row_items.extend(["", ""])
            kpi_cells.append(row_items)

        # Available width
        avail_width = page_size[0] - 72
        col_w = avail_width / 4.0
        kpi_table = Table(kpi_cells, colWidths=[col_w * 0.9, col_w * 1.1, col_w * 0.9, col_w * 1.1])
        kpi_table.setStyle(
            TableStyle([
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
                ("BOX", (0, 0), (-1, -1), 0.75, colors.HexColor("#CBD5E1")),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ])
        )
        story.append(kpi_table)
        story.append(Spacer(1, 14))

    # Tabular Sections
    for sec in sections:
        if sec.get("title"):
            story.append(Paragraph(sec["title"], section_h2))

        headers = sec.get("headers", [])
        rows = sec.get("rows", [])

        if not headers and not rows:
            continue

        table_data = []
        # Header row
        table_data.append([Paragraph(h, cell_header) for h in headers])

        # Data rows (truncate to reasonable PDF page count if massive)
        max_rows = sec.get("max_rows", 100)
        for r in rows[:max_rows]:
            table_data.append([Paragraph(format_cell_value(c), cell_style) for c in r])

        num_cols = len(headers)
        avail_w = page_size[0] - 72
        col_widths = [avail_w / float(num_cols)] * num_cols if num_cols > 0 else None

        t = Table(table_data, colWidths=col_widths, repeatRows=1)
        t.setStyle(
            TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F172A")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("ALIGN", (0, 0), (-1, -1), "LEFT"),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
            ])
        )
        story.append(t)
        story.append(Spacer(1, 14))

    doc.build(story, canvasmaker=NumberedCanvas)
    return buf.getvalue()


# ============================================================================
# 3. Report Domain Generators
# ============================================================================

def generate_revenue_report(
    db: Session,
    report_format: ReportFormat,
    vendor_id: Optional[uuid.UUID] = None,
    period: str = "day",
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> Tuple[bytes, str, str]:
    """Generates Advanced Revenue Analytics Report across CSV, Excel, or PDF."""
    from backend.app.services.analytics_service import get_advanced_revenue_analysis

    data = get_advanced_revenue_analysis(
        db=db,
        period=period,
        start_date=start_date,
        end_date=end_date,
        vendor_id=vendor_id,
    )

    now_str = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    scope_name = f"Vendor_{str(vendor_id)[:8]}" if vendor_id else "Platform_Global"
    filename = f"shopsense_revenue_report_{scope_name}_{period}_{now_str}.{report_format.value}"

    metadata = {
        "Report": "Advanced Revenue Analytics",
        "Generated At": datetime.now(timezone.utc).isoformat(),
        "Scope": f"Vendor {vendor_id}" if vendor_id else "Platform Global",
        "Aggregation Period": period,
        "Date Range": f"{data.start_date} to {data.end_date}",
    }

    summary = data.summary
    growth = data.growth

    kpis = [
        ("Gross Revenue", f"INR {float(summary.gross_revenue):,.2f}"),
        ("Net Realized Revenue", f"INR {float(summary.net_revenue):,.2f}"),
        ("Total Orders", f"{summary.order_count:,}"),
        ("Units Sold", f"{summary.units_sold:,}"),
        ("Average Order Value (AOV)", f"INR {float(summary.average_order_value):,.2f}"),
        ("MoM Revenue Growth", f"{growth.mom_growth:.2f}%" if growth.mom_growth is not None else "N/A"),
        ("YoY Revenue Growth", f"{growth.yoy_growth:.2f}%" if growth.yoy_growth is not None else "N/A"),
    ]

    trend_headers = ["Period", "Gross Revenue", "Net Revenue", "Order Count", "Units Sold", "AOV"]
    trend_rows = [
        [
            t.period,
            t.gross_revenue,
            t.net_revenue,
            t.order_count,
            t.units_sold,
            t.average_order_value,
        ]
        for t in data.trend
    ]

    cat_headers = ["Category", "Revenue", "Units Sold", "Revenue Share (%)"]
    cat_rows = [
        [c.category, c.revenue, c.units_sold, f"{float(c.revenue_share):.2f}%"]
        for c in data.category_share
    ]

    if report_format == ReportFormat.CSV:
        content = export_csv(
            report_title="ShopSense Advanced Revenue Analytics",
            metadata=metadata,
            tables=[
                {"name": "Revenue Trend", "headers": trend_headers, "rows": trend_rows},
                {"name": "Category Distribution", "headers": cat_headers, "rows": cat_rows},
            ],
        )
    elif report_format == ReportFormat.XLSX:
        content = export_excel(
            workbook_title="Advanced Revenue Report",
            metadata=metadata,
            sheets_data=[
                {
                    "sheet_name": "Revenue Trend",
                    "table_title": "Periodic Revenue Progression",
                    "summary_kpis": kpis,
                    "headers": trend_headers,
                    "rows": trend_rows,
                },
                {
                    "sheet_name": "Category Share",
                    "table_title": "Category Revenue Contribution",
                    "headers": cat_headers,
                    "rows": cat_rows,
                },
            ],
        )
    else:  # PDF
        content = export_pdf(
            report_title="Advanced Revenue Analytics Report",
            subtitle=f"{metadata['Scope']} • {metadata['Date Range']}",
            summary_kpis=kpis,
            sections=[
                {"title": "Periodic Revenue Trend", "headers": trend_headers, "rows": trend_rows},
                {"title": "Category Performance Share", "headers": cat_headers, "rows": cat_rows},
            ],
            landscape_mode=True,
        )

    return content, MIME_MAP[report_format], filename


def generate_benchmark_report(
    db: Session,
    report_format: ReportFormat,
    vendor_id: Optional[uuid.UUID] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> Tuple[bytes, str, str]:
    """Generates Marketplace & Vendor Benchmarking Report."""
    from backend.app.services.benchmarking_service import (
        get_marketplace_benchmarks,
        get_vendor_benchmark,
    )

    now_str = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    is_vendor = vendor_id is not None
    scope_name = f"Vendor_{str(vendor_id)[:8]}" if is_vendor else "Marketplace_Global"
    filename = f"shopsense_benchmark_report_{scope_name}_{now_str}.{report_format.value}"

    if is_vendor:
        data = get_vendor_benchmark(db=db, vendor_id=vendor_id, start_date=start_date, end_date=end_date)
        summary = data.marketplace_summary
        v = data.vendor

        metadata = {
            "Report": "Vendor Marketplace Benchmarking",
            "Store Name": v.store_name,
            "Vendor ID": str(v.vendor_id),
            "Generated At": datetime.now(timezone.utc).isoformat(),
            "Scope": f"Vendor: {v.store_name}",
        }

        pct_str = f"Top {float(v.vendor_percentile):.1f}%" if v.vendor_percentile is not None else "N/A"
        kpis = [
            ("Vendor Revenue", f"INR {float(v.vendor_revenue):,.2f}"),
            ("Marketplace GMV", f"INR {float(summary.total_revenue):,.2f}"),
            ("Market Share", f"{float(v.vendor_revenue_share):.2f}%"),
            ("Marketplace Rank", f"#{v.vendor_rank} ({pct_str})"),
            ("Vendor Orders", f"{v.vendor_order_count:,}"),
            ("Marketplace Orders", f"{summary.total_order_count:,}"),
            ("Vendor AOV", f"INR {float(v.vendor_average_order_value):,.2f}"),
            ("Marketplace AOV", f"INR {float(summary.average_order_value):,.2f}"),
        ]

        cat_headers = ["Category", "Vendor Revenue", "Category Total GMV", "Vendor Category Share", "Category Rank", "Competitors"]
        cat_rows = [
            [
                cb.category,
                cb.vendor_category_revenue,
                cb.category_total_revenue,
                f"{float(cb.vendor_category_share):.2f}%",
                f"#{cb.vendor_category_rank}",
                cb.category_vendor_count,
            ]
            for cb in v.category_benchmarks
        ]

        sheets = [
            {
                "sheet_name": "Vendor Benchmark",
                "table_title": f"Category Benchmark Breakdown for {v.store_name}",
                "summary_kpis": kpis,
                "headers": cat_headers,
                "rows": cat_rows,
            }
        ]
        tables = [{"name": "Category Benchmarks", "headers": cat_headers, "rows": cat_rows}]
        pdf_sections = [{"title": "Category Market Performance", "headers": cat_headers, "rows": cat_rows}]

    else:
        admin_data = get_marketplace_benchmarks(db=db, start_date=start_date, end_date=end_date)
        summary = admin_data.marketplace_summary

        metadata = {
            "Report": "Marketplace Benchmarking & Vendor Ranking",
            "Generated At": datetime.now(timezone.utc).isoformat(),
            "Scope": "Platform Global Marketplace",
            "Active Vendors": str(summary.active_vendors_count),
        }

        kpis = [
            ("Marketplace GMV", f"INR {float(summary.total_revenue):,.2f}"),
            ("Total Orders", f"{summary.total_order_count:,}"),
            ("Total Units Sold", f"{summary.total_units_sold:,}"),
            ("Marketplace AOV", f"INR {float(summary.average_order_value):,.2f}"),
            ("Active Vendors", f"{summary.active_vendors_count:,}"),
            ("Catalog Products", f"{summary.total_products_count:,}"),
        ]

        vendor_headers = ["Rank", "Store Name", "Revenue", "Market Share", "Percentile", "Orders", "Units", "AOV", "Products"]
        vendor_rows = [
            [
                f"#{vb.vendor_rank}",
                vb.store_name,
                vb.vendor_revenue,
                f"{float(vb.vendor_revenue_share):.2f}%",
                f"Top {float(vb.vendor_percentile):.1f}%" if vb.vendor_percentile is not None else "N/A",
                vb.vendor_order_count,
                vb.vendor_units_sold,
                vb.vendor_average_order_value,
                vb.vendor_product_count,
            ]
            for vb in admin_data.vendor_benchmarks
        ]

        sheets = [
            {
                "sheet_name": "Vendor Rankings",
                "table_title": "Marketplace Vendor Leaderboard",
                "summary_kpis": kpis,
                "headers": vendor_headers,
                "rows": vendor_rows,
            }
        ]
        tables = [{"name": "Vendor Rankings", "headers": vendor_headers, "rows": vendor_rows}]
        pdf_sections = [{"title": "Vendor Benchmark Rankings", "headers": vendor_headers, "rows": vendor_rows}]

    if report_format == ReportFormat.CSV:
        content = export_csv(
            report_title="ShopSense Marketplace Benchmarking Report",
            metadata=metadata,
            tables=tables,
        )
    elif report_format == ReportFormat.XLSX:
        content = export_excel(
            workbook_title="Marketplace Benchmarking Report",
            metadata=metadata,
            sheets_data=sheets,
        )
    else:  # PDF
        content = export_pdf(
            report_title="Marketplace Benchmarking Report",
            subtitle=metadata["Scope"],
            summary_kpis=kpis,
            sections=pdf_sections,
            landscape_mode=True,
        )

    return content, MIME_MAP[report_format], filename


def generate_inventory_report(
    db: Session,
    report_format: ReportFormat,
    vendor_id: Optional[uuid.UUID] = None,
) -> Tuple[bytes, str, str]:
    """Generates Inventory Analytics & Valuation Report."""
    from backend.app.services.inventory_service import (
        get_inventory_summary,
        get_inventory_turnover,
        get_low_stock_alerts,
        get_replenishment_recommendations,
    )

    summary = get_inventory_summary(db=db, vendor_id=vendor_id)
    alerts = get_low_stock_alerts(db=db, vendor_id=vendor_id)
    replenishment = get_replenishment_recommendations(db=db, vendor_id=vendor_id)
    turnover = get_inventory_turnover(db=db, vendor_id=vendor_id, period_days=90)

    now_str = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    scope_name = f"Vendor_{str(vendor_id)[:8]}" if vendor_id else "Platform_Global"
    filename = f"shopsense_inventory_report_{scope_name}_{now_str}.{report_format.value}"

    metadata = {
        "Report": "Inventory Intelligence & Valuation",
        "Generated At": datetime.now(timezone.utc).isoformat(),
        "Scope": f"Vendor {vendor_id}" if vendor_id else "Platform Global",
        "Valuation Status": summary.valuation_status,
    }

    kpis = [
        ("Total Active Products", f"{summary.total_products:,}"),
        ("Units in Stock", f"{summary.total_units_in_stock:,}"),
        ("Cost Inventory Value", f"INR {float(summary.total_inventory_cost_value):,.2f}"),
        ("Cost Coverage", f"{summary.cost_coverage_percentage:.1f}%"),
        ("Low Stock Count", f"{summary.low_stock_products_count:,}"),
        ("Out of Stock Count", f"{summary.out_of_stock_products_count:,}"),
        ("Annualized Turnover Ratio", f"{turnover.turnover_ratio:.2f}x"),
        ("Turnover Period", f"{turnover.turnover_period_days} days"),
    ]

    alert_headers = ["Product Title", "SKU", "Stock Quantity", "Reorder Level", "Safety Stock", "Urgency", "Days to Stockout"]
    alert_rows = [
        [
            a.product_title,
            a.sku or "N/A",
            a.stock_quantity,
            a.reorder_level,
            a.safety_stock,
            a.urgency,
            a.estimated_days_to_stockout if a.estimated_days_to_stockout is not None else "N/A",
        ]
        for a in alerts.items
    ]

    replenish_headers = ["Product Title", "Current Stock", "Recommended Reorder Qty", "Lead Time (Days)", "Reason"]
    replenish_rows = [
        [
            r.title,
            r.current_stock,
            r.suggested_replenishment_qty,
            r.lead_time_days,
            r.recommendation_notes,
        ]
        for r in replenishment.items
    ]

    if report_format == ReportFormat.CSV:
        content = export_csv(
            report_title="ShopSense Inventory Analytics Report",
            metadata=metadata,
            tables=[
                {"name": "Low Stock Alerts", "headers": alert_headers, "rows": alert_rows},
                {"name": "Replenishment Recommendations", "headers": replenish_headers, "rows": replenish_rows},
            ],
        )
    elif report_format == ReportFormat.XLSX:
        content = export_excel(
            workbook_title="Inventory Analytics Report",
            metadata=metadata,
            sheets_data=[
                {
                    "sheet_name": "Low Stock Alerts",
                    "table_title": "Actionable Low Stock Alerts",
                    "summary_kpis": kpis,
                    "headers": alert_headers,
                    "rows": alert_rows,
                },
                {
                    "sheet_name": "Replenishment Plan",
                    "table_title": "Automated Stock Replenishment Recommendations",
                    "headers": replenish_headers,
                    "rows": replenish_rows,
                },
            ],
        )
    else:  # PDF
        content = export_pdf(
            report_title="Inventory Intelligence & Valuation Report",
            subtitle=metadata["Scope"],
            summary_kpis=kpis,
            sections=[
                {"title": "Urgent Low-Stock Alerts", "headers": alert_headers, "rows": alert_rows},
                {"title": "Recommended Replenishment Orders", "headers": replenish_headers, "rows": replenish_rows},
            ],
            landscape_mode=True,
        )

    return content, MIME_MAP[report_format], filename


def generate_forecast_report(
    db: Session,
    report_format: ReportFormat,
    product_id: uuid.UUID,
    forecast_horizon_days: int = 14,
    historical_window_days: int = 90,
    vendor_id: Optional[uuid.UUID] = None,
) -> Tuple[bytes, str, str]:
    """Generates Demand Forecasting Report for a specific product."""
    from backend.app.services.inventory_service import get_product_demand_forecast

    data = get_product_demand_forecast(
        db=db,
        product_id=product_id,
        forecast_horizon_days=forecast_horizon_days,
        historical_window_days=historical_window_days,
        vendor_id=vendor_id,
    )

    now_str = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    filename = f"shopsense_forecast_report_{str(product_id)[:8]}_{now_str}.{report_format.value}"

    metadata = {
        "Report": "Product Demand Forecasting (EWMA)",
        "Product": data.product_title,
        "Product ID": str(data.product_id),
        "Forecast Horizon": f"{data.forecast_horizon_days} days",
        "Historical Window": f"{data.historical_window_days} days",
        "Status": data.status,
    }

    kpis = [
        ("Product Title", data.product_title),
        ("Methodology", data.methodology),
        ("Total Predicted Demand", f"{data.total_predicted_demand:.2f} units"),
        ("Average Daily Predicted", f"{data.average_daily_demand:.2f} units/day"),
        ("Historical Daily Mean", f"{data.historical_daily_avg:.2f} units/day"),
        ("Holdout WMAPE Error", f"{data.evaluation_wmape:.4f}" if data.evaluation_wmape is not None else "N/A"),
        ("Forecast Accuracy", f"{data.evaluation_accuracy:.1f}%" if data.evaluation_accuracy is not None else "N/A"),
        ("Model Status", data.status),
    ]

    forecast_headers = ["Forecast Date", "Predicted Units"]
    forecast_rows = [[pt.date, pt.predicted_demand] for pt in data.daily_forecasts]

    if report_format == ReportFormat.CSV:
        content = export_csv(
            report_title="ShopSense Demand Forecast Report",
            metadata=metadata,
            tables=[{"name": "Daily Forecast Timeline", "headers": forecast_headers, "rows": forecast_rows}],
        )
    elif report_format == ReportFormat.XLSX:
        content = export_excel(
            workbook_title="Demand Forecast Report",
            metadata=metadata,
            sheets_data=[
                {
                    "sheet_name": "Forecast Timeline",
                    "table_title": f"Future Demand Projections for {data.product_title}",
                    "summary_kpis": kpis,
                    "headers": forecast_headers,
                    "rows": forecast_rows,
                }
            ],
        )
    else:  # PDF
        content = export_pdf(
            report_title="Product Demand Forecast Report",
            subtitle=f"{data.product_title} • {data.forecast_horizon_days}-day Horizon",
            summary_kpis=kpis,
            sections=[{"title": "Predicted Demand Timeline", "headers": forecast_headers, "rows": forecast_rows}],
            landscape_mode=False,
        )

    return content, MIME_MAP[report_format], filename


def generate_segmentation_report(
    db: Session,
    report_format: ReportFormat,
    observation_window_days: int = 365,
) -> Tuple[bytes, str, str]:
    """Generates Anonymized Customer Segmentation Report (ZERO PII)."""
    from backend.app.services.customer_analytics_service import segment_customers

    data = segment_customers(db=db, observation_window_days=observation_window_days)

    now_str = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    filename = f"shopsense_segmentation_report_{now_str}.{report_format.value}"

    metadata = {
        "Report": "Customer Segmentation & RFM Clustering (Anonymized)",
        "Generated At": datetime.now(timezone.utc).isoformat(),
        "Observation Window": f"{data.observation_window_days} days",
        "Clustering Algorithm": "K-Means on Standardized Log(RFM)",
        "Selected Clusters (K)": str(data.selected_k),
    }

    kpis = [
        ("Total Customers Analyzed", f"{data.total_customers_analyzed:,}"),
        ("Eligible Purchasers", f"{data.eligible_purchasers_count:,}"),
        ("Optimal Cluster Count (K)", f"{data.selected_k}"),
        ("Silhouette Cohesion Score", f"{data.silhouette_score:.4f}" if data.silhouette_score is not None else "N/A"),
        ("Davies-Bouldin Separation", f"{data.davies_bouldin_index:.4f}" if data.davies_bouldin_index is not None else "N/A"),
        ("Calinski-Harabasz Index", f"{data.calinski_harabasz_score:.1f}" if data.calinski_harabasz_score is not None else "N/A"),
        ("Cluster Stability Score", f"{data.stability_score:.2f}" if data.stability_score is not None else "N/A"),
        ("Clustering Status", data.status),
    ]

    seg_headers = [
        "Cluster ID",
        "Persona Label",
        "Customer Count",
        "Share (%)",
        "Avg Recency (Days)",
        "Avg Orders",
        "Avg Spend (INR)",
        "Avg Order Value",
        "Actionable Strategy",
    ]
    seg_rows = [
        [
            s.cluster_id,
            s.segment_label,
            s.customer_count,
            f"{s.percentage_of_total:.2f}%",
            f"{s.centroid_recency_days:.1f}",
            f"{s.centroid_frequency:.1f}",
            f"INR {s.centroid_monetary:,.2f}",
            f"INR {s.centroid_average_order_value:,.2f}",
            s.recommended_action,
        ]
        for s in data.segments
    ]

    if report_format == ReportFormat.CSV:
        content = export_csv(
            report_title="ShopSense Customer RFM Segmentation Report",
            metadata=metadata,
            tables=[{"name": "Customer Segments", "headers": seg_headers, "rows": seg_rows}],
        )
    elif report_format == ReportFormat.XLSX:
        content = export_excel(
            workbook_title="Customer Segmentation Report",
            metadata=metadata,
            sheets_data=[
                {
                    "sheet_name": "Segments Summary",
                    "table_title": "RFM Cluster Personas & Strategies",
                    "summary_kpis": kpis,
                    "headers": seg_headers,
                    "rows": seg_rows,
                }
            ],
        )
    else:  # PDF
        content = export_pdf(
            report_title="Customer Segmentation & RFM Report",
            subtitle=f"{metadata['Clustering Algorithm']} • K={data.selected_k}",
            summary_kpis=kpis,
            sections=[{"title": "Cluster Personas & Marketing Guidance", "headers": seg_headers, "rows": seg_rows}],
            landscape_mode=True,
        )

    return content, MIME_MAP[report_format], filename


def generate_recommendation_report(
    db: Session,
    report_format: ReportFormat,
    k: int = 5,
    train_ratio: float = 0.8,
) -> Tuple[bytes, str, str]:
    """Generates Recommendation Quality & Offline Holdout Evaluation Report."""
    from backend.app.services.recommendation_service import evaluate_recommendation_quality

    data = evaluate_recommendation_quality(db=db, k=k, train_ratio=train_ratio)

    now_str = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    filename = f"shopsense_recommendation_report_{now_str}.{report_format.value}"

    metadata = {
        "Report": "Recommendation Engine Offline Holdout Evaluation",
        "Generated At": datetime.now(timezone.utc).isoformat(),
        "Methodology": data.methodology,
        "Recommendation Rank (K)": str(data.k),
    }

    kpis = [
        ("Recommendation Rank (K)", str(data.k)),
        ("Train Orders Partition", f"{data.train_orders_count:,}"),
        ("Test Orders Partition", f"{data.test_orders_count:,}"),
        ("Evaluated Customers", f"{data.evaluated_customers_count:,}"),
        ("Hybrid Exact Hit Rate@K", f"{data.hybrid_exact_hit_rate:.2f}%"),
        ("Hybrid Category Hit Rate@K", f"{data.hybrid_category_hit_rate:.2f}%"),
        ("Popularity Exact Hit Rate@K", f"{data.popularity_exact_hit_rate:.2f}%"),
        ("Lift Over Popularity Baseline", f"{data.lift_over_popularity:.2f}x"),
    ]

    eval_headers = [
        "Recommendation Algorithm",
        "Exact Hit Rate@K",
        "Category Alignment Hit Rate@K",
        "Lift vs Baseline",
    ]
    eval_rows = [
        [
            "Hybrid Model (Collaborative + Content)",
            f"{data.hybrid_exact_hit_rate:.2f}%",
            f"{data.hybrid_category_hit_rate:.2f}%",
            f"{data.lift_over_popularity:.2f}x",
        ],
        [
            "Popularity Baseline (Cold-Start Bestsellers)",
            f"{data.popularity_exact_hit_rate:.2f}%",
            f"{data.popularity_category_hit_rate:.2f}%",
            "1.00x",
        ],
    ]

    if report_format == ReportFormat.CSV:
        content = export_csv(
            report_title="ShopSense Recommendation Quality Report",
            metadata=metadata,
            tables=[{"name": "Model Evaluation Comparison", "headers": eval_headers, "rows": eval_rows}],
        )
    elif report_format == ReportFormat.XLSX:
        content = export_excel(
            workbook_title="Recommendation Evaluation Report",
            metadata=metadata,
            sheets_data=[
                {
                    "sheet_name": "Evaluation Metrics",
                    "table_title": "Offline Chronological Evaluation Benchmark",
                    "summary_kpis": kpis,
                    "headers": eval_headers,
                    "rows": eval_rows,
                }
            ],
        )
    else:  # PDF
        content = export_pdf(
            report_title="Recommendation Engine Quality Report",
            subtitle=f"Offline Chronological Split (Train={int(train_ratio*100)}% / Test={int((1-train_ratio)*100)}%)",
            summary_kpis=kpis,
            sections=[{"title": "Algorithm Comparison & Performance Lift", "headers": eval_headers, "rows": eval_rows}],
            landscape_mode=False,
        )

    return content, MIME_MAP[report_format], filename
