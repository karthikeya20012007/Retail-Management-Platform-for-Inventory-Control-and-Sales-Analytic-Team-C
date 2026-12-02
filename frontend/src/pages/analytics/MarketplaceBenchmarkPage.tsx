import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { MarketplaceBenchmarkView } from '../../components/MarketplaceBenchmarkView';
import { Button } from '../../components/ui/Button';

export const MarketplaceBenchmarkPage: React.FC = () => {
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
              {isAdmin ? 'Marketplace Revenue & Vendor Benchmarks' : 'Store Performance & Marketplace Benchmarks'}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-300">
            {isAdmin
              ? 'Cross-vendor performance distributions, market shares, and category concentration analytics'
              : 'Your percentile standing, revenue share, and category competitive rankings in the marketplace'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link to="/analytics/reports">
            <Button variant="secondary" size="xs" className="bg-blue-600 hover:bg-blue-500 text-white font-bold border-0">
              📥 Export Benchmark Report
            </Button>
          </Link>
        </div>
      </div>

      {/* Benchmark View */}
      <MarketplaceBenchmarkView isAdmin={isAdmin} />
    </div>
  );
};
