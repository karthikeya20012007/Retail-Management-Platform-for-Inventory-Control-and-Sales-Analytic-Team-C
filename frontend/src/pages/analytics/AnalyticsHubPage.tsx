import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { MLflowStatusCard } from '../../components/MLflowStatusCard';

export const AnalyticsHubPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const analyticsModules = [
    {
      title: 'Marketplace Benchmarking',
      description: 'Cross-vendor market share distribution, revenue quartiles, and category competitive positioning.',
      path: '/analytics/benchmarks',
      icon: '📊',
      badge: 'Core BI',
      roles: ['ADMIN', 'VENDOR'],
    },
    {
      title: 'Inventory Intelligence & Demand Forecast',
      description: 'Stock valuation, turnover ratios, lead-time replenishment orders, and EWMA demand projections.',
      path: '/analytics/inventory',
      icon: '📦',
      badge: 'Predictive',
      roles: ['ADMIN', 'VENDOR'],
    },
    {
      title: 'Reporting & File Export Center',
      description: 'Download publication-ready analytics in RFC 4180 CSV, styled Excel (.xlsx), and branded PDF formats.',
      path: '/analytics/reports',
      icon: '📥',
      badge: 'Export Subsystem',
      roles: ['ADMIN', 'VENDOR'],
    },
    {
      title: 'Automated Workflows & Scheduler',
      description: 'APScheduler cron jobs, execution run ledger, and manual on-demand workflow triggers.',
      path: '/analytics/workflows',
      icon: '⚙️',
      badge: 'Automation',
      roles: ['ADMIN', 'VENDOR'],
    },
    {
      title: 'Customer RFM & K-Means Clusters',
      description: 'Unsupervised segmentation cohorts, cluster centroids, and behavioral profile distributions with zero PII.',
      path: '/analytics/customer-segmentation',
      icon: '👥',
      badge: 'Admin Only',
      roles: ['ADMIN'],
    },
    {
      title: 'Recommendation Engine Diagnostics',
      description: 'Offline holdout benchmark evaluation, Hit Rate @ K, MAP, MRR, catalog coverage, and algorithmic lift.',
      path: '/analytics/recommendations',
      icon: '🎯',
      badge: 'Admin Only',
      roles: ['ADMIN'],
    },
  ];

  const visibleModules = analyticsModules.filter(
    (m) => user?.role && m.roles.includes(user.role)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 rounded-2xl p-6 sm:p-8 text-white shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-400 animate-pulse" />
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Analytics & Intelligence Hub
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-300">
            Integrated machine learning models, statistical benchmarks, inventory optimization, and reporting
          </p>
        </div>

        <Link to="/dashboard">
          <Button variant="outline" size="xs" className="text-white border-slate-700 hover:bg-slate-800 font-bold">
            ← Back to Dashboard
          </Button>
        </Link>
      </div>

      {/* Admin MLflow Status Pill */}
      {isAdmin && <MLflowStatusCard />}

      {/* Analytics Navigation Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {visibleModules.map((module) => (
          <Link key={module.path} to={module.path} className="group block">
            <Card className="h-full border-slate-200/90 shadow-2xs hover:shadow-md hover:border-blue-400 transition-all flex flex-col justify-between">
              <div>
                <CardHeader className="border-b border-slate-100 pb-3">
                  <div className="flex justify-between items-start">
                    <span className="text-3xl group-hover:scale-110 transition-transform">
                      {module.icon}
                    </span>
                    <Badge variant={module.badge === 'Admin Only' ? 'warning' : 'default'} size="sm">
                      {module.badge}
                    </Badge>
                  </div>
                  <CardTitle className="text-base font-bold text-slate-900 mt-3 group-hover:text-blue-600 transition-colors">
                    {module.title}
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500 mt-1 leading-relaxed">
                    {module.description}
                  </CardDescription>
                </CardHeader>
              </div>

              <div className="p-4 pt-3 border-t border-slate-50 flex items-center justify-between text-xs font-bold text-blue-600 group-hover:translate-x-0.5 transition-transform">
                <span>Open Analytics View</span>
                <span>→</span>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
};
