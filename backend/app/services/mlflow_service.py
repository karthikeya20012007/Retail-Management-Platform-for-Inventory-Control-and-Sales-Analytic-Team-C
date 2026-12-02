import json
import logging
import os
import tempfile
import time
import uuid
from typing import Any, Dict, List, Optional
from datetime import datetime, timezone

from backend.app.core.config import settings

logger = logging.getLogger(__name__)

# Ensure MLflow 3.x permits the filesystem backend
os.environ["MLFLOW_ALLOW_FILE_STORE"] = "true"
os.environ["MLFLOW_DISABLE_AGENT_HINT"] = "1"

# Global lazy client cache
_client = None
_mlflow_available = None


def is_mlflow_available() -> bool:
    """
    Checks if the MLflow library can be imported and initialized.
    Gracefully returns False if unavailable.
    """
    global _mlflow_available
    if _mlflow_available is not None:
        return _mlflow_available

    try:
        import mlflow
        _mlflow_available = True
    except Exception as e:
        logger.warning(f"MLflow is not available: {e}")
        _mlflow_available = False

    return _mlflow_available


def get_mlflow_client():
    """
    Returns an initialized MlflowClient instance using the configured tracking URI.
    Returns None if MLflow cannot be initialized.
    """
    global _client
    if not is_mlflow_available():
        return None

    if _client is not None:
        return _client

    try:
        import mlflow
        from mlflow.tracking import MlflowClient

        tracking_uri = getattr(settings, "MLFLOW_TRACKING_URI", "file:./mlruns")
        mlflow.set_tracking_uri(tracking_uri)
        _client = MlflowClient(tracking_uri)
        return _client
    except Exception as e:
        logger.warning(f"Failed to initialize MlflowClient at '{getattr(settings, 'MLFLOW_TRACKING_URI', 'file:./mlruns')}': {e}")
        return None


def get_experiment_prefix() -> str:
    """Returns the configured experiment prefix."""
    return getattr(settings, "MLFLOW_EXPERIMENT_PREFIX", "shopsense")


# Standard Experiment Names
def get_forecasting_experiment_name() -> str:
    return f"{get_experiment_prefix()}-demand-forecasting"


def get_segmentation_experiment_name() -> str:
    return f"{get_experiment_prefix()}-customer-segmentation"


def get_recommendation_experiment_name() -> str:
    return f"{get_experiment_prefix()}-recommendation-engine"


# Standard Model Names in Registry
MODEL_DEMAND_FORECASTER = "ShopSense-DemandForecaster"
MODEL_CUSTOMER_SEGMENTER = "ShopSense-CustomerSegmenter"
MODEL_RECOMMENDATION_ENGINE = "ShopSense-RecommendationEngine"


def get_or_create_experiment(experiment_name: str) -> Optional[str]:
    """
    Retrieves or creates an MLflow experiment by name.
    Returns the experiment_id, or None if MLflow operations fail.
    """
    client = get_mlflow_client()
    if not client:
        return None

    try:
        exp = client.get_experiment_by_name(experiment_name)
        if exp:
            return exp.experiment_id
        return client.create_experiment(experiment_name)
    except Exception as e:
        logger.warning(f"Failed to get or create MLflow experiment '{experiment_name}': {e}")
        return None


def start_mlflow_run(
    experiment_name: str,
    run_name: Optional[str] = None,
    tags: Optional[Dict[str, str]] = None,
) -> Optional[str]:
    """
    Creates an MLflow run in the specified experiment and returns its run_id.
    Returns None if MLflow is unavailable or an error occurs.
    """
    client = get_mlflow_client()
    if not client:
        return None

    try:
        exp_id = get_or_create_experiment(experiment_name)
        if not exp_id:
            return None

        run = client.create_run(experiment_id=exp_id, run_name=run_name, tags=tags)
        return run.info.run_id
    except Exception as e:
        logger.warning(f"Failed to start MLflow run for experiment '{experiment_name}': {e}")
        return None


def log_run_params(run_id: str, params: Dict[str, Any]) -> bool:
    """Logs parameter key-value pairs to an active MLflow run."""
    client = get_mlflow_client()
    if not client or not run_id:
        return False

    try:
        for k, v in params.items():
            val_str = str(v) if v is not None else "None"
            client.log_param(run_id, k, val_str)
        return True
    except Exception as e:
        logger.warning(f"Failed to log params to run {run_id}: {e}")
        return False


