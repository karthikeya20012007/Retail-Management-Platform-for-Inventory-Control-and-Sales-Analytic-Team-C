import React from 'react';
import { Card, CardContent } from './ui/Card';
import { Button } from './ui/Button';

export interface AnalyticsFilterBarProps {
  // Granularity / Period
  period?: 'day' | 'week' | 'month';
  onPeriodChange?: (period: 'day' | 'week' | 'month') => void;
  periodOptions?: Array<{ label: string; value: 'day' | 'week' | 'month' }>;

  // Date Range Quick Selector
  days?: number;
  onDaysChange?: (days: number) => void;
  daysOptions?: number[];

  // Custom Date Range
  startDate?: string;
  onStartDateChange?: (date: string) => void;
  endDate?: string;
  onEndDateChange?: (date: string) => void;

  // Horizon for Forecasting
  horizonDays?: number;
  onHorizonChange?: (horizon: number) => void;
  horizonOptions?: number[];

  // Category Filter
  category?: string;
  onCategoryChange?: (category: string) => void;
  categoryOptions?: string[];

  // Vendor Filter
  vendorId?: string;
  onVendorChange?: (vendorId: string) => void;
  vendorOptions?: Array<{ id: string; name: string }>;

  // Product Filter
  productId?: string;
  onProductChange?: (productId: string) => void;
  productOptions?: Array<{ id: string; title: string }>;

  // Status Filter
  status?: string;
  onStatusChange?: (status: string) => void;
  statusOptions?: Array<{ label: string; value: string }>;

  // Action Buttons & State
  onApply?: () => void;
  onReset?: () => void;
  onRefresh?: () => void;
  isLoading?: boolean;
  autoApply?: boolean;

  // Custom extra elements
  children?: React.ReactNode;
}

