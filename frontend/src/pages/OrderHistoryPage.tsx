import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  Calendar,
  ChevronDown,
  Download,
  AlertCircle,
} from 'lucide-react';
import { apiClient } from '../api/client';
import type { Order } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { ProductImage } from '../components/ProductImage';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { useToast } from '../components/ui/Toast';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { formatINR, formatDateTime } from '../utils/formatters';

export const OrderHistoryPage: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const { toast } = useToast();

  const fetchOrders = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await apiClient.get<Order[]>('/orders/me');
      setOrders(res.data || []);
      if (res.data && res.data.length > 0) {
        setExpandedOrderId(res.data[0].id);
      }
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to retrieve order history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const toggleExpand = (id: string) => {
    setExpandedOrderId((prev) => (prev === id ? null : id));
  };

  const handleCancelOrder = async (orderId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      setCancellingId(orderId);
      await apiClient.patch(`/orders/${orderId}/status`, { status: 'CANCELLED' });
      toast.success('Order cancelled. Inventory reserved has been restored.');
      fetchOrders();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to cancel order.');
    } finally {
      setCancellingId(null);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-4">
        <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded w-1/4 animate-pulse" />
        <div className="h-28 bg-slate-200 dark:bg-slate-800 rounded-2xl animate-pulse" />
        <div className="h-28 bg-slate-200 dark:bg-slate-800 rounded-2xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-200/80 dark:border-slate-800">
        <div>
          <Breadcrumbs items={[{ label: 'Account' }, { label: 'Procurement Orders' }]} />
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-1">
            Your Procurement Orders
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Track past multi-vendor transactions, itemized hardware shipments, and GST tax invoices.
          </p>
        </div>
        <Link
          to="/products"
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold transition-colors shadow-xs"
        >
          + Continue Hardware Shopping
        </Link>
      </div>

      {error ? (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 p-6 rounded-2xl text-center">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
          <p className="text-sm font-bold mb-1">Error Loading Orders</p>
          <p className="text-xs mb-4">{error}</p>
          <Button onClick={fetchOrders} size="sm" variant="danger">
            Retry Loading
          </Button>
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<Package className="w-7 h-7" />}
          title="No procurement orders found"
          description="You have not placed any hardware orders yet. Discover our verified 2D scanners, RFID readers, and POS workstations."
          actionLabel="Browse Hardware Catalog"
          onAction={() => window.location.assign('/products')}
        />
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const isExpanded = expandedOrderId === order.id;

            return (
              <div
                key={order.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-xs hover:shadow-md transition-shadow"
              >
                {/* Accordion Summary Header */}
                <div
                  onClick={() => toggleExpand(order.id)}
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer hover:bg-slate-50/50 dark:hover:bg-slate-850/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center shrink-0">
                      <Package className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                          #{order.id.substring(0, 12)}
                        </span>
                        <StatusBadge status={order.status} size="sm" />
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1.5">
                        <Calendar className="w-3 h-3" />
                        <span>Placed on {formatDateTime(order.created_at)}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-6">
                    <div className="text-left md:text-right">
                      <div className="text-sm font-extrabold font-mono text-slate-900 dark:text-white">
                        {formatINR(order.total_amount)}
                      </div>
                      <span className="text-[10px] text-slate-400">
                        {order.items?.length || 0} hardware items
                      </span>
                    </div>

                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 transition-transform ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                    />
                  </div>
                </div>

                {/* Expanded Item Details */}
                {isExpanded && (
                  <div className="px-5 pb-5 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-4 animate-fade-in">
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {order.items?.map((item) => (
                        <div
                          key={item.id}
                          className="py-3 flex items-center justify-between gap-4 text-xs"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-lg bg-slate-50 dark:bg-slate-800 shrink-0 overflow-hidden">
                              <ProductImage
                                product={{
                                  id: item.product_id,
                                  title: item.product_title || 'Hardware Item',
                                }}
                                fit="contain"
                                aspectRatio="square"
                              />
                            </div>
                            <div className="min-w-0">
                              <h4 className="font-semibold text-slate-900 dark:text-white truncate">
                                {item.product_title || `Hardware Item (${item.product_id})`}
                              </h4>
                              <p className="text-[10px] text-slate-400 font-mono">
                                {item.store_name ? `${item.store_name} • ` : ''}{item.quantity} unit(s) @ {formatINR(item.unit_price)}
                              </p>
                            </div>
                          </div>

                          <span className="font-mono font-bold text-slate-900 dark:text-white shrink-0">
                            {formatINR(item.subtotal || Number(item.unit_price) * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Bottom Actions */}
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap justify-between items-center gap-3">
                      <div className="flex items-center gap-2">
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => toast.info('Simulated GST Tax Invoice PDF downloaded.')}
                          leftIcon={<Download className="w-3.5 h-3.5" />}
                        >
                          GST Invoice (PDF)
                        </Button>
                      </div>

                      {order.status === 'PENDING' && (
                        <Button
                          size="xs"
                          variant="danger"
                          onClick={(e) => handleCancelOrder(order.id, e)}
                          isLoading={cancellingId === order.id}
                        >
                          Cancel Order & Restore Stock
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