def log_run_metrics(run_id: str, metrics: Dict[str, Optional[float]], step: Optional[int] = None) -> bool:
    """Logs metric key-value pairs to an active MLflow run, ignoring None values."""
    client = get_mlflow_client()
    if not client or not run_id:
        return False

    try:
        for k, v in metrics.items():
            if v is not None:
                client.log_metric(run_id, k, float(v), step=step)
        return True
    except Exception as e:
        logger.warning(f"Failed to log metrics to run {run_id}: {e}")
        return False


def log_json_artifact(run_id: str, data: Any, artifact_filename: str) -> bool:
    """Serializes data to a temporary JSON file and logs it as an artifact."""
    client = get_mlflow_client()
    if not client or not run_id:
        return False

    try:
        with tempfile.TemporaryDirectory() as tmp_dir:
            tmp_path = os.path.join(tmp_dir, artifact_filename)
            with open(tmp_path, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2, default=str)
            client.log_artifact(run_id, tmp_path)
        return True
    except Exception as e:
        logger.warning(f"Failed to log JSON artifact '{artifact_filename}' to run {run_id}: {e}")
        return False


def end_mlflow_run(run_id: str, status: str = "FINISHED") -> bool:
    """Terminates an MLflow run."""
    client = get_mlflow_client()
    if not client or not run_id:
        return False

    try:
        client.set_terminated(run_id, status=status)
        return True
    except Exception as e:
        logger.warning(f"Failed to terminate MLflow run {run_id}: {e}")
        return False


def register_model(
    model_name: str,
    run_id: str,
    tags: Optional[Dict[str, str]] = None,
    alias: Optional[str] = "candidate",
    description: Optional[str] = None,
) -> Optional[str]:
    """
    Registers a model version in the MLflow Model Registry linked to a run.
    Applies semantic tags and version aliases (e.g. 'candidate', 'production').
    Returns the created version string, or None on failure.
    """
    client = get_mlflow_client()
    if not client or not run_id:
        return None

    try:
        # 1. Ensure registered model exists
        try:
            client.create_registered_model(model_name, tags=tags, description=description)
        except Exception:
            # Model already registered, update description if needed
            pass

        # 2. Fetch run artifact URI
        run = client.get_run(run_id)
        source_uri = run.info.artifact_uri

        # 3. Create model version
        mv = client.create_model_version(
            name=model_name,
            source=source_uri,
            run_id=run_id,
            tags=tags,
            description=description,
        )

        # 4. Set version alias if supported
        if alias:
            try:
                client.set_registered_model_alias(model_name, alias, mv.version)
            except Exception as e:
                logger.debug(f"Registered model alias '{alias}' could not be applied: {e}")

        return str(mv.version)
    except Exception as e:
        logger.warning(f"Failed to register model '{model_name}' for run {run_id}: {e}")
        return None


def get_registered_model_versions(model_name: str) -> List[Dict[str, Any]]:
    """Retrieves all versions of a registered model."""
    client = get_mlflow_client()
    if not client:
        return []

    try:
        versions = client.search_model_versions(f"name = '{model_name}'")
        return [
            {
                "version": mv.version,
                "creation_timestamp": mv.creation_timestamp,
                "current_stage": getattr(mv, "current_stage", "None"),
                "run_id": mv.run_id,
                "status": mv.status,
                "tags": mv.tags,
                "aliases": getattr(mv, "aliases", []),
            }
            for mv in versions
        ]
    except Exception as e:
        logger.warning(f"Failed to retrieve registered model versions for '{model_name}': {e}")
        return []


_diagnostics_cache: Optional[Dict[str, Any]] = None
_diagnostics_cache_time: float = 0.0
_DIAGNOSTICS_TTL_SECONDS: float = 30.0


def get_mlflow_diagnostics(force_refresh: bool = False) -> Dict[str, Any]:
    """Returns platform MLflow tracking diagnostics for administrative oversight (cached for 30s)."""
    global _diagnostics_cache, _diagnostics_cache_time
    now = time.time()
    if not force_refresh and _diagnostics_cache is not None and (now - _diagnostics_cache_time) < _DIAGNOSTICS_TTL_SECONDS:
        return _diagnostics_cache

    client = get_mlflow_client()
    available = is_mlflow_available() and client is not None

    experiments_info = []
    registered_models_info = []

    if available:
        for exp_fn in [get_forecasting_experiment_name, get_segmentation_experiment_name, get_recommendation_experiment_name]:
            name = exp_fn()
            exp_id = get_or_create_experiment(name)
            experiments_info.append({"name": name, "experiment_id": exp_id})

        for m_name in [MODEL_DEMAND_FORECASTER, MODEL_CUSTOMER_SEGMENTER, MODEL_RECOMMENDATION_ENGINE]:
            versions = get_registered_model_versions(m_name)
            registered_models_info.append({
                "model_name": m_name,
                "version_count": len(versions),
                "versions": versions[:5],
            })

    result = {
        "is_available": available,
        "tracking_uri": getattr(settings, "MLFLOW_TRACKING_URI", "file:./mlruns"),
        "experiment_prefix": get_experiment_prefix(),
        "experiments": experiments_info,
        "registered_models": registered_models_info,
    }
    _diagnostics_cache = result
    _diagnostics_cache_time = now
    return result



