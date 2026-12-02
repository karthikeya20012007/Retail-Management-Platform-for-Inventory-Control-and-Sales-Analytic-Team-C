from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field


class ReportFormat(str, Enum):
    CSV = "csv"
    XLSX = "xlsx"
    PDF = "pdf"


class ReportMetadataResponse(BaseModel):
    report_name: str
    format: ReportFormat
    generated_at: str
    scope: str
    filename: str
