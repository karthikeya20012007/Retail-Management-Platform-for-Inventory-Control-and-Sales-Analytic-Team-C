import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import type { MLflowStatusResponse } from '../types';
import { Card, CardContent } from './ui/Card';
import { Badge } from './ui/Badge';

export const MLflowStatusCard: React.FC = () => {
  const [status, setStatus] = useState<MLflowStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const fetchStatus = async () => {
      try {
        setLoading(true);
        const res = await apiClient.get<MLflowStatusResponse>('/admin/mlflow/status');
        if (isMounted) setStatus(res.data);
      } catch (err: any) {
        if (isMounted) setError(err.response?.data?.detail || 'Failed to fetch MLflow status');
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    fetchStatus();
    return () => {
      isMounted = false;
    };
  }, []);

  if (loading) {
    return (
      <Card className="border-slate-200/80 bg-slate-50/50">
        <CardContent className="p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-slate-300 animate-pulse" />
            <span className="text-xs text-slate-500 font-medium">Checking MLflow Model Registry...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !status) {
    return (
      <Card className="border-slate-200/80 bg-slate-50/50">
        <CardContent className="p-4 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-slate-600">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            <span className="font-semibold text-slate-700">MLflow Engine:</span>
            <span>Standby / Local Tracking</span>
          </div>
          <Badge variant="warning">Offline Mode</Badge>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-indigo-100 bg-gradient-to-r from-indigo-50/40 via-white to-slate-50/60 shadow-2xs">
      <CardContent className="p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          {/* Status Overview */}
          <div className="flex items-center gap-2.5">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                status.is_available ? 'bg-emerald-500 shadow-xs' : 'bg-amber-400'
              }`}
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-slate-900 tracking-tight">MLflow Model Registry</span>
                <Badge variant={status.is_available ? 'success' : 'warning'}>
                  {status.is_available ? 'Connected' : 'Local Fallback'}
                </Badge>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Experiments Prefix: <code className="bg-slate-100 px-1 py-0.5 rounded font-mono text-slate-700">{status.experiment_prefix || 'shopsense'}</code>
              </p>
            </div>
          </div>

          {/* Model Metrics */}
          <div className="flex items-center gap-4 border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-200">
            <div className="text-right">
              <div className="text-slate-400 text-[10px] uppercase font-bold tracking-wider">Active Models</div>
              <div className="text-sm font-extrabold text-slate-800">
                {status.registered_models?.length || 0} Registered
              </div>
            </div>
            <div className="text-right border-l border-slate-200 pl-4">
              <div className="text-slate-400 text-[10px] uppercase font-bold tracking-wider">Experiments</div>
              <div className="text-sm font-extrabold text-indigo-700">
                {status.experiments_count || status.experiments?.length || 0} Tracked
              </div>
            </div>
          </div>
        </div>

        {/* Registered Model Pills */}
        {status.registered_models && status.registered_models.length > 0 && (
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-2">
            <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400">Models:</span>
            {status.registered_models.map((m) => (
              <span
                key={m.model_name}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-slate-100 rounded-md text-[11px] font-medium text-slate-700"
              >
                <span>{m.model_name.replace('shopsense_', '')}</span>
                <span className="bg-indigo-100 text-indigo-800 px-1 rounded text-[10px] font-bold">
                  v{m.version_count || 1}
                </span>
              </span>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