# ============================================================================
# High-Level Component Tracking Functions (Safe, Graceful, Non-Blocking)
# ============================================================================

import concurrent.futures

_mlflow_executor = concurrent.futures.ThreadPoolExecutor(
    max_workers=1, thread_name_prefix="mlflow_tracker"
)

def track_demand_forecasting_run(
    product_id: uuid.UUID,
    product_title: str,
    alpha: float,
    forecast_horizon_days: int,
    historical_window_days: int,
    train_ratio: float,
    wmape: Optional[float],
    accuracy: Optional[float],
    n_train: int,
    n_test: int,
    historical_daily_avg: float,
    total_predicted: float,
    avg_predicted: float,
    daily_forecasts: List[Dict[str, Any]],
    status: str,
    sync: bool = True,
) -> Optional[str]:
    """
    Tracks a Demand Forecasting execution in MLflow:
    - Experiment: {prefix}-demand-forecasting
    - Model: ShopSense-DemandForecaster
    - Logs parameters, metrics, and forecast summary artifact.
    - Gracefully catches all exceptions to ensure zero production interruption.
    """
    if not is_mlflow_available():
        return None

    if not sync:
        kwargs = {
            "product_id": product_id,
            "product_title": product_title,
            "alpha": alpha,
            "forecast_horizon_days": forecast_horizon_days,
            "historical_window_days": historical_window_days,
            "train_ratio": train_ratio,
            "wmape": wmape,
            "accuracy": accuracy,
            "n_train": n_train,
            "n_test": n_test,
            "historical_daily_avg": historical_daily_avg,
            "total_predicted": total_predicted,
            "avg_predicted": avg_predicted,
            "daily_forecasts": daily_forecasts,
            "status": status,
            "sync": True,
        }
        try:
            if _mlflow_executor._work_queue.qsize() < 2:
                _mlflow_executor.submit(track_demand_forecasting_run, **kwargs)
        except Exception:
            pass
        return "async-dispatched"

    try:
        exp_name = get_forecasting_experiment_name()
        run_name = f"forecast-{str(product_id)[:8]}-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}"

        tags = {
            "project": "shopsense",
            "component": "demand_forecasting",
            "milestone": "3",
            "algorithm": "EWMA",
            "product_id": str(product_id),
            "status": status,
        }

        run_id = start_mlflow_run(experiment_name=exp_name, run_name=run_name, tags=tags)
        if not run_id:
            return None

        # 1. Log parameters
        params = {
            "alpha": alpha,
            "forecast_horizon_days": forecast_horizon_days,
            "historical_window_days": historical_window_days,
            "train_ratio": train_ratio,
            "model_type": "EXPONENTIAL_SMOOTHING",
            "product_id": str(product_id),
            "product_title": product_title,
        }
        log_run_params(run_id, params)

        # 2. Log metrics
        metrics = {
            "wmape": wmape,
            "accuracy": accuracy,
            "training_samples": float(n_train),
            "test_samples": float(n_test),
            "historical_daily_avg": historical_daily_avg,
            "total_predicted_demand": total_predicted,
            "avg_predicted_demand": avg_predicted,
        }
        log_run_metrics(run_id, metrics)

        # 3. Log artifact
        artifact_data = {
            "product_id": str(product_id),
            "product_title": product_title,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "status": status,
            "parameters": params,
            "metrics": {k: v for k, v in metrics.items() if v is not None},
            "daily_forecasts": daily_forecasts,
        }
        log_json_artifact(run_id, artifact_data, "forecast_summary.json")

        end_mlflow_run(run_id, status="FINISHED")

        # 4. Register model in registry
        register_model(
            model_name=MODEL_DEMAND_FORECASTER,
            run_id=run_id,
            tags=tags,
            alias="candidate",
            description=f"EWMA Demand Forecaster (alpha={alpha}, window={historical_window_days}d)",
        )

        return run_id
    except Exception as e:
        logger.warning(f"Error during MLflow demand forecasting tracking: {e}")
        return None


