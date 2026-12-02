import React, { useState, useMemo } from 'react';
import {
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  Search,
  Download,
  CheckSquare,
  Square,
  Eye,
} from 'lucide-react';
import { Button } from './Button';
import { Input } from './Input';
import { Pagination } from './Pagination';
import { TableRowSkeleton } from './Skeleton';
import { EmptyState } from './EmptyState';

export interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
  sortable?: boolean;
  align?: 'left' | 'center' | 'right';
  width?: string;
  hidden?: boolean;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (row: T) => string;
  isLoading?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  searchFilter?: (row: T, query: string) => boolean;
  selectable?: boolean;
  selectedKeys?: string[];
  onSelectionChange?: (selectedKeys: string[]) => void;
  bulkActions?: React.ReactNode;
  exportable?: boolean;
  exportFilename?: string;
  pageSize?: number;
  emptyTitle?: string;
  emptyDescription?: string;
  zebra?: boolean;
  stickyHeader?: boolean;
  className?: string;
}

export function DataTable<T extends Record<string, any>>({
  columns,
  data,
  keyExtractor,
  isLoading = false,
  searchable = true,
  searchPlaceholder = 'Search records...',
  searchFilter,
  selectable = false,
  selectedKeys = [],
  onSelectionChange,
  bulkActions,
  exportable = true,
  exportFilename = 'export.csv',
  pageSize: initialPageSize = 10,
  emptyTitle = 'No records found',
  emptyDescription = 'There are no items to display matching your criteria.',
  zebra = false,
  stickyHeader = false,
  className = '',
}: DataTableProps<T>) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [visibleColumns, setVisibleColumns] = useState<string[]>(
    columns.filter((c) => !c.hidden).map((c) => c.key)
  );
  const [showColMenu, setShowColMenu] = useState(false);

  // Filter
  const filteredData = useMemo(() => {
    if (!searchQuery.trim()) return data;
    const q = searchQuery.toLowerCase();

    if (searchFilter) {
      return data.filter((row) => searchFilter(row, q));
    }

    return data.filter((row) =>
      columns.some((col) => {
        const val = row[col.key];
        return val !== undefined && val !== null && String(val).toLowerCase().includes(q);
      })
    );
  }, [data, searchQuery, searchFilter, columns]);

  // Sort
  const sortedData = useMemo(() => {
    if (!sortKey) return filteredData;
    return [...filteredData].sort((a, b) => {
      const aVal = a[sortKey];
      const bVal = b[sortKey];
      if (aVal === bVal) return 0;
      if (aVal === null || aVal === undefined) return 1;
      if (bVal === null || bVal === undefined) return -1;
      const res = aVal < bVal ? -1 : 1;
      return sortDirection === 'asc' ? res : -res;
    });
  }, [filteredData, sortKey, sortDirection]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(sortedData.length / pageSize));
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [sortedData, currentPage, pageSize]);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      if (sortDirection === 'asc') setSortDirection('desc');
      else {
        setSortKey(null);
        setSortDirection('asc');
      }
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
  };

  const handleSelectAll = () => {
    if (!onSelectionChange) return;
    const allCurrentKeys = paginatedData.map(keyExtractor);
    const areAllSelected = allCurrentKeys.every((k) => selectedKeys.includes(k));

    if (areAllSelected) {
      onSelectionChange(selectedKeys.filter((k) => !allCurrentKeys.includes(k)));
    } else {
      const merged = Array.from(new Set([...selectedKeys, ...allCurrentKeys]));
      onSelectionChange(merged);
    }
  };

  const handleToggleRow = (key: string) => {
    if (!onSelectionChange) return;
    if (selectedKeys.includes(key)) {
      onSelectionChange(selectedKeys.filter((k) => k !== key));
    } else {
      onSelectionChange([...selectedKeys, key]);
    }
  };

  const exportCSV = () => {
    const activeCols = columns.filter((c) => visibleColumns.includes(c.key));
    const headerRow = activeCols.map((c) => `"${c.header}"`).join(',');
    const rows = sortedData.map((row) =>
      activeCols
        .map((c) => {
          const val = row[c.key];
          return `"${String(val ?? '').replace(/"/g, '""')}"`;
        })
        .join(',')
    );
    const csvContent = [headerRow, ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exportFilename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeCols = columns.filter((c) => visibleColumns.includes(c.key));
  const isAllCurrentSelected =
    paginatedData.length > 0 && paginatedData.every((r) => selectedKeys.includes(keyExtractor(r)));

  return (
    <div className={`space-y-3 ${className}`}>
      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          {searchable && (
            <div className="w-full sm:w-72">
              <Input
                placeholder={searchPlaceholder}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                leftIcon={<Search className="w-4 h-4" />}
                className="py-1.5 text-xs"
              />
            </div>
          )}
          {selectable && selectedKeys.length > 0 && bulkActions && (
            <div className="flex items-center gap-2 animate-fade-in">{bulkActions}</div>
          )}
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          {/* Column Visibility */}
          <div className="relative">
            <Button
              variant="outline"
              size="xs"
              onClick={() => setShowColMenu(!showColMenu)}
              leftIcon={<Eye className="w-3.5 h-3.5" />}
            >
              Columns
            </Button>
            {showColMenu && (
              <div className="absolute right-0 mt-1 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-30 p-2 space-y-1 animate-slide-up">
                <div className="text-[11px] font-semibold text-slate-500 uppercase px-2 py-1">
                  Toggle Columns
                </div>
                {columns.map((c) => (
                  <label
                    key={c.key}
                    className="flex items-center gap-2 px-2 py-1 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={visibleColumns.includes(c.key)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setVisibleColumns([...visibleColumns, c.key]);
                        } else {
                          if (visibleColumns.length > 1) {
                            setVisibleColumns(visibleColumns.filter((k) => k !== c.key));
                          }
                        }
                      }}
                      className="rounded text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>{c.header}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Export */}
          {exportable && (
            <Button
              variant="outline"
              size="xs"
              onClick={exportCSV}
              leftIcon={<Download className="w-3.5 h-3.5" />}
            >
              Export CSV
            </Button>
          )}
        </div>
      </div>

      {/* Table Container */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead
              className={`bg-slate-50/90 dark:bg-slate-850 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 font-semibold border-b border-slate-200/80 dark:border-slate-800 ${
                stickyHeader ? 'sticky top-0 z-10' : ''
              }`}
            >
              <tr>
                {selectable && (
                  <th className="py-3 px-4 w-10">
                    <button
                      type="button"
                      onClick={handleSelectAll}
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                    >
                      {isAllCurrentSelected ? (
                        <CheckSquare className="w-4 h-4 text-indigo-600" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>
                  </th>
                )}
                {activeCols.map((col) => {
                  const isSorted = sortKey === col.key;
                  return (
                    <th
                      key={col.key}
                      onClick={() => col.sortable && handleSort(col.key)}
                      className={`py-3 px-4 select-none ${col.sortable ? 'cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800' : ''} ${
                        col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                      }`}
                      style={{ width: col.width }}
                    >
                      <div className={`inline-flex items-center gap-1.5 ${col.align === 'right' ? 'justify-end' : col.align === 'center' ? 'justify-center' : ''}`}>
                        <span>{col.header}</span>
                        {col.sortable && (
                          <span className="text-slate-400">
                            {isSorted ? (
                              sortDirection === 'asc' ? (
                                <ChevronUp className="w-3.5 h-3.5 text-indigo-600" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5 text-indigo-600" />
                              )
                            ) : (
                              <ChevronsUpDown className="w-3.5 h-3.5 opacity-50" />
                            )}
                          </span>
                        )}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRowSkeleton key={i} columns={activeCols.length + (selectable ? 1 : 0)} />
                ))
              ) : paginatedData.length === 0 ? (
                <tr>
                  <td colSpan={activeCols.length + (selectable ? 1 : 0)} className="py-12">
                    <EmptyState
                      title={emptyTitle}
                      description={emptyDescription}
                      className="border-0 shadow-none bg-transparent"
                    />
                  </td>
                </tr>
              ) : (
                paginatedData.map((row, idx) => {
                  const key = keyExtractor(row);
                  const isSelected = selectedKeys.includes(key);

                  return (
                    <tr
                      key={key}
                      className={`transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40 ${
                        zebra && idx % 2 === 1 ? 'bg-slate-50/30 dark:bg-slate-850/20' : ''
                      } ${isSelected ? 'bg-indigo-50/40 dark:bg-indigo-950/30' : ''}`}
                    >
                      {selectable && (
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => handleToggleRow(key)}
                            className="text-slate-400 hover:text-slate-600"
                          >
                            {isSelected ? (
                              <CheckSquare className="w-4 h-4 text-indigo-600" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>
                        </td>
                      )}
                      {activeCols.map((col) => (
                        <td
                          key={col.key}
                          className={`py-3 px-4 text-slate-700 dark:text-slate-300 ${
                            col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                          }`}
                        >
                          {col.render ? col.render(row) : row[col.key]}
                        </td>
                      ))}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination bar */}
        {!isLoading && sortedData.length > 0 && (
          <div className="px-4 border-t border-slate-100 dark:border-slate-800">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              totalItems={sortedData.length}
              pageSize={pageSize}
              onPageSizeChange={(newSize) => {
                setPageSize(newSize);
                setCurrentPage(1);
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
