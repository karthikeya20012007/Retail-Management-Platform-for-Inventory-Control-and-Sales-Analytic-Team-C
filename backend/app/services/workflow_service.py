import json
import logging
import re
import sqlite3
import threading
import time
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Set, Tuple
from urllib.parse import urlparse

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.database import SessionLocal
from backend.app.models.product import Product

logger = logging.getLogger(__name__)

# Workflow Identifiers
WORKFLOW_DEMAND_FORECAST = "demand_forecast"
WORKFLOW_CUSTOMER_SEGMENTATION = "customer_segmentation"
WORKFLOW_RECOMMENDATION_REFRESH = "recommendation_refresh"
WORKFLOW_INVENTORY_SNAPSHOT = "inventory_snapshot"

VALID_WORKFLOWS: Set[str] = {
    WORKFLOW_DEMAND_FORECAST,
    WORKFLOW_CUSTOMER_SEGMENTATION,
    WORKFLOW_RECOMMENDATION_REFRESH,
    WORKFLOW_INVENTORY_SNAPSHOT,
}

# Status Constants
STATUS_PENDING = "PENDING"
STATUS_RUNNING = "RUNNING"
STATUS_SUCCESS = "SUCCESS"
STATUS_FAILED = "FAILED"
STATUS_SKIPPED = "SKIPPED"

# Trigger Types
TRIGGER_SCHEDULED = "SCHEDULED"
TRIGGER_MANUAL = "MANUAL"

# Concurrency Guard (Single-Instance in-memory guard)
_running_workflows: Set[str] = set()
_concurrency_lock = threading.RLock()

# APScheduler Singleton
_scheduler: Optional[BackgroundScheduler] = None
_scheduler_lock = threading.RLock()


# ============================================================================
# 1. Error Message Sanitization
# ============================================================================

def sanitize_error_message(message: str) -> str:
    """Removes sensitive credentials, connection URIs, and passwords from errors."""
    if not message:
        return ""
    # Redact connection URIs like postgresql://user:pass@host:port/db
    sanitized = re.sub(r"://([^:]+):([^@]+)@", r"://\1:***@", message)
    # Redact potential password/secret assignments
    sanitized = re.sub(r"(password|secret|token|jwt)=([^\s,;]+)", r"\1=***", sanitized, flags=re.IGNORECASE)
    # Truncate to reasonable length for API storage
    return sanitized[:500]


# ============================================================================
# 2. Execution Ledger (Lightweight SQLite Persistence)
# ============================================================================

def resolve_ledger_db_path(raw_path: Optional[str] = None) -> str:
    """Normalizes sqlite:/// URI or plain filesystem path for sqlite3."""
    target = raw_path or settings.SCHEDULER_EXECUTION_LEDGER_PATH
    if target.startswith("sqlite:///"):
        return target.replace("sqlite:///", "")
    return target


def init_execution_ledger(db_path: Optional[str] = None) -> None:
    """Initializes the operational execution ledger SQLite schema."""
    target_path = resolve_ledger_db_path(db_path)
    conn = sqlite3.connect(target_path, check_same_thread=False)
    try:
        with conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS workflow_executions (
                    execution_id TEXT PRIMARY KEY,
                    workflow_name TEXT NOT NULL,
                    status TEXT NOT NULL,
                    trigger_type TEXT NOT NULL,
                    attempt INTEGER NOT NULL DEFAULT 1,
                    started_at TEXT NOT NULL,
                    completed_at TEXT,
                    duration_ms INTEGER,
                    error_message TEXT,
                    result_summary TEXT
                );
                """
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_workflow_name ON workflow_executions(workflow_name);"
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_status ON workflow_executions(status);"
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_started_at ON workflow_executions(started_at DESC);"
            )
    finally:
        conn.close()


def record_execution_start(
    execution_id: str,
    workflow_name: str,
    trigger_type: str,
    attempt: int = 1,
    started_at: Optional[str] = None,
    db_path: Optional[str] = None,
) -> None:
    """Records the initiation of a workflow run in the ledger."""
    init_execution_ledger(db_path)
    target_path = resolve_ledger_db_path(db_path)
    conn = sqlite3.connect(target_path, check_same_thread=False)
    ts = started_at or datetime.now(timezone.utc).isoformat()
    try:
        with conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO workflow_executions (
                    execution_id, workflow_name, status, trigger_type, attempt, started_at
                ) VALUES (?, ?, ?, ?, ?, ?)
                """,
                (execution_id, workflow_name, STATUS_RUNNING, trigger_type, attempt, ts),
            )
    finally:
        conn.close()


