import React, { useState, useEffect } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { Order, VendorOrder, OrderStatus } from '../types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/StatusBadge';
import { formatINR, formatCompactINR } from '../utils/formatters';
import { transformTransactionStatusChartData } from '../utils/chartTransformers';

export const TransactionsPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Orders State
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [vendorOrders, setVendorOrders] = useState<VendorOrder[]>([]);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const fetchOrders = async () => {
    try {
      setLoading(true);
      setError(null);

      if (isAdmin) {
        const res = await apiClient.get<Order[]>('/orders/admin/all');
        setAdminOrders(res.data);
      } else {
        const res = await apiClient.get<VendorOrder[]>('/orders/vendor/me');
        setVendorOrders(res.data);
      }
    } catch (err: any) {
      setAdminOrders([]);
      setVendorOrders([]);
      setError(err.response?.data?.detail || 'Failed to load transaction history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [isAdmin]);

  const handleUpdateStatus = async (orderId: string, newStatus: OrderStatus) => {
    try {
      setUpdatingOrderId(orderId);
      await apiClient.patch(`/orders/${orderId}/status`, { status: newStatus });
      fetchOrders();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to update order status.');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const formatCurrency = (val: number | string | undefined | null) => {
    return formatINR(val);
  };

  // Raw orders list depending on role
  const rawOrders: Array<any> = isAdmin ? adminOrders : vendorOrders;

  // Filtered orders
  const filteredOrders = rawOrders.filter((o) => {
    // Status
    if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;

    // Search Query (ID or Customer reference)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const orderIdStr = (o.id || o.order_id || '').toLowerCase();
      const matchId = orderIdStr.includes(q);
      const matchCustomer = o.customer_email?.toLowerCase().includes(q) || o.customer_id?.toLowerCase().includes(q);
      if (!matchId && !matchCustomer) return false;
    }
    return true;
  });

  // KPI Calculations (handles both Admin Order.total_amount and VendorOrder.vendor_items_total)
  const totalOrdersCount = rawOrders.length;
  const completedOrdersCount = rawOrders.filter((o) => o.status === 'COMPLETED').length;
  const cancelledOrdersCount = rawOrders.filter((o) => o.status === 'CANCELLED').length;
  const refundedOrdersCount = rawOrders.filter((o) => o.status === 'REFUNDED').length;
  const totalVolume = rawOrders
    .filter((o) => o.status === 'COMPLETED')
    .reduce((sum, o) => sum + (parseFloat(String(o.total_amount ?? o.vendor_items_total ?? 0)) || 0), 0);
  const statusChartData = transformTransactionStatusChartData(rawOrders);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 rounded-2xl p-6 sm:p-8 text-white shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-400" />
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {isAdmin ? 'Marketplace Transactions & Invoices' : 'Storefront Order Fulfillment'}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-300">
            {isAdmin
              ? 'Consolidated commercial order ledger, reconciliation statuses, and invoice audit'
              : 'Direct customer orders, fulfillment tracking, and transaction status'}
          </p>
        </div>

        <Button
          variant="outline"
          size="xs"
          onClick={fetchOrders}
          disabled={loading}
          className="text-white border-slate-700 hover:bg-slate-800 font-semibold"
        >
          🔄 Refresh Orders
        </Button>
      </div>

      {/* Error state */}
      {error && (
        <Card className="border-rose-200 bg-rose-50/70 p-4 text-center">
          <CardContent className="space-y-1">
            <p className="font-bold text-rose-800 text-sm">{error}</p>
          </CardContent>
        </Card>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Card className="border-slate-200/90 shadow-2xs">
          <CardContent className="p-4">
            <span className="text-[11px] font-bold text-slate-500 uppercase">Total Orders</span>
            <div className="text-2xl font-black text-slate-900 mt-1">{totalOrdersCount}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Recorded Transactions</div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/90 shadow-2xs">
          <CardContent className="p-4">
            <span className="text-[11px] font-bold text-slate-500 uppercase">Completed</span>
            <div className="text-2xl font-black text-emerald-700 mt-1">{completedOrdersCount}</div>
            <div className="text-[10px] text-emerald-600 mt-0.5">Recognized Revenue</div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/90 shadow-2xs">
          <CardContent className="p-4">
            <span className="text-[11px] font-bold text-slate-500 uppercase">Cancelled</span>
            <div className="text-2xl font-black text-slate-600 mt-1">{cancelledOrdersCount}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Pre-fulfillment cancels</div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/90 shadow-2xs">
          <CardContent className="p-4">
            <span className="text-[11px] font-bold text-slate-500 uppercase">Refunded</span>
            <div className="text-2xl font-black text-rose-600 mt-1">{refundedOrdersCount}</div>
            <div className="text-[10px] text-rose-500 mt-0.5">Adjusted/Returned</div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/90 shadow-2xs col-span-2 lg:col-span-1">
          <CardContent className="p-4">
            <span className="text-[11px] font-bold text-slate-500 uppercase">Net Volume</span>
            <div className="text-xl font-black text-blue-600 mt-1">{formatCurrency(totalVolume)}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Settled Invoiced Total</div>
          </CardContent>
        </Card>
      </div>

      {/* API-Backed Order Status & Volume Visualization */}
      <Card className="border-slate-200/90 shadow-2xs">
        <CardHeader className="border-b border-slate-100 pb-3">
          <CardTitle className="text-base font-bold text-slate-900">
            Transaction Status & Volume Distribution
          </CardTitle>
          <CardDescription className="text-xs text-slate-500">
            Aggregated order count and invoiced value by fulfillment status from live order records
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4">
          {loading ? (
            <div className="h-52 flex items-center justify-center text-xs text-slate-400">
              Loading analytics...
            </div>
          ) : error ? (
            <div className="h-52 flex items-center justify-center text-xs text-rose-600 font-medium">
              {error}
            </div>
          ) : statusChartData.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-slate-400">
              No data available for the selected filters.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusChartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="status" stroke="#94a3b8" fontSize={11} />
                  <YAxis yAxisId="left" stroke="#4f46e5" fontSize={11} tickFormatter={(v) => formatCompactINR(v)} />
                  <YAxis yAxisId="right" orientation="right" stroke="#0ea5e9" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    formatter={(val: any, name: any) =>
                      name === 'Invoiced Volume' ? [formatINR(val), name] : [val, name]
                    }
                  />
                  <Bar yAxisId="left" dataKey="volume" name="Invoiced Volume" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                  <Bar yAxisId="right" dataKey="count" name="Order Count" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Filter and Search Bar */}
      <Card className="border-slate-200/90 bg-white shadow-2xs">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 text-xs">
            {/* Status Pills */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-slate-500 font-semibold mr-1">Status:</span>
              {['ALL', 'COMPLETED', 'PENDING', 'CANCELLED', 'REFUNDED'].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`px-3 py-1 rounded-md font-semibold transition-colors ${
                    statusFilter === s
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>

            {/* Search Input */}
            <div className="w-full sm:w-64">
              <input
                type="text"
                placeholder="Search order ID or reference..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Orders Table */}
      <Card className="border-slate-200/90 shadow-2xs overflow-hidden">
        <CardHeader className="border-b border-slate-100 pb-3 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-bold text-slate-900">
              Transaction Orders Ledger
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Showing {filteredOrders.length} of {rawOrders.length} transactions
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-500 uppercase tracking-wider font-bold border-b border-slate-200">
                  <th className="py-3 px-4">Order ID & Date</th>
                  <th className="py-3 px-4">Reference / Items</th>
                  <th className="py-3 px-4">Fulfillment Status</th>
                  <th className="py-3 px-4 text-right">Invoiced Amount</th>
                  {isAdmin && <th className="py-3 px-4 text-center">Governance Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={isAdmin ? 5 : 4} className="py-8 text-center text-slate-500">
                      No commercial transactions match the current filter.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((o, idx) => {
                    const orderId = o.id || o.order_id || '';
                    const orderDate = o.created_at ? new Date(o.created_at).toLocaleDateString() : 'N/A';
                    const itemsCount = o.items ? o.items.length : o.order_items ? o.order_items.length : 1;
                    const amount = o.total_amount ?? o.vendor_items_total ?? 0;

                    return (
                      <tr key={orderId || idx} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-mono font-bold text-slate-900">
                            #{orderId ? orderId.slice(0, 12) : 'ORD'}...
                          </div>
                          <div className="text-[11px] text-slate-500">{orderDate}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-800">
                            {itemsCount} commercial {itemsCount === 1 ? 'item' : 'items'}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Ref: {o.customer_id ? `CUST-${o.customer_id.slice(0, 6)}` : 'B2B Client'}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge status={o.status} size="sm" />
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-slate-900">
                          {formatCurrency(amount)}
                        </td>
                        {isAdmin && (
                          <td className="py-3 px-4 text-center">
                            <select
                              value={o.status}
                              onChange={(e) => handleUpdateStatus(orderId, e.target.value as OrderStatus)}
                              disabled={updatingOrderId === orderId}
                              className="bg-slate-50 border border-slate-300 rounded px-2 py-1 text-[11px] font-semibold text-slate-800 focus:outline-none focus:border-blue-600"
                            >
                              <option value="COMPLETED">Mark Completed</option>
                              <option value="PENDING">Mark Pending</option>
                              <option value="CANCELLED">Mark Cancelled</option>
                              <option value="REFUNDED">Mark Refunded</option>
                            </select>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