def track_customer_segmentation_run(
    selected_k: int,
    candidate_scores: List[Any],
    silhouette: Optional[float],
    davies_bouldin: Optional[float],
    calinski_harabasz: Optional[float],
    stability_score: Optional[float],
    n_active: int,
    total_customers: int,
    feature_set: List[str],
    cluster_profiles: List[Any],
    fitted_kmeans: Optional[Any] = None,
    sync: bool = True,
) -> Optional[str]:
    """
    Tracks a Customer Segmentation RFM + K-Means execution in MLflow:
    - Experiment: {prefix}-customer-segmentation
    - Model: ShopSense-CustomerSegmenter
    - Logs K-Means hyperparameters, clustering quality metrics, and cluster summaries.
    - Never logs individual customer identities, names, or emails (zero PII).
    """
    if not is_mlflow_available():
        return None

    if not sync:
        kwargs = {
            "selected_k": selected_k,
            "candidate_scores": candidate_scores,
            "silhouette": silhouette,
            "davies_bouldin": davies_bouldin,
            "calinski_harabasz": calinski_harabasz,
            "stability_score": stability_score,
            "n_active": n_active,
            "total_customers": total_customers,
            "feature_set": feature_set,
            "cluster_profiles": cluster_profiles,
            "fitted_kmeans": fitted_kmeans,
            "sync": True,
        }
        try:
            if _mlflow_executor._work_queue.qsize() < 2:
                _mlflow_executor.submit(track_customer_segmentation_run, **kwargs)
        except Exception:
            pass
        return "async-dispatched"

    try:
        exp_name = get_segmentation_experiment_name()
        run_name = f"segmentation-k{selected_k}-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}"

        tags = {
            "project": "shopsense",
            "component": "customer_segmentation",
            "milestone": "3",
            "algorithm": "kmeans",
            "scaler": "StandardScaler",
            "selected_k": str(selected_k),
        }

        run_id = start_mlflow_run(experiment_name=exp_name, run_name=run_name, tags=tags)
        if not run_id:
            return None

        # 1. Log parameters
        params = {
            "n_clusters": selected_k,
            "random_state": 42,
            "n_init": 10,
            "feature_count": len(feature_set),
            "transformation": "log1p",
            "scaler": "StandardScaler",
            "algorithm": "KMeans",
        }
        log_run_params(run_id, params)

        # 2. Log metrics
        metrics = {
            "silhouette_score": silhouette,
            "davies_bouldin_index": davies_bouldin,
            "calinski_harabasz_score": calinski_harabasz,
            "stability_score_ari": stability_score,
            "active_customers_count": float(n_active),
            "total_customers_count": float(total_customers),
        }
        log_run_metrics(run_id, metrics)

        # 3. Log lightweight evaluation artifacts (anonymized aggregate only)
        candidates_data = [
            {
                "k": getattr(c, "k", None),
                "inertia": getattr(c, "inertia", None),
                "silhouette_score": getattr(c, "silhouette_score", None),
                "davies_bouldin_index": getattr(c, "davies_bouldin_index", None),
            }
            for c in candidate_scores
        ]
        clusters_data = [
            {
                "cluster_id": getattr(cp, "cluster_id", None),
                "segment_label": getattr(cp, "segment_label", None),
                "customer_count": getattr(cp, "customer_count", None),
                "percentage_of_total": getattr(cp, "percentage_of_total", None),
                "centroid_recency_days": getattr(cp, "centroid_recency_days", None),
                "centroid_frequency": getattr(cp, "centroid_frequency", None),
                "centroid_monetary": getattr(cp, "centroid_monetary", None),
                "centroid_average_order_value": getattr(cp, "centroid_average_order_value", None),
                "recommended_action": getattr(cp, "recommended_action", None),
            }
            for cp in cluster_profiles
        ]

        log_json_artifact(run_id, {"candidate_evaluations": candidates_data}, "candidate_k_evaluations.json")
        log_json_artifact(run_id, {"clusters": clusters_data}, "cluster_profiles_summary.json")

        # 4. Log fitted scikit-learn model if available
        if fitted_kmeans is not None:
            try:
                import mlflow.sklearn
                mlflow.sklearn.log_model(fitted_kmeans, artifact_path="kmeans_model")
            except Exception as e:
                logger.debug(f"K-Means model serialization skipped: {e}")

        end_mlflow_run(run_id, status="FINISHED")

        # 5. Register model in registry
        register_model(
            model_name=MODEL_CUSTOMER_SEGMENTER,
            run_id=run_id,
            tags=tags,
            alias="candidate",
            description=f"RFM K-Means Customer Segmenter (k={selected_k}, silhouette={silhouette})",
        )

        return run_id
    except Exception as e:
        logger.warning(f"Error during MLflow customer segmentation tracking: {e}")
        return None


