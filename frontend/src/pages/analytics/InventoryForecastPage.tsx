import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { InventoryDashboardView } from '../../components/InventoryDashboardView';
import { Button } from '../../components/ui/Button';

export const InventoryForecastPage: React.FC = () => {
  const { user, isLoading } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="h-28 rounded-2xl bg-slate-200 animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 rounded-2xl p-6 sm:p-8 text-white shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-400" />
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Inventory Intelligence & Demand Forecasting
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-300">
            Stock valuation, audit movement ledger, lead-time replenishment recommendations, and EWMA demand projections
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link to="/analytics/reports">
            <Button variant="secondary" size="xs" className="bg-blue-600 hover:bg-blue-500 text-white font-bold border-0">
              📥 Export Inventory Report
            </Button>
          </Link>
        </div>
      </div>

      {/* Reusable Inventory Component */}
      <InventoryDashboardView isAdmin={isAdmin} />
    </div>
  );
};
