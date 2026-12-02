import React from 'react';
import { Link } from 'react-router-dom';
import { CustomerAnalyticsView } from '../../components/CustomerAnalyticsView';
import { Button } from '../../components/ui/Button';

export const CustomerSegmentationPage: React.FC = () => {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 rounded-2xl p-6 sm:p-8 text-white shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-400" />
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Customer RFM Segmentation & K-Means Clusters
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-300">
            Unsupervised machine learning cohort analysis based on Recency, Frequency, and Monetary spend
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link to="/analytics/reports">
            <Button variant="secondary" size="xs" className="bg-blue-600 hover:bg-blue-500 text-white font-bold border-0">
              📥 Export Segmentation Report
            </Button>
          </Link>
        </div>
      </div>

      {/* Zero PII Reassurance Banner */}
      <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-between text-xs text-blue-900">
        <div className="flex items-center gap-2">
          <span className="text-base">🛡️</span>
          <span>
            <strong>Zero PII Privacy Protection:</strong> All analytics and RFM ledgers are pseudonymized and aggregate. No customer names, emails, addresses, or phone numbers are exposed.
          </span>
        </div>
      </div>

      {/* Customer Analytics & RFM Component */}
      <CustomerAnalyticsView />
    </div>
  );
};