def track_recommendation_evaluation_run(
    k: int,
    train_ratio: float,
    cf_weight: float,
    cat_weight: float,
    pop_weight: float,
    hybrid_exact_hit_rate: float,
    hybrid_exact_precision: float,
    hybrid_cat_hit_rate: float,
    pop_exact_hit_rate: float,
    pop_cat_hit_rate: float,
    lift_over_popularity: float,
    n_train_orders: int,
    n_test_orders: int,
    n_eval_customers: int,
    catalog_coverage: Optional[float] = None,
    sync: bool = True,
) -> Optional[str]:
    """
    Tracks an Offline Chronological Recommendation Evaluation in MLflow:
    - Experiment: {prefix}-recommendation-engine
    - Model: ShopSense-RecommendationEngine
    - Logs hybrid weights, ranking metrics, popularity baseline comparison, and lift.
    - Never logs customer purchase histories or individual PII.
    """
    if not is_mlflow_available():
        return None

    if not sync:
        kwargs = {
            "k": k,
            "train_ratio": train_ratio,
            "cf_weight": cf_weight,
            "cat_weight": cat_weight,
            "pop_weight": pop_weight,
            "hybrid_exact_hit_rate": hybrid_exact_hit_rate,
            "hybrid_exact_precision": hybrid_exact_precision,
            "hybrid_cat_hit_rate": hybrid_cat_hit_rate,
            "pop_exact_hit_rate": pop_exact_hit_rate,
            "pop_cat_hit_rate": pop_cat_hit_rate,
            "lift_over_popularity": lift_over_popularity,
            "n_train_orders": n_train_orders,
            "n_test_orders": n_test_orders,
            "n_eval_customers": n_eval_customers,
            "catalog_coverage": catalog_coverage,
            "sync": True,
        }
        try:
            if _mlflow_executor._work_queue.qsize() < 2:
                _mlflow_executor.submit(track_recommendation_evaluation_run, **kwargs)
        except Exception:
            pass
        return "async-dispatched"

    try:
        exp_name = get_recommendation_experiment_name()
        run_name = f"recs-eval-k{k}-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}"

        tags = {
            "project": "shopsense",
            "component": "recommendation_engine",
            "milestone": "3",
            "algorithm": "hybrid",
            "similarity_metric": "cosine",
            "k": str(k),
        }

        run_id = start_mlflow_run(experiment_name=exp_name, run_name=run_name, tags=tags)
        if not run_id:
            return None

        # 1. Log parameters
        params = {
            "k": k,
            "train_ratio": train_ratio,
            "cf_weight": cf_weight,
            "category_weight": cat_weight,
            "popularity_weight": pop_weight,
            "similarity_metric": "cosine",
            "interaction_transform": "log1p(quantity)",
        }
        log_run_params(run_id, params)

        # 2. Log metrics
        metrics = {
            "hybrid_exact_hit_rate": hybrid_exact_hit_rate,
            "hybrid_exact_precision": hybrid_exact_precision,
            "hybrid_category_hit_rate": hybrid_cat_hit_rate,
            "popularity_exact_hit_rate": pop_exact_hit_rate,
            "popularity_category_hit_rate": pop_cat_hit_rate,
            "lift_over_popularity": lift_over_popularity,
            "train_orders_count": float(n_train_orders),
            "test_orders_count": float(n_test_orders),
            "evaluated_customers_count": float(n_eval_customers),
            "catalog_coverage": catalog_coverage,
        }
        log_run_metrics(run_id, metrics)

        # 3. Log evaluation summary artifact
        eval_summary = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "methodology": "CHRONOLOGICAL_TRAIN_TEST_SPLIT",
            "parameters": params,
            "metrics": {k: v for k, v in metrics.items() if v is not None},
        }
        log_json_artifact(run_id, eval_summary, "recommendation_evaluation_summary.json")

        end_mlflow_run(run_id, status="FINISHED")

        # 4. Register model in registry
        register_model(
            model_name=MODEL_RECOMMENDATION_ENGINE,
            run_id=run_id,
            tags=tags,
            alias="candidate",
            description=f"Hybrid Item-Item CF + Content Recommendation Engine (lift={lift_over_popularity}x)",
        )

        return run_id
    except Exception as e:
        logger.warning(f"Error during MLflow recommendation evaluation tracking: {e}")
        return None