def update_execution_attempt(
    execution_id: str,
    attempt: int,
    error_message: Optional[str] = None,
    db_path: Optional[str] = None,
) -> None:
    """Updates attempt count and latest transient failure message."""
    target_path = resolve_ledger_db_path(db_path)
    conn = sqlite3.connect(target_path, check_same_thread=False)
    sanitized = sanitize_error_message(error_message) if error_message else None
    try:
        with conn:
            conn.execute(
                """
                UPDATE workflow_executions
                SET attempt = ?, error_message = ?
                WHERE execution_id = ?
                """,
                (attempt, sanitized, execution_id),
            )
    finally:
        conn.close()


def record_execution_finish(
    execution_id: str,
    status: str,
    duration_ms: int,
    attempt: int,
    error_message: Optional[str] = None,
    result_summary: Optional[Dict[str, Any]] = None,
    completed_at: Optional[str] = None,
    db_path: Optional[str] = None,
) -> None:
    """Finalizes an execution record with terminal status and performance timing."""
    target_path = resolve_ledger_db_path(db_path)
    conn = sqlite3.connect(target_path, check_same_thread=False)
    ts = completed_at or datetime.now(timezone.utc).isoformat()
    sanitized = sanitize_error_message(error_message) if error_message else None
    summary_json = json.dumps(result_summary, default=str) if result_summary is not None else None
    try:
        with conn:
            conn.execute(
                """
                UPDATE workflow_executions
                SET status = ?, completed_at = ?, duration_ms = ?, attempt = ?, error_message = ?, result_summary = ?
                WHERE execution_id = ?
                """,
                (status, ts, duration_ms, attempt, sanitized, summary_json, execution_id),
            )
    finally:
        conn.close()


def get_execution_history(
    page: int = 1,
    page_size: int = 20,
    workflow_name: Optional[str] = None,
    status: Optional[str] = None,
    db_path: Optional[str] = None,
) -> Tuple[int, List[Dict[str, Any]]]:
    """Retrieves paginated workflow execution records from the ledger."""
    init_execution_ledger(db_path)
    target_path = resolve_ledger_db_path(db_path)
    conn = sqlite3.connect(target_path, check_same_thread=False)
    conn.row_factory = sqlite3.Row

    conditions = []
    params: List[Any] = []

    if workflow_name:
        conditions.append("workflow_name = ?")
        params.append(workflow_name)
    if status:
        conditions.append("status = ?")
        params.append(status)

    where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""

    try:
        with conn:
            cur = conn.cursor()
            cur.execute(f"SELECT COUNT(*) FROM workflow_executions {where_clause}", params)
            total = cur.fetchone()[0]

            offset = max(0, (page - 1) * page_size)
            query = f"""
                SELECT execution_id, workflow_name, status, trigger_type, attempt,
                       started_at, completed_at, duration_ms, error_message, result_summary
                FROM workflow_executions
                {where_clause}
                ORDER BY started_at DESC
                LIMIT ? OFFSET ?
            """
            cur.execute(query, params + [page_size, offset])
            rows = cur.fetchall()

            items = []
            for r in rows:
                item = dict(r)
                if item.get("result_summary"):
                    try:
                        item["result_summary"] = json.loads(item["result_summary"])
                    except Exception:
                        pass
                items.append(item)

            return total, items
    finally:
        conn.close()


