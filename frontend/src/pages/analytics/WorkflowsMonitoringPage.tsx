import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { WorkflowPipelineView } from '../../components/WorkflowPipelineView';

export const WorkflowsMonitoringPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 rounded-2xl p-6 sm:p-8 text-white shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-400" />
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Automated Workflows & Background Job Scheduler
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-300">
            APScheduler cron triggers, persistent execution audit ledger, and real-time analytical pipeline orchestration
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold">
          <span className="px-2.5 py-1 bg-white/10 rounded-lg text-slate-200">
            Cron Triggers
          </span>
          <span className="px-2.5 py-1 bg-white/10 rounded-lg text-slate-200">
            Audit Ledger
          </span>
          {isAdmin ? (
            <span className="px-2.5 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-lg">
              On-Demand Dispatch Active
            </span>
          ) : (
            <span className="px-2.5 py-1 bg-white/10 text-slate-300 rounded-lg">
              Read-Only Monitor
            </span>
          )}
        </div>
      </div>

      {/* Workflow View */}
      <WorkflowPipelineView isAdmin={isAdmin} />
    </div>
  );
};