export const AnalyticsFilterBar: React.FC<AnalyticsFilterBarProps> = ({
  period,
  onPeriodChange,
  periodOptions = [
    { label: 'Daily', value: 'day' },
    { label: 'Weekly', value: 'week' },
    { label: 'Monthly', value: 'month' },
  ],
  days,
  onDaysChange,
  daysOptions = [7, 30, 90, 365],
  startDate,
  onStartDateChange,
  endDate,
  onEndDateChange,
  horizonDays,
  onHorizonChange,
  horizonOptions = [7, 14, 30, 60],
  category,
  onCategoryChange,
  categoryOptions = [],
  vendorId,
  onVendorChange,
  vendorOptions = [],
  productId,
  onProductChange,
  productOptions = [],
  status,
  onStatusChange,
  statusOptions = [],
  onApply,
  onReset,
  onRefresh,
  isLoading = false,
  autoApply = true,
  children,
}) => {
  // Determine active filters
  const activeChips: Array<{ label: string; onClear: () => void }> = [];

  if (category && category !== 'ALL' && onCategoryChange) {
    activeChips.push({
      label: `Category: ${category}`,
      onClear: () => onCategoryChange('ALL'),
    });
  }

  if (vendorId && vendorId !== 'ALL' && onVendorChange) {
    const vName = vendorOptions.find((v) => v.id === vendorId)?.name || 'Selected Vendor';
    activeChips.push({
      label: `Vendor: ${vName}`,
      onClear: () => onVendorChange('ALL'),
    });
  }

  if (productId && productId !== 'ALL' && onProductChange) {
    const pTitle = productOptions.find((p) => p.id === productId)?.title || 'Selected Product';
    activeChips.push({
      label: `Product: ${pTitle.length > 20 ? pTitle.slice(0, 18) + '...' : pTitle}`,
      onClear: () => onProductChange('ALL'),
    });
  }

  if (status && status !== 'ALL' && onStatusChange) {
    const sLabel = statusOptions.find((s) => s.value === status)?.label || status;
    activeChips.push({
      label: `Status: ${sLabel}`,
      onClear: () => onStatusChange('ALL'),
    });
  }

  if (startDate && endDate && (onStartDateChange || onEndDateChange)) {
    activeChips.push({
      label: `${startDate} to ${endDate}`,
      onClear: () => {
        onStartDateChange?.('');
        onEndDateChange?.('');
      },
    });
  }

  const isFiltered = activeChips.length > 0;

  return (
    <Card className="border-slate-200/90 bg-white shadow-2xs">
      <CardContent className="p-3 sm:p-4 space-y-3">
        {/* Main Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          {/* Controls Group */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {/* Period / Granularity Buttons */}
            {period !== undefined && onPeriodChange && (
              <div className="flex items-center rounded-lg bg-slate-100 p-0.5 border border-slate-200">
                <span className="text-[10px] font-bold text-slate-400 uppercase px-1.5 hidden sm:inline">
                  Bucket:
                </span>
                {periodOptions.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onPeriodChange(opt.value)}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                      period === opt.value
                        ? 'bg-white text-slate-900 shadow-2xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {/* Days Window Selector */}
            {days !== undefined && onDaysChange && (
              <div className="flex items-center rounded-lg bg-slate-100 p-0.5 border border-slate-200">
                <span className="text-[10px] font-bold text-slate-400 uppercase px-1.5 hidden sm:inline">
                  Range:
                </span>
                {daysOptions.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => onDaysChange(d)}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                      days === d
                        ? 'bg-blue-600 text-white shadow-2xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {d}d
                  </button>
                ))}
              </div>
            )}

            {/* Custom Start / End Date */}
            {startDate !== undefined && onStartDateChange && (
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 font-medium">From:</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => onStartDateChange(e.target.value)}
                  className="bg-slate-50 border border-slate-300 rounded-lg px-2 py-1 font-medium text-slate-800 text-xs focus:outline-none focus:border-blue-600"
                />
              </div>
            )}
            {endDate !== undefined && onEndDateChange && (
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 font-medium">To:</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => onEndDateChange(e.target.value)}
                  className="bg-slate-50 border border-slate-300 rounded-lg px-2 py-1 font-medium text-slate-800 text-xs focus:outline-none focus:border-blue-600"
                />
              </div>
            )}

            {/* Vendor Filter */}
            {vendorId !== undefined && onVendorChange && (
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 font-medium">Vendor:</span>
                <select
                  value={vendorId}
                  onChange={(e) => onVendorChange(e.target.value)}
                  className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1 font-semibold text-slate-800 focus:outline-none focus:border-blue-600 max-w-[170px] truncate"
                >
                  <option value="ALL">All Vendors</option>
                  {vendorOptions.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Category Filter */}
            {category !== undefined && onCategoryChange && (
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 font-medium">Category:</span>
                <select
                  value={category}
                  onChange={(e) => onCategoryChange(e.target.value)}
                  className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1 font-semibold text-slate-800 focus:outline-none focus:border-blue-600 max-w-[170px] truncate"
                >
                  <option value="ALL">All Categories</option>
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Product Filter */}
            {productId !== undefined && onProductChange && (
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 font-medium">Product:</span>
                <select
                  value={productId}
                  onChange={(e) => onProductChange(e.target.value)}
                  className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1 font-semibold text-slate-800 focus:outline-none focus:border-blue-600 max-w-[190px] truncate"
                >
                  <option value="ALL">All Products</option>
                  {productOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Status Filter */}
            {status !== undefined && onStatusChange && statusOptions.length > 0 && (
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 font-medium">Status:</span>
                <select
                  value={status}
                  onChange={(e) => onStatusChange(e.target.value)}
                  className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1 font-semibold text-slate-800 focus:outline-none focus:border-blue-600"
                >
                  {statusOptions.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Forecasting Horizon */}
            {horizonDays !== undefined && onHorizonChange && (
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 font-medium">Horizon:</span>
                <select
                  value={horizonDays}
                  onChange={(e) => onHorizonChange(Number(e.target.value))}
                  className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1 font-semibold text-slate-800 focus:outline-none focus:border-blue-600"
                >
                  {horizonOptions.map((h) => (
                    <option key={h} value={h}>
                      {h} Days
                    </option>
                  ))}
                </select>
              </div>
            )}

            {children}
          </div>

          {/* Right Action Group */}
          <div className="flex items-center gap-2 ml-auto shrink-0">
            {onApply && (
              <Button
                variant="primary"
                size="xs"
                onClick={onApply}
                disabled={isLoading}
                className="bg-blue-600 hover:bg-blue-500 text-white font-bold"
              >
                {isLoading ? 'Applying...' : 'Apply Filters'}
              </Button>
            )}

            {isFiltered && onReset && (
              <Button
                variant="outline"
                size="xs"
                onClick={onReset}
                disabled={isLoading}
                className="text-rose-600 border-rose-200 hover:bg-rose-50 font-semibold"
              >
                Clear Filters
              </Button>
            )}

            {onRefresh && (
              <Button
                variant="outline"
                size="xs"
                onClick={onRefresh}
                disabled={isLoading}
                className="text-slate-700 hover:text-slate-900 border-slate-300 font-semibold"
              >
                {isLoading ? '⏳ Loading...' : '🔄 Refresh'}
              </Button>
            )}
          </div>
        </div>

        {/* Active Filter Chips & Feedback Bar */}
        {(isFiltered || autoApply) && (
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">
                Active Filter State:
              </span>
              {activeChips.length === 0 ? (
                <span className="text-[11px] text-slate-500 font-medium italic">
                  No restrictive filters applied (showing complete analytical dataset)
                </span>
              ) : (
                activeChips.map((chip, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-semibold"
                  >
                    <span>{chip.label}</span>
                    <button
                      type="button"
                      onClick={chip.onClear}
                      className="text-blue-500 hover:text-blue-800 font-bold ml-0.5 focus:outline-none"
                      title="Clear this filter"
                    >
                      &times;
                    </button>
                  </span>
                ))
              )}
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-400 ml-auto">
              {isLoading ? (
                <span className="flex items-center gap-1 text-blue-600 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-ping" />
                  <span>Fetching analytical result...</span>
                </span>
              ) : (
                <span className="flex items-center gap-1 text-emerald-600 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span>Filters active &bull; Server synced</span>
                </span>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
