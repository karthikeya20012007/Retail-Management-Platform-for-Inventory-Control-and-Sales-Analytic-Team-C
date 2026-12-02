from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class WorkflowJobInfo(BaseModel):
    job_id: str
    name: str
    workflow_name: str
    trigger: str
    next_run_time: Optional[str] = None


class WorkflowSchedulerStatusResponse(BaseModel):
    scheduler_enabled: bool
    scheduler_running: bool
    timezone: str
    registered_jobs_count: int
    registered_jobs: List[WorkflowJobInfo]
    currently_running_workflows: List[str] = []


class WorkflowExecutionRecord(BaseModel):
    execution_id: str
    workflow_name: str
    status: str
    trigger_type: str
    attempt: int
    started_at: str
    completed_at: Optional[str] = None
    duration_ms: Optional[int] = None
    error_message: Optional[str] = None
    result_summary: Optional[Dict[str, Any]] = None


class WorkflowHistoryResponse(BaseModel):
    total_records: int
    page: int
    page_size: int
    total_pages: int
    items: List[WorkflowExecutionRecord]


class WorkflowRunResponse(BaseModel):
    execution_id: str
    workflow_name: str
    status: str
    trigger_type: str
    started_at: str
