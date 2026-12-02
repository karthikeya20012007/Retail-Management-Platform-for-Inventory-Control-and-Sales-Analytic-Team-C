import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import type {
  WorkflowSchedulerStatusResponse,
  WorkflowHistoryResponse,
  WorkflowExecutionRecord,
} from '../types';
import { Card, CardContent } from './ui/Card';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';
import { EmptyState } from './ui/EmptyState';
import { useAuth } from '../context/AuthContext';

interface WorkflowPipelineViewProps {
  isAdmin?: boolean;
}

export const WorkflowPipelineView: React.FC<WorkflowPipelineViewProps> = ({ isAdmin }) => {
  const { user } = useAuth();
  const isUserAdmin = isAdmin ?? (user?.role === 'ADMIN');
  const [status, setStatus] = useState<WorkflowSchedulerStatusResponse | null>(null);
  const [history, setHistory] = useState<WorkflowHistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [workflowFilter, setWorkflowFilter] = useState<string>('ALL');

  const fetchStatusAndHistory = async (page = 1, filter = workflowFilter) => {
    try {
      setLoading(true);
      setError(null);

      const statusRes = await apiClient.get<WorkflowSchedulerStatusResponse>('/workflows/status');
      setStatus(statusRes.data);

      let historyUrl = `/workflows/history?page=${page}&page_size=10`;
      if (filter && filter !== 'ALL') {
        historyUrl += `&workflow_name=${filter}`;
      }
      const historyRes = await apiClient.get<WorkflowHistoryResponse>(historyUrl);
      setHistory(historyRes.data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load workflow scheduler status.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatusAndHistory(currentPage, workflowFilter);
  }, [currentPage, workflowFilter]);

  const handleRunWorkflow = async (workflowName: string) => {
    try {
      setActionLoading(workflowName);
      setFeedback(null);
      const res = await apiClient.post(`/workflows/${workflowName}/run`);
      setFeedback({
        type: 'success',
        text: `Workflow '${workflowName}' enqueued successfully (Execution ID: ${res.data.execution_id.slice(0, 8)}...).`,
      });
      // Refresh status and history after short delay
      setTimeout(() => {
        fetchStatusAndHistory(currentPage, workflowFilter);
      }, 1000);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.detail || `Failed to trigger workflow '${workflowName}'.`,
      });
    } finally {
      setActionLoading(null);
    }
  };

  const getStatusBadge = (recStatus: WorkflowExecutionRecord['status']) => {
    switch (recStatus) {
      case 'SUCCESS':
        return <Badge variant="success">SUCCESS</Badge>;
      case 'RUNNING':
        return <Badge variant="warning">RUNNING</Badge>;
      case 'PENDING':
        return <Badge variant="default">PENDING</Badge>;
      case 'SKIPPED':
        return <Badge variant="default">SKIPPED</Badge>;
      case 'FAILED':
      default:
        return <Badge variant="danger">FAILED</Badge>;
    }
  };

  if (loading && !status) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900 tracking-tight">
            Background Workflows & Scheduler Orchestration
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            APScheduler automated orchestration layer coordinating Demand Forecasting, RFM Segmentation, Recommendations, and Inventory Snapshots.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => fetchStatusAndHistory(currentPage, workflowFilter)}
          disabled={loading}
        >
          {loading ? 'Refreshing...' : 'Refresh Status'}
        </Button>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-lg text-sm border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {error && (
        <div className="p-4 rounded-lg text-sm bg-rose-50 text-rose-800 border border-rose-200">
          {error}
        </div>
      )}

      {/* Scheduler Status Banner */}
      {status && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="border border-gray-200 shadow-sm">
            <CardContent className="p-4">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Scheduler State
              </span>
              <div className="mt-2 flex items-center gap-2">
                <span
                  className={`inline-block w-2.5 h-2.5 rounded-full ${
                    status.scheduler_running ? 'bg-emerald-500' : 'bg-rose-500'
                  }`}
                />
                <span className="text-lg font-bold text-gray-900">
                  {status.scheduler_running ? 'Running' : 'Stopped'}
                </span>
                <Badge variant={status.scheduler_enabled ? 'success' : 'default'} size="sm">
                  {status.scheduler_enabled ? 'ENABLED' : 'DISABLED'}
                </Badge>
              </div>
            </CardContent>
          </Card>

          <Card className="border border-gray-200 shadow-sm">
            <CardContent className="p-4">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Orchestration Engine
              </span>
              <p className="text-lg font-bold text-gray-900 mt-2">APScheduler 3.x</p>
              <p className="text-xs text-gray-500 mt-0.5">Non-blocking background thread pool</p>
            </CardContent>
          </Card>

          <Card className="border border-gray-200 shadow-sm">
            <CardContent className="p-4">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Scheduler Timezone
              </span>
              <p className="text-lg font-bold text-gray-900 mt-2">{status.timezone}</p>
              <p className="text-xs text-gray-500 mt-0.5">All cron fires synchronized in UTC</p>
            </CardContent>
          </Card>

          <Card className="border border-gray-200 shadow-sm">
            <CardContent className="p-4">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Active Executions
              </span>
              <p className="text-lg font-bold text-gray-900 mt-2">
                {status.currently_running_workflows.length}
              </p>
              <p className="text-xs text-gray-500 mt-0.5">
                {status.currently_running_workflows.length > 0
                  ? status.currently_running_workflows.join(', ')
                  : 'Idle (concurrency locked)'}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Registered Scheduled Jobs Grid */}
      <div>
        <h3 className="text-base font-semibold text-gray-900 mb-3">
          Registered Production Jobs ({status?.registered_jobs_count || 0})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {status?.registered_jobs.map((job) => (
            <Card key={job.job_id} className="border border-gray-200 shadow-sm hover:border-gray-300 transition-colors">
              <CardContent className="p-5 flex flex-col justify-between h-full">
                <div>
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <h4 className="font-semibold text-gray-900 text-sm">{job.name}</h4>
                      <span className="inline-block mt-1 font-mono text-xs text-brand-primary bg-brand-light px-2 py-0.5 rounded">
                        {job.workflow_name}
                      </span>
                    </div>
                    <Badge variant="default" size="sm">
                      {job.trigger.includes('cron') ? 'CRON' : 'INTERVAL'}
                    </Badge>
                  </div>
                  <div className="mt-3 space-y-1 text-xs text-gray-600">
                    <p>
                      <strong className="text-gray-700">Trigger Expression:</strong>{' '}
                      <span className="font-mono text-gray-800">{job.trigger}</span>
                    </p>
                    <p>
                      <strong className="text-gray-700">Next Scheduled Fire:</strong>{' '}
                      <span className="text-gray-900 font-medium">
                        {job.next_run_time ? new Date(job.next_run_time).toLocaleString() : 'Not scheduled'}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-gray-100 flex justify-between items-center">
                  <span className="text-[11px] text-gray-500 font-medium">
                    {isUserAdmin ? 'Execution: On-Demand Enabled' : 'Execution: Read-Only Schedule'}
                  </span>
                  {isUserAdmin && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleRunWorkflow(job.workflow_name)}
                      disabled={actionLoading === job.workflow_name}
                    >
                      {actionLoading === job.workflow_name ? 'Enqueuing...' : 'Trigger Run Now'}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Execution Ledger Table */}
      <div>
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-3">
          <h3 className="text-base font-semibold text-gray-900">
            Operational Execution Ledger ({history?.total_records || 0} runs)
          </h3>
          <div className="flex items-center gap-2">
            <label className="text-xs text-gray-500 font-medium">Filter:</label>
            <select
              value={workflowFilter}
              onChange={(e) => {
                setWorkflowFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="text-xs border border-gray-300 rounded-md px-2 py-1 bg-white text-gray-700 focus:outline-none focus:ring-1 focus:ring-brand-primary"
            >
              <option value="ALL">All Workflows</option>
              <option value="demand_forecast">demand_forecast</option>
              <option value="customer_segmentation">customer_segmentation</option>
              <option value="recommendation_refresh">recommendation_refresh</option>
              <option value="inventory_snapshot">inventory_snapshot</option>
            </select>
          </div>
        </div>

        <Card className="border border-gray-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-left text-xs">
              <thead className="bg-gray-50 text-gray-500 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Workflow</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Trigger</th>
                  <th className="px-4 py-3">Attempt</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Started At</th>
                  <th className="px-4 py-3">Result / Error</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {history?.items && history.items.length > 0 ? (
                  history.items.map((rec) => (
                    <tr key={rec.execution_id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="px-4 py-3 font-mono text-gray-900 font-medium">
                        {rec.workflow_name}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {getStatusBadge(rec.status)}
                      </td>
                      <td className="px-4 py-3 text-gray-600 whitespace-nowrap">
                        <span className="font-mono text-[11px] bg-gray-100 px-1.5 py-0.5 rounded">
                          {rec.trigger_type}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-700 whitespace-nowrap">
                        {rec.attempt}/3
                      </td>
                      <td className="px-4 py-3 text-gray-700 whitespace-nowrap">
                        {rec.duration_ms !== null && rec.duration_ms !== undefined
                          ? `${rec.duration_ms} ms`
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-gray-600 whitespace-nowrap">
                        {new Date(rec.started_at).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-gray-700 max-w-xs truncate">
                        {rec.status === 'FAILED' ? (
                          <span className="text-rose-600 font-medium" title={rec.error_message || ''}>
                            {rec.error_message || 'Unknown error'}
                          </span>
                        ) : rec.result_summary ? (
                          <span className="font-mono text-[11px] text-gray-600">
                            {JSON.stringify(rec.result_summary)}
                          </span>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="p-8">
                      <EmptyState
                        title="No Workflow Executions Recorded"
                        description="Executions will appear here when scheduled cron jobs fire or when triggered manually."
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {history && history.total_pages > 1 && (
            <div className="px-4 py-3 border-t border-gray-200 flex justify-between items-center bg-gray-50 text-xs">
              <span className="text-gray-600">
                Page {history.page} of {history.total_pages} ({history.total_records} total executions)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage <= 1}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.min(history.total_pages, p + 1))}
                  disabled={currentPage >= history.total_pages}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
