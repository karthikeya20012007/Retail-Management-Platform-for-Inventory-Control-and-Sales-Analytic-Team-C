import math
import uuid
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status

from backend.app.dependencies import require_admin
from backend.app.models.user import User
from backend.app.schemas.workflow import (
    WorkflowExecutionRecord,
    WorkflowHistoryResponse,
    WorkflowRunResponse,
    WorkflowSchedulerStatusResponse,
)
from backend.app.services.workflow_service import (
    STATUS_PENDING,
    TRIGGER_MANUAL,
    VALID_WORKFLOWS,
    execute_workflow,
    get_execution_by_id,
    get_execution_history,
    get_scheduler_status,
)

router = APIRouter(prefix="/workflows", tags=["Automated Workflows & Scheduling"])


@router.get(
    "/status",
    response_model=WorkflowSchedulerStatusResponse,
    summary="Get workflow scheduler operational status, registered jobs and active executions (Admin only)"
)
def api_get_workflow_scheduler_status(
    admin_user: User = Depends(require_admin),
):
    """
    Returns scheduler running state, timezone, registered cron jobs,
    next fire times, and currently active executions.
    """
    return get_scheduler_status()


@router.get(
    "/history",
    response_model=WorkflowHistoryResponse,
    summary="Get paginated operational workflow execution ledger (Admin only)"
)
def api_get_workflow_history(
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Items per page"),
    workflow_name: Optional[str] = Query(None, description="Filter by workflow identifier"),
    status: Optional[str] = Query(None, description="Filter by execution status"),
    admin_user: User = Depends(require_admin),
):
    """
    Fetches paginated workflow execution metadata from the SQLite ledger.
    Excludes sensitive customer data and stack traces.
    """
    total, items = get_execution_history(
        page=page,
        page_size=page_size,
        workflow_name=workflow_name,
        status=status,
    )
    total_pages = math.ceil(total / page_size) if total > 0 else 0
    return WorkflowHistoryResponse(
        total_records=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        items=items,
    )


@router.post(
    "/{workflow_name}/run",
    response_model=WorkflowRunResponse,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Trigger manual workflow execution asynchronously (Admin only)"
)
def api_trigger_workflow_run(
    workflow_name: str,
    background_tasks: BackgroundTasks,
    admin_user: User = Depends(require_admin),
):
    """
    Triggers execution of an eligible workflow in a non-blocking background task.
    Returns immediately with execution ID and PENDING status.
    """
    if workflow_name not in VALID_WORKFLOWS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unknown workflow '{workflow_name}'. Supported workflows: {sorted(list(VALID_WORKFLOWS))}",
        )

    execution_id = str(uuid.uuid4())
    started_at = datetime.now(timezone.utc).isoformat()

    # Enqueue background execution so HTTP request thread is NOT blocked
    background_tasks.add_task(
        execute_workflow,
        workflow_name=workflow_name,
        trigger_type=TRIGGER_MANUAL,
        execution_id=execution_id,
    )

    return WorkflowRunResponse(
        execution_id=execution_id,
        workflow_name=workflow_name,
        status=STATUS_PENDING,
        trigger_type=TRIGGER_MANUAL,
        started_at=started_at,
    )


@router.get(
    "/executions/{execution_id}",
    response_model=WorkflowExecutionRecord,
    summary="Get single workflow execution details by ID (Admin only)"
)
def api_get_workflow_execution_detail(
    execution_id: str,
    admin_user: User = Depends(require_admin),
):
    """
    Returns single execution status, timing, attempt count, and sanitized error if failed.
    """
    record = get_execution_by_id(execution_id)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Execution with ID '{execution_id}' not found.",
        )
    return record