def get_execution_by_id(execution_id: str, db_path: Optional[str] = None) -> Optional[Dict[str, Any]]:
    """Fetches a specific execution record by identifier."""
    init_execution_ledger(db_path)
    target_path = resolve_ledger_db_path(db_path)
    conn = sqlite3.connect(target_path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        with conn:
            cur = conn.cursor()
            cur.execute(
                """
                SELECT execution_id, workflow_name, status, trigger_type, attempt,
                       started_at, completed_at, duration_ms, error_message, result_summary
                FROM workflow_executions
                WHERE execution_id = ?
                """,
                (execution_id,),
            )
            row = cur.fetchone()
            if not row:
                return None
            item = dict(row)
            if item.get("result_summary"):
                try:
                    item["result_summary"] = json.loads(item["result_summary"])
                except Exception:
                    pass
            return item
    finally:
        conn.close()


# ============================================================================
# 3. Concurrency Guards
# ============================================================================

def is_workflow_running(workflow_name: str) -> bool:
    """Checks whether the specified workflow is currently active."""
    with _concurrency_lock:
        return workflow_name in _running_workflows


def acquire_workflow_guard(workflow_name: str) -> bool:
    """Attempts to acquire the single-instance execution guard."""
    with _concurrency_lock:
        if workflow_name in _running_workflows:
            return False
        _running_workflows.add(workflow_name)
        return True


def release_workflow_guard(workflow_name: str) -> None:
    """Releases the execution guard."""
    with _concurrency_lock:
        _running_workflows.discard(workflow_name)


# ============================================================================
# 4. Underlying Service Orchestration Tasks
# ============================================================================

def run_demand_forecast_workflow(db: Optional[Session] = None) -> Dict[str, Any]:
    """
    Executes demand forecasting across active products.
    Delegates to existing inventory_service.get_product_demand_forecast,
    which automatically logs to MLflow Demand Forecaster experiment and registry.
    """
    from backend.app.services.inventory_service import get_product_demand_forecast

    should_close = False
    if db is None:
        db = SessionLocal()
        should_close = True

    try:
        stmt = (
            select(Product.id)
            .where(Product.is_published.is_(True))
            .order_by(Product.id.asc())
            .limit(50)
        )
        product_ids = db.execute(stmt).scalars().all()

        forecasted_count = 0
        forecast_summaries = []

        for pid in product_ids:
            try:
                res = get_product_demand_forecast(
                    db=db,
                    product_id=pid,
                    forecast_horizon_days=14,
                    historical_window_days=90,
                )
                forecasted_count += 1
                forecast_summaries.append(
                    {
                        "product_id": str(pid),
                        "total_predicted": res.total_predicted_demand,
                        "accuracy": res.evaluation_accuracy,
                    }
                )
            except Exception as item_err:
                logger.warning(
                    "Forecast for product %s failed during batch: %s",
                    pid,
                    sanitize_error_message(str(item_err)),
                )

        return {
            "products_evaluated": len(product_ids),
            "products_forecasted": forecasted_count,
            "forecast_horizon_days": 14,
            "sample_forecasts": forecast_summaries[:5],
        }
    finally:
        if should_close:
            db.close()


def run_customer_segmentation_workflow(db: Optional[Session] = None) -> Dict[str, Any]:
    """
    Executes customer segmentation RFM + K-Means pipeline.
    Delegates to existing customer_analytics_service.segment_customers,
    which automatically logs to MLflow Customer Segmenter experiment and registry.
    """
    from backend.app.services.customer_analytics_service import segment_customers

    should_close = False
    if db is None:
        db = SessionLocal()
        should_close = True

    try:
        resp = segment_customers(db=db, observation_window_days=365)
        return {
            "total_customers_analyzed": resp.total_customers_analyzed,
            "selected_k": resp.selected_k,
            "silhouette_score": resp.silhouette_score,
            "segments_count": len(resp.segments),
        }
    finally:
        if should_close:
            db.close()


def run_recommendation_refresh_workflow(db: Optional[Session] = None) -> Dict[str, Any]:
    """
    Executes recommendation holdout evaluation and similarity matrix refresh.
    Delegates to existing recommendation_service methods,
    which automatically log to MLflow Recommendation Engine experiment and registry.
    """
    from backend.app.services.recommendation_service import (
        build_collaborative_similarity_matrix,
        evaluate_recommendation_quality,
    )

    should_close = False
    if db is None:
        db = SessionLocal()
        should_close = True

    try:
        eval_resp = evaluate_recommendation_quality(db=db, k=5, train_ratio=0.8)
        prod_to_idx, idx_to_prod, sim_matrix, _ = build_collaborative_similarity_matrix(db=db)

        return {
            "hybrid_exact_hit_rate": eval_resp.hybrid_exact_hit_rate,
            "lift_over_popularity": eval_resp.lift_over_popularity,
            "evaluated_customers_count": eval_resp.evaluated_customers_count,
            "active_catalog_products": len(idx_to_prod),
        }
    finally:
        if should_close:
            db.close()


def run_inventory_snapshot_workflow(db: Optional[Session] = None) -> Dict[str, Any]:
    """
    Captures platform-wide inventory health, valuation, and turnover snapshot.
    Delegates to existing inventory_service methods.
    Does NOT modify PostgreSQL schema or create new tables.
    """
    from backend.app.services.inventory_service import (
        get_inventory_summary,
        get_inventory_turnover,
        get_low_stock_alerts,
    )

    should_close = False
    if db is None:
        db = SessionLocal()
        should_close = True

    try:
        summary = get_inventory_summary(db=db)
        alerts = get_low_stock_alerts(db=db)
        turnover = get_inventory_turnover(db=db, period_days=90)

        return {
            "total_products": summary.total_products,
            "total_units_in_stock": summary.total_units_in_stock,
            "total_inventory_cost_value": float(summary.total_inventory_cost_value),
            "cost_coverage_percentage": summary.cost_coverage_percentage,
            "low_stock_products_count": summary.low_stock_products_count,
            "out_of_stock_products_count": summary.out_of_stock_products_count,
            "low_stock_alerts_count": alerts.total_alerts,
            "turnover_ratio": turnover.turnover_ratio,
            "valuation_status": summary.valuation_status,
        }
    finally:
        if should_close:
            db.close()


# Mapping of identifiers to worker dispatchers
WORKFLOW_RUNNERS = {
    WORKFLOW_DEMAND_FORECAST: run_demand_forecast_workflow,
    WORKFLOW_CUSTOMER_SEGMENTATION: run_customer_segmentation_workflow,
    WORKFLOW_RECOMMENDATION_REFRESH: run_recommendation_refresh_workflow,
    WORKFLOW_INVENTORY_SNAPSHOT: run_inventory_snapshot_workflow,
}


# ============================================================================
# 5. Core Execution Engine with Retry Policy & Resilience
# ============================================================================

def execute_workflow(
    workflow_name: str,
    trigger_type: str = TRIGGER_MANUAL,
    execution_id: Optional[str] = None,
    db: Optional[Session] = None,
    ledger_path: Optional[str] = None,
    max_retries: Optional[int] = None,
    retry_delay_seconds: Optional[float] = None,
) -> Dict[str, Any]:
    """
    Executes a workflow with concurrency prevention, automatic retry up to
    max attempts, performance measurement, sanitized error capture, and ledger tracking.
    Never raises an uncaught exception out to the caller.
    """
    exec_id = execution_id or str(uuid.uuid4())

    if workflow_name not in VALID_WORKFLOWS:
        err = f"Unknown workflow '{workflow_name}'. Supported workflows: {sorted(list(VALID_WORKFLOWS))}"
        record_execution_start(exec_id, workflow_name, trigger_type, attempt=1, db_path=ledger_path)
        record_execution_finish(
            exec_id,
            status=STATUS_FAILED,
            duration_ms=0,
            attempt=1,
            error_message=err,
            db_path=ledger_path,
        )
        return {
            "execution_id": exec_id,
            "workflow_name": workflow_name,
            "status": STATUS_FAILED,
            "attempt": 1,
            "duration_ms": 0,
            "error": err,
        }

    # Acquire concurrency guard
    if not acquire_workflow_guard(workflow_name):
        msg = f"Workflow '{workflow_name}' is already currently executing. Skipping duplicate trigger."
        logger.warning(msg)
        record_execution_start(exec_id, workflow_name, trigger_type, attempt=1, db_path=ledger_path)
        record_execution_finish(
            exec_id,
            status=STATUS_SKIPPED,
            duration_ms=0,
            attempt=1,
            error_message=msg,
            db_path=ledger_path,
        )
        return {
            "execution_id": exec_id,
            "workflow_name": workflow_name,
            "status": STATUS_SKIPPED,
            "attempt": 1,
            "duration_ms": 0,
            "error": msg,
        }

    retries_limit = max_retries if max_retries is not None else settings.SCHEDULER_MAX_RETRIES
    delay_sec = retry_delay_seconds if retry_delay_seconds is not None else settings.SCHEDULER_RETRY_DELAY_SECONDS

    record_execution_start(exec_id, workflow_name, trigger_type, attempt=1, db_path=ledger_path)
    start_time = time.perf_counter()

    runner = WORKFLOW_RUNNERS[workflow_name]
    last_error = ""

    try:
        for attempt in range(1, retries_limit + 1):
            try:
                logger.info(
                    "Executing workflow %s (attempt %d/%d, trigger=%s)",
                    workflow_name,
                    attempt,
                    retries_limit,
                    trigger_type,
                )
                result = runner(db=db)
                duration_ms = int((time.perf_counter() - start_time) * 1000)
                record_execution_finish(
                    exec_id,
                    status=STATUS_SUCCESS,
                    duration_ms=duration_ms,
                    attempt=attempt,
                    result_summary=result,
                    db_path=ledger_path,
                )
                logger.info(
                    "Workflow %s succeeded on attempt %d in %d ms",
                    workflow_name,
                    attempt,
                    duration_ms,
                )
                return {
                    "execution_id": exec_id,
                    "workflow_name": workflow_name,
                    "status": STATUS_SUCCESS,
                    "attempt": attempt,
                    "duration_ms": duration_ms,
                    "result": result,
                }
            except Exception as exc:
                last_error = sanitize_error_message(str(exc))
                logger.error(
                    "Workflow %s attempt %d/%d encountered error: %s",
                    workflow_name,
                    attempt,
                    retries_limit,
                    last_error,
                    exc_info=True,
                )
                if attempt < retries_limit:
                    update_execution_attempt(exec_id, attempt=attempt + 1, error_message=last_error, db_path=ledger_path)
                    if delay_sec > 0:
                        time.sleep(delay_sec)

        # Retries exhausted -> mark as FAILED
        duration_ms = int((time.perf_counter() - start_time) * 1000)
        record_execution_finish(
            exec_id,
            status=STATUS_FAILED,
            duration_ms=duration_ms,
            attempt=retries_limit,
            error_message=last_error,
            db_path=ledger_path,
        )
        return {
            "execution_id": exec_id,
            "workflow_name": workflow_name,
            "status": STATUS_FAILED,
            "attempt": retries_limit,
            "duration_ms": duration_ms,
            "error": last_error,
        }
    finally:
        release_workflow_guard(workflow_name)


# ============================================================================
# 6. APScheduler Lifecycle & Job Registration
# ============================================================================

def get_scheduler() -> BackgroundScheduler:
    """Returns or initializes the APScheduler BackgroundScheduler singleton."""
    global _scheduler
    with _scheduler_lock:
        if _scheduler is None:
            _scheduler = BackgroundScheduler(timezone=settings.SCHEDULER_TIMEZONE)
        return _scheduler


def register_scheduled_jobs(scheduler: BackgroundScheduler) -> None:
    """
    Registers the 4 production scheduled jobs onto the BackgroundScheduler:
    - Job 1: Daily Demand Forecast (02:00 UTC)
    - Job 2: Weekly Customer Segmentation (Sunday 03:00 UTC)
    - Job 3: Daily Recommendation Refresh (04:00 UTC)
    - Job 4: Hourly Inventory Snapshot (hourly at :00)
    """
    tz = settings.SCHEDULER_TIMEZONE

    # Job 1: Demand Forecast at 02:00 UTC Daily
    scheduler.add_job(
        func=execute_workflow,
        args=[WORKFLOW_DEMAND_FORECAST, TRIGGER_SCHEDULED],
        trigger=CronTrigger(hour=2, minute=0, timezone=tz),
        id=WORKFLOW_DEMAND_FORECAST,
        name="Daily Demand Forecasting (EWMA)",
        replace_existing=True,
        max_instances=1,
    )

    # Job 2: Customer Segmentation at Sunday 03:00 UTC Weekly
    scheduler.add_job(
        func=execute_workflow,
        args=[WORKFLOW_CUSTOMER_SEGMENTATION, TRIGGER_SCHEDULED],
        trigger=CronTrigger(day_of_week="sun", hour=3, minute=0, timezone=tz),
        id=WORKFLOW_CUSTOMER_SEGMENTATION,
        name="Weekly Customer Segmentation (RFM + K-Means)",
        replace_existing=True,
        max_instances=1,
    )

    # Job 3: Recommendation Refresh at 04:00 UTC Daily
    scheduler.add_job(
        func=execute_workflow,
        args=[WORKFLOW_RECOMMENDATION_REFRESH, TRIGGER_SCHEDULED],
        trigger=CronTrigger(hour=4, minute=0, timezone=tz),
        id=WORKFLOW_RECOMMENDATION_REFRESH,
        name="Daily Recommendation Matrix & Offline Evaluation",
        replace_existing=True,
        max_instances=1,
    )

    # Job 4: Inventory Snapshot Hourly at :00
    scheduler.add_job(
        func=execute_workflow,
        args=[WORKFLOW_INVENTORY_SNAPSHOT, TRIGGER_SCHEDULED],
        trigger=CronTrigger(minute=0, timezone=tz),
        id=WORKFLOW_INVENTORY_SNAPSHOT,
        name="Hourly Inventory Valuation & Turnover Snapshot",
        replace_existing=True,
        max_instances=1,
    )


def start_scheduler() -> bool:
    """
    Starts the background scheduler singleton if enabled.
    Guarantees idempotency (never starts multiple instances).
    """
    if not settings.SCHEDULER_ENABLED:
        logger.info("Scheduler is disabled via SCHEDULER_ENABLED=False configuration.")
        return False

    with _scheduler_lock:
        sched = get_scheduler()
        if sched.running:
            logger.info("Scheduler is already running.")
            return True

        register_scheduled_jobs(sched)
        sched.start()
        logger.info("APScheduler BackgroundScheduler started successfully (timezone=%s).", settings.SCHEDULER_TIMEZONE)
        return True


def shutdown_scheduler(wait: bool = False) -> bool:
    """Safely terminates the scheduler thread pool on application shutdown."""
    global _scheduler
    with _scheduler_lock:
        if _scheduler is not None and _scheduler.running:
            _scheduler.shutdown(wait=wait)
            logger.info("APScheduler BackgroundScheduler stopped cleanly.")
            _scheduler = None
            return True
        return False


def get_scheduler_status() -> Dict[str, Any]:
    """Provides operational diagnostics and next-run times for admin monitoring."""
    sched = get_scheduler()
    is_running = sched.running if sched else False

    jobs_info = []
    if sched:
        for job in sched.get_jobs():
            next_run_time = getattr(job, "next_run_time", None)
            next_run = next_run_time.isoformat() if next_run_time else None
            jobs_info.append(
                {
                    "job_id": job.id,
                    "name": job.name,
                    "workflow_name": job.args[0] if job.args else job.id,
                    "trigger": str(job.trigger),
                    "next_run_time": next_run,
                }
            )

    with _concurrency_lock:
        active_workflows = sorted(list(_running_workflows))

    return {
        "scheduler_enabled": settings.SCHEDULER_ENABLED,
        "scheduler_running": is_running,
        "timezone": settings.SCHEDULER_TIMEZONE,
        "registered_jobs_count": len(jobs_info),
        "registered_jobs": jobs_info,
        "currently_running_workflows": active_workflows,
    }
