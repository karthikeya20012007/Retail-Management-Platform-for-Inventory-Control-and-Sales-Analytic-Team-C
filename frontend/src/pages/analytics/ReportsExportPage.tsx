import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { downloadReport } from '../../utils/reportDownloader';
import type { ReportFormat } from '../../types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';

export const ReportsExportPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  // Per-report loading state
  const [downloadingReport, setDownloadingReport] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Parameter states
  const [revenueParams, setRevenueParams] = useState<{ format: ReportFormat; period: 'day' | 'week' | 'month' }>({
    format: 'csv',
    period: 'day',
  });
  const [benchmarkParams, setBenchmarkParams] = useState<{ format: ReportFormat }>({ format: 'xlsx' });
  const [inventoryParams, setInventoryParams] = useState<{ format: ReportFormat }>({ format: 'xlsx' });
  const [forecastParams, setForecastParams] = useState<{ format: ReportFormat; horizonDays: number }>({
    format: 'pdf',
    horizonDays: 30,
  });
  const [segmentationParams, setSegmentationParams] = useState<{ format: ReportFormat }>({ format: 'pdf' });
  const [recommendationParams, setRecommendationParams] = useState<{ format: ReportFormat }>({ format: 'pdf' });

  const handleDownload = async (
    reportKey: string,
    endpoint: string,
    format: ReportFormat,
    defaultFilename: string,
    extraParams?: Record<string, any>
  ) => {
    try {
      setDownloadingReport(reportKey);
      setFeedback(null);

      const params: Record<string, any> = {
        format,
        ...extraParams,
      };

      await downloadReport(endpoint, params, defaultFilename);

      setFeedback({
        type: 'success',
        text: `Report '${defaultFilename}' (${format.toUpperCase()}) was generated and downloaded successfully.`,
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.detail || `Failed to download ${format.toUpperCase()} report. Please try again.`,
      });
    } finally {
      setDownloadingReport(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 rounded-2xl p-6 sm:p-8 text-white shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-400" />
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Reporting & File Export Center
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-300">
            Export publication-grade analytics across CSV, formatted Excel (.xlsx), and branded PDF documents
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold">
          <span className="px-2.5 py-1 bg-white/10 rounded-lg text-slate-200">
            MIME Type Verified
          </span>
          <span className="px-2.5 py-1 bg-white/10 rounded-lg text-slate-200">
            RFC 4180 CSV
          </span>
          <span className="px-2.5 py-1 bg-white/10 rounded-lg text-slate-200">
            Dynamic Pagination PDF
          </span>
        </div>
      </div>

      {/* Global Feedback Banner */}
      {feedback && (
        <div
          className={`p-4 rounded-xl text-xs font-semibold flex items-center justify-between shadow-2xs ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            <span>{feedback.type === 'success' ? '✅' : '⚠️'}</span>
            <span>{feedback.text}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="font-bold underline ml-3 text-xs">
            Dismiss
          </button>
        </div>
      )}

      {/* Report Domain Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* 1. REVENUE REPORT */}
        <Card className="border-slate-200/90 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
          <div>
            <CardHeader className="border-b border-slate-100 pb-3">
              <div className="flex justify-between items-start">
                <span className="text-2xl">💵</span>
                <Badge variant="default" size="sm">
                  Finance
                </Badge>
              </div>
              <CardTitle className="text-base font-bold text-slate-900 mt-2">
                Advanced Revenue Analytics
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Gross & net revenue, recognized order volume, AOV, cancellations, and MoM/YoY growth rates.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 space-y-3 text-xs">
              <div>
                <label className="block text-slate-500 font-semibold mb-1">Time Granularity:</label>
                <div className="grid grid-cols-3 gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200 font-semibold">
                  {(['day', 'week', 'month'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setRevenueParams({ ...revenueParams, period: p })}
                      className={`py-1 text-center rounded capitalize transition-all ${
                        revenueParams.period === p ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-slate-500 font-semibold mb-1">Export Format:</label>
                <div className="grid grid-cols-3 gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200 font-semibold">
                  {(['csv', 'xlsx', 'pdf'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setRevenueParams({ ...revenueParams, format: fmt })}
                      className={`py-1 text-center rounded uppercase transition-all ${
                        revenueParams.format === fmt ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600'
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </div>
          <div className="p-4 pt-0">
            <Button
              variant="primary"
              size="sm"
              className="w-full font-bold"
              disabled={downloadingReport === 'revenue'}
              onClick={() =>
                handleDownload(
                  'revenue',
                  '/reports/revenue',
                  revenueParams.format,
                  `shopsense_revenue_${revenueParams.period}.${revenueParams.format}`,
                  { period: revenueParams.period }
                )
              }
            >
              {downloadingReport === 'revenue' ? '⏳ Generating...' : `Download ${revenueParams.format.toUpperCase()}`}
            </Button>
          </div>
        </Card>

        {/* 2. BENCHMARKING REPORT */}
        <Card className="border-slate-200/90 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
          <div>
            <CardHeader className="border-b border-slate-100 pb-3">
              <div className="flex justify-between items-start">
                <span className="text-2xl">📊</span>
                <Badge variant="default" size="sm">
                  Competitiveness
                </Badge>
              </div>
              <CardTitle className="text-base font-bold text-slate-900 mt-2">
                Marketplace Benchmarking
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                {isAdmin
                  ? 'Platform-wide vendor quartiles, market share distribution, and revenue concentration.'
                  : 'Your store percentile rank, market share, and category competitive rankings.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 space-y-3 text-xs">
              <div>
                <label className="block text-slate-500 font-semibold mb-1">Export Format:</label>
                <div className="grid grid-cols-3 gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200 font-semibold">
                  {(['csv', 'xlsx', 'pdf'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setBenchmarkParams({ format: fmt })}
                      className={`py-1 text-center rounded uppercase transition-all ${
                        benchmarkParams.format === fmt ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600'
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </div>
          <div className="p-4 pt-0">
            <Button
              variant="primary"
              size="sm"
              className="w-full font-bold"
              disabled={downloadingReport === 'benchmarks'}
              onClick={() =>
                handleDownload(
                  'benchmarks',
                  '/reports/benchmarking',
                  benchmarkParams.format,
                  `shopsense_benchmarks.${benchmarkParams.format}`
                )
              }
            >
              {downloadingReport === 'benchmarks' ? '⏳ Generating...' : `Download ${benchmarkParams.format.toUpperCase()}`}
            </Button>
          </div>
        </Card>

        {/* 3. INVENTORY VALUATION REPORT */}
        <Card className="border-slate-200/90 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
          <div>
            <CardHeader className="border-b border-slate-100 pb-3">
              <div className="flex justify-between items-start">
                <span className="text-2xl">📦</span>
                <Badge variant="default" size="sm">
                  Operations
                </Badge>
              </div>
              <CardTitle className="text-base font-bold text-slate-900 mt-2">
                Inventory & Valuation
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Total SKUs, retail and cost valuation, stock health, low-stock items, and replenishment orders.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 space-y-3 text-xs">
              <div>
                <label className="block text-slate-500 font-semibold mb-1">Export Format:</label>
                <div className="grid grid-cols-3 gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200 font-semibold">
                  {(['csv', 'xlsx', 'pdf'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setInventoryParams({ format: fmt })}
                      className={`py-1 text-center rounded uppercase transition-all ${
                        inventoryParams.format === fmt ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600'
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </div>
          <div className="p-4 pt-0">
            <Button
              variant="primary"
              size="sm"
              className="w-full font-bold"
              disabled={downloadingReport === 'inventory'}
              onClick={() =>
                handleDownload(
                  'inventory',
                  '/reports/inventory',
                  inventoryParams.format,
                  `shopsense_inventory_valuation.${inventoryParams.format}`
                )
              }
            >
              {downloadingReport === 'inventory' ? '⏳ Generating...' : `Download ${inventoryParams.format.toUpperCase()}`}
            </Button>
          </div>
        </Card>

        {/* 4. DEMAND FORECAST REPORT */}
        <Card className="border-slate-200/90 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
          <div>
            <CardHeader className="border-b border-slate-100 pb-3">
              <div className="flex justify-between items-start">
                <span className="text-2xl">🔮</span>
                <Badge variant="default" size="sm">
                  Predictive ML
                </Badge>
              </div>
              <CardTitle className="text-base font-bold text-slate-900 mt-2">
                Demand Forecasting
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                EWMA time-series demand projections, historical averages, confidence bounds, and projected units.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 space-y-3 text-xs">
              <div>
                <label className="block text-slate-500 font-semibold mb-1">Horizon Window:</label>
                <select
                  value={forecastParams.horizonDays}
                  onChange={(e) => setForecastParams({ ...forecastParams, horizonDays: Number(e.target.value) })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1 text-slate-800 font-semibold focus:outline-none focus:border-blue-600"
                >
                  <option value={7}>7 Days Projection</option>
                  <option value={14}>14 Days Projection</option>
                  <option value={30}>30 Days Projection</option>
                  <option value={60}>60 Days Projection</option>
                  <option value={90}>90 Days Projection</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-500 font-semibold mb-1">Export Format:</label>
                <div className="grid grid-cols-3 gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200 font-semibold">
                  {(['csv', 'xlsx', 'pdf'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setForecastParams({ ...forecastParams, format: fmt })}
                      className={`py-1 text-center rounded uppercase transition-all ${
                        forecastParams.format === fmt ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600'
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </div>
          <div className="p-4 pt-0">
            <Button
              variant="primary"
              size="sm"
              className="w-full font-bold"
              disabled={downloadingReport === 'forecast'}
              onClick={() =>
                handleDownload(
                  'forecast',
                  '/reports/forecast',
                  forecastParams.format,
                  `shopsense_forecast_${forecastParams.horizonDays}d.${forecastParams.format}`,
                  { horizon_days: forecastParams.horizonDays }
                )
              }
            >
              {downloadingReport === 'forecast' ? '⏳ Generating...' : `Download ${forecastParams.format.toUpperCase()}`}
            </Button>
          </div>
        </Card>

        {/* 5. CUSTOMER SEGMENTATION REPORT (ADMIN ONLY, ZERO PII) */}
        {isAdmin && (
          <Card className="border-slate-200/90 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
            <div>
              <CardHeader className="border-b border-slate-100 pb-3">
                <div className="flex justify-between items-start">
                  <span className="text-2xl">👥</span>
                  <Badge variant="default" size="sm">
                    Admin Exclusive
                  </Badge>
                </div>
                <CardTitle className="text-base font-bold text-slate-900 mt-2">
                  Customer RFM & Clusters
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Unsupervised K-Means clustering, centroid parameters, Silhouette & Davies-Bouldin metrics (Zero PII).
                </CardDescription>
              </CardHeader>
              <CardContent className="p-4 space-y-3 text-xs">
                <div>
                  <label className="block text-slate-500 font-semibold mb-1">Export Format:</label>
                  <div className="grid grid-cols-3 gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200 font-semibold">
                    {(['csv', 'xlsx', 'pdf'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setSegmentationParams({ format: fmt })}
                        className={`py-1 text-center rounded uppercase transition-all ${
                          segmentationParams.format === fmt ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600'
                        }`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>
              </CardContent>
            </div>
            <div className="p-4 pt-0">
              <Button
                variant="primary"
                size="sm"
                className="w-full font-bold"
                disabled={downloadingReport === 'segmentation'}
                onClick={() =>
                  handleDownload(
                    'segmentation',
                    '/reports/segmentation',
                    segmentationParams.format,
                    `shopsense_customer_segmentation.${segmentationParams.format}`
                  )
                }
              >
                {downloadingReport === 'segmentation'
                  ? '⏳ Generating...'
                  : `Download ${segmentationParams.format.toUpperCase()}`}
              </Button>
            </div>
          </Card>
        )}

        {/* 6. RECOMMENDATION ENGINE EVALUATION (ADMIN ONLY) */}
        {isAdmin && (
          <Card className="border-slate-200/90 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
            <div>
              <CardHeader className="border-b border-slate-100 pb-3">
                <div className="flex justify-between items-start">
                  <span className="text-2xl">🎯</span>
                  <Badge variant="default" size="sm">
                    Admin Exclusive
                  </Badge>
                </div>
                <CardTitle className="text-base font-bold text-slate-900 mt-2">
                  Recommendation Quality Benchmark
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Offline holdout evaluation, Hit Rate @ 5/10, Precision, MAP, MRR, catalog coverage, and baseline lift.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-4 space-y-3 text-xs">
                <div>
                  <label className="block text-slate-500 font-semibold mb-1">Export Format:</label>
                  <div className="grid grid-cols-3 gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200 font-semibold">
                    {(['csv', 'xlsx', 'pdf'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setRecommendationParams({ format: fmt })}
                        className={`py-1 text-center rounded uppercase transition-all ${
                          recommendationParams.format === fmt ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600'
                        }`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>
              </CardContent>
            </div>
            <div className="p-4 pt-0">
              <Button
                variant="primary"
                size="sm"
                className="w-full font-bold"
                disabled={downloadingReport === 'recommendations'}
                onClick={() =>
                  handleDownload(
                    'recommendations',
                    '/reports/recommendations',
                    recommendationParams.format,
                    `shopsense_recommendation_evaluation.${recommendationParams.format}`
                  )
                }
              >
                {downloadingReport === 'recommendations'
                  ? '⏳ Generating...'
                  : `Download ${recommendationParams.format.toUpperCase()}`}
              </Button>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
};
