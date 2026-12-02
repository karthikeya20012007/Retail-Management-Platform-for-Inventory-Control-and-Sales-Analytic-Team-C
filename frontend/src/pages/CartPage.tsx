import React, { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Trash2,
  Building2,
  CheckCircle2,
  ShieldCheck,
  Truck,
  ArrowRight,
  ArrowLeft,
  CreditCard,
  Lock,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../api/client';
import type { Order } from '../types';
import { ProductImage } from '../components/ProductImage';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { EmptyState } from '../components/ui/EmptyState';
import { useToast } from '../components/ui/Toast';
import { formatINR } from '../utils/formatters';

export const CartPage: React.FC = () => {
  const { items, removeFromCart, updateQuantity, clearCart, cartSubtotal, totalItems } = useCart();
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [checkoutStep, setCheckoutStep] = useState<1 | 2 | 3>(1);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  // Checkout address form
  const [shippingData, setShippingData] = useState({
    companyName: user?.full_name ? `${user.full_name} Enterprise Ltd` : 'Tech Retailers India Pvt Ltd',
    gstin: '29ABCDE1234F1Z5',
    addressLine: 'Block 4B, Electronic City Phase 1',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560100',
    contactPhone: '+91 98765 43210',
  });

  // Group items by vendor
  const vendorGroups = useMemo(() => {
    const groups: Record<string, { vendorName: string; vendorId: string; items: typeof items; subtotal: number }> = {};

    items.forEach((item) => {
      const vId = item.product.vendor_id || 'v-default';
      const vName = item.product.store_name || 'Verified Marketplace Vendor';

      if (!groups[vId]) {
        groups[vId] = { vendorName: vName, vendorId: vId, items: [], subtotal: 0 };
      }

      groups[vId].items.push(item);
      const price = typeof item.product.price === 'number' ? item.product.price : parseFloat(item.product.price) || 0;
      groups[vId].subtotal += price * item.quantity;
    });

    return Object.values(groups);
  }, [items]);

  const gstAmount = cartSubtotal * 0.18;
  const finalTotal = cartSubtotal; // All prices already include GST

  const handleCheckoutSubmit = async () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: { pathname: '/cart' } } });
      return;
    }

    if (user?.role !== 'CUSTOMER') {
      setCheckoutError(
        `Your account has role '${user?.role}'. Checkout is reserved for Customer accounts. Please sign in as a Customer to place orders.`
      );
      return;
    }

    if (items.length === 0) return;

    try {
      setCheckoutLoading(true);
      setCheckoutError(null);

      const payload = {
        items: items.map((i) => ({
          product_id: i.product.id,
          quantity: i.quantity,
        })),
      };

      const res = await apiClient.post<Order>('/orders/checkout', payload);
      setConfirmedOrder(res.data);
      clearCart();
      toast.success('Your multi-vendor order has been placed and inventory reserved atomically.', 'Order Placed');
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      if (typeof detail === 'string') {
        setCheckoutError(detail);
      } else if (Array.isArray(detail)) {
        setCheckoutError(detail.map((d: any) => d.msg).join(', '));
      } else {
        setCheckoutError('An unexpected error occurred during checkout. Please try again.');
      }
    } finally {
      setCheckoutLoading(false);
    }
  };

  // =========================================================================
  // ORDER CONFIRMATION SCREEN
  // =========================================================================
  if (confirmedOrder) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xl p-8 sm:p-12 text-center space-y-6">
          <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center mx-auto shadow-sm">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div>
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-3 py-1 rounded-full uppercase tracking-wider">
              Order Confirmed & Stock Reserved
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-3 mb-2">
              Thank You for Your Procurement Order!
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
              Your multi-vendor request has been placed. PostgreSQL row-level locks have decremented vendor inventory units.
            </p>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 rounded-2xl p-6 max-w-md mx-auto text-left text-xs space-y-3">
            <div className="flex justify-between items-center pb-2 border-b border-slate-200 dark:border-slate-700">
              <span className="text-slate-500">Order ID:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100 select-all">
                {confirmedOrder.id}
              </span>
            </div>
            <div className="flex justify-between items-center pb-2 border-b border-slate-200 dark:border-slate-700">
              <span className="text-slate-500">Status:</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {confirmedOrder.status}
              </span>
            </div>
            <div className="flex justify-between items-center pb-2 border-b border-slate-200 dark:border-slate-700">
              <span className="text-slate-500">Total Charged:</span>
              <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 text-sm">
                {formatINR(confirmedOrder.total_amount)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Tax Invoicing:</span>
              <span className="font-medium text-slate-700 dark:text-slate-300">
                GSTIN: {shippingData.gstin}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-4">
            <Button variant="primary" size="md" onClick={() => navigate('/orders')}>
              View in My Orders →
            </Button>
            <Button variant="outline" size="md" onClick={() => navigate('/products')}>
              Continue Hardware Shopping
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // EMPTY CART SCREEN
  // =========================================================================
  if (items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20">
        <EmptyState
          title="Your procurement cart is empty"
          description="Browse our catalog of commercial 2D scanners, RFID readers, POS workstations, and IoT telemetry nodes to add items."
          actionLabel="Explore Hardware Catalog"
          onAction={() => navigate('/products')}
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header & Multi-Step Progress Indicator */}
      <div className="pb-6 border-b border-slate-200/80 dark:border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              B2B Procurement Cart
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Multi-vendor consolidation with unified 18% GST invoicing and atomic stock allocation.
            </p>
          </div>

          {/* Checkout Steps Progress */}
          <div className="flex items-center gap-2">
            {[
              { num: 1, label: 'Cart Review' },
              { num: 2, label: 'Company & GST' },
              { num: 3, label: 'Payment' },
            ].map((s, idx) => (
              <React.Fragment key={s.num}>
                {idx > 0 && <div className="w-8 h-0.5 bg-slate-200 dark:bg-slate-700" />}
                <div
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                    checkoutStep === s.num
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : checkoutStep > s.num
                      ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  <span>{s.num}</span>
                  <span className="hidden sm:inline">{s.label}</span>
                </div>
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>

      {checkoutError && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
          <strong>Checkout Error:</strong> {checkoutError}
        </div>
      )}

      {/* Main 2-Column Cart Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* ======================================================================= */}
        {/* LEFT COLUMN: Items Grouped by Vendor / Address Form                    */}
        {/* ======================================================================= */}
        <div className="lg:col-span-8 space-y-6">
          {checkoutStep === 1 && (
            <div className="space-y-6">
              {vendorGroups.map((group) => (
                <div
                  key={group.vendorId}
                  className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm space-y-4"
                >
                  {/* Vendor Group Header */}
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600">
                        <Building2 className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                          Vendor: {group.vendorName}
                        </h3>
                        <p className="text-[10px] text-slate-400 font-mono">
                          Supplier ID: {group.vendorId}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 font-mono">
                      Subtotal: {formatINR(group.subtotal)}
                    </span>
                  </div>

                  {/* Items in this vendor group */}
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {group.items.map((item) => {
                      const itemPrice =
                        typeof item.product.price === 'number'
                          ? item.product.price
                          : parseFloat(item.product.price) || 0;

                      return (
                        <div
                          key={item.product.id}
                          className="py-4 flex flex-col sm:flex-row items-center justify-between gap-4"
                        >
                          <div className="flex items-center gap-3 w-full sm:w-auto">
                            <div className="w-16 h-16 rounded-xl bg-slate-50 dark:bg-slate-800 overflow-hidden shrink-0">
                              <ProductImage product={item.product} fit="contain" aspectRatio="square" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <Link
                                to={`/products/${item.product.id}`}
                                className="text-xs font-bold text-slate-900 dark:text-white hover:text-indigo-600 line-clamp-1"
                              >
                                {item.product.title}
                              </Link>
                              <p className="text-[10px] text-slate-400 font-mono">
                                SKU: {item.product.sku || 'N/A'} • {item.product.category}
                              </p>
                              <p className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400 mt-1">
                                {formatINR(itemPrice)} each
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto">
                            {/* Quantity Stepper */}
                            <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800">
                              <button
                                onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                                className="px-2.5 py-1 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-200 dark:hover:bg-slate-700 rounded-l-xl"
                              >
                                -
                              </button>
                              <span className="px-3 py-1 text-xs font-bold font-mono text-slate-900 dark:text-white min-w-[28px] text-center">
                                {item.quantity}
                              </span>
                              <button
                                onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                                disabled={item.quantity >= item.product.stock_quantity}
                                className="px-2.5 py-1 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-200 dark:hover:bg-slate-700 rounded-r-xl disabled:opacity-40"
                              >
                                +
                              </button>
                            </div>

                            <span className="text-xs font-mono font-bold text-slate-900 dark:text-white w-24 text-right">
                              {formatINR(itemPrice * item.quantity)}
                            </span>

                            <button
                              onClick={() => {
                                removeFromCart(item.product.id);
                                toast.info(`Removed ${item.product.title}`);
                              }}
                              className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors"
                              title="Remove item"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {checkoutStep === 2 && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6">
              <div className="pb-3 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Step 2: Company GSTIN & Delivery Address
                  </h3>
                  <p className="text-xs text-slate-500">
                    Required for 18% Input Tax Credit GST Invoicing.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Registered Company Name"
                  value={shippingData.companyName}
                  onChange={(e) => setShippingData({ ...shippingData, companyName: e.target.value })}
                  required
                />
                <Input
                  label="Company GSTIN (15 Digits)"
                  value={shippingData.gstin}
                  onChange={(e) => setShippingData({ ...shippingData, gstin: e.target.value })}
                  placeholder="e.g. 29ABCDE1234F1Z5"
                  required
                />
              </div>

              <Input
                label="Delivery Street Address"
                value={shippingData.addressLine}
                onChange={(e) => setShippingData({ ...shippingData, addressLine: e.target.value })}
                required
              />

              <div className="grid grid-cols-3 gap-4">
                <Input
                  label="City"
                  value={shippingData.city}
                  onChange={(e) => setShippingData({ ...shippingData, city: e.target.value })}
                  required
                />
                <Input
                  label="State"
                  value={shippingData.state}
                  onChange={(e) => setShippingData({ ...shippingData, state: e.target.value })}
                  required
                />
                <Input
                  label="Postal Code (PIN)"
                  value={shippingData.postalCode}
                  onChange={(e) => setShippingData({ ...shippingData, postalCode: e.target.value })}
                  required
                />
              </div>

              <Input
                label="Contact Phone / Logistics Escalation"
                value={shippingData.contactPhone}
                onChange={(e) => setShippingData({ ...shippingData, contactPhone: e.target.value })}
                required
              />
            </div>
          )}

          {checkoutStep === 3 && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6">
              <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Step 3: Payment Method & Atomic Stock Lock
                </h3>
                <p className="text-xs text-slate-500">
                  Select corporate payment rails. Transaction triggers immediate PostgreSQL stock decrement.
                </p>
              </div>

              <div className="space-y-3">
                <label className="flex items-center gap-3 p-4 rounded-2xl border-2 border-indigo-600 bg-indigo-50/40 dark:bg-indigo-950/40 cursor-pointer">
                  <CreditCard className="w-5 h-5 text-indigo-600" />
                  <div className="flex-1">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      Corporate Net Banking / NEFT / RTGS
                    </p>
                    <p className="text-[11px] text-slate-500">Instant B2B settlement with automated reconciliation</p>
                  </div>
                  <span className="w-4 h-4 rounded-full border-4 border-indigo-600" />
                </label>

                <label className="flex items-center gap-3 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  <Lock className="w-5 h-5 text-slate-400" />
                  <div className="flex-1">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      Commercial Purchase Order (PO) 30-Day Credit
                    </p>
                    <p className="text-[11px] text-slate-500">Enterprise credit limit verified against your customer segment</p>
                  </div>
                  <span className="w-4 h-4 rounded-full border border-slate-300" />
                </label>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-400 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  <span>PostgreSQL Concurrency Safeguard</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  Upon clicking "Confirm & Authorize Order", row-level SELECT ... FOR UPDATE locks will atomically reserve all {totalItems} items.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* ======================================================================= */}
        {/* RIGHT COLUMN: Order Summary Sticky Card                                */}
        {/* ======================================================================= */}
        <div className="lg:col-span-4 sticky top-20">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6">
            <h3 className="text-base font-bold text-slate-900 dark:text-white pb-3 border-b border-slate-100 dark:border-slate-800">
              Procurement Order Summary
            </h3>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between text-slate-500">
                <span>Items Subtotal ({totalItems} units):</span>
                <span className="font-mono text-slate-800 dark:text-slate-200">
                  {formatINR(cartSubtotal - gstAmount)}
                </span>
              </div>

              <div className="flex justify-between text-slate-500">
                <span>GST (18% Input Credit):</span>
                <span className="font-mono text-slate-800 dark:text-slate-200">
                  {formatINR(gstAmount)}
                </span>
              </div>

              <div className="flex justify-between text-slate-500">
                <span>Regional Freight:</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  FREE (B2B Priority)
                </span>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-between items-baseline">
                <div>
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    Total Order Value:
                  </span>
                  <p className="text-[10px] text-slate-400">Incl. all taxes & insurance</p>
                </div>
                <span className="text-xl font-extrabold font-mono text-indigo-600 dark:text-indigo-400">
                  {formatINR(finalTotal)}
                </span>
              </div>
            </div>

            {/* Stepper Buttons */}
            <div className="space-y-3 pt-2">
              {checkoutStep === 1 && (
                <Button
                  fullWidth
                  variant="primary"
                  size="lg"
                  onClick={() => setCheckoutStep(2)}
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                >
                  Proceed to Delivery Details
                </Button>
              )}

              {checkoutStep === 2 && (
                <div className="space-y-2">
                  <Button
                    fullWidth
                    variant="primary"
                    size="lg"
                    onClick={() => setCheckoutStep(3)}
                    rightIcon={<ArrowRight className="w-4 h-4" />}
                  >
                    Proceed to Payment Rails
                  </Button>
                  <Button
                    fullWidth
                    variant="ghost"
                    size="sm"
                    onClick={() => setCheckoutStep(1)}
                    leftIcon={<ArrowLeft className="w-4 h-4" />}
                  >
                    Back to Cart Review
                  </Button>
                </div>
              )}

              {checkoutStep === 3 && (
                <div className="space-y-2">
                  <Button
                    fullWidth
                    variant="primary"
                    size="lg"
                    onClick={handleCheckoutSubmit}
                    isLoading={checkoutLoading}
                    leftIcon={<Lock className="w-4 h-4" />}
                  >
                    Confirm & Place Order ({formatINR(finalTotal)})
                  </Button>
                  <Button
                    fullWidth
                    variant="ghost"
                    size="sm"
                    onClick={() => setCheckoutStep(2)}
                    leftIcon={<ArrowLeft className="w-4 h-4" />}
                  >
                    Back to Address
                  </Button>
                </div>
              )}
            </div>

            {/* Trust Assurances */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2 text-[11px] text-slate-500">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>GST Tax Invoice generated immediately</span>
              </div>
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-indigo-500 shrink-0" />
                <span>24-48 hr dispatch from regional hubs</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
