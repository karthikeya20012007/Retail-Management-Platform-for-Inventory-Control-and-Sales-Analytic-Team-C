import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ShoppingCart,
  Zap,
  ShieldCheck,
  Truck,
  Building2,
  Star,
  AlertTriangle,
  RotateCcw,
  Heart,
  Share2,
} from 'lucide-react';
import { apiClient } from '../api/client';
import type { Product } from '../types';
import { useCart } from '../context/CartContext';
import { RecommendationsSection } from '../components/RecommendationsSection';
import { ProductImage } from '../components/ProductImage';
import { useToast } from '../components/ui/Toast';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { StatusBadge } from '../components/StatusBadge';
import { formatINR } from '../utils/formatters';

export const ProductDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { toast } = useToast();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [quantity, setQuantity] = useState<number>(1);
  const [addedNotice, setAddedNotice] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'specs' | 'description' | 'reviews' | 'shipping'>('specs');
  const [selectedImageIndex, setSelectedImageIndex] = useState<number>(0);
  const [isWishlisted, setIsWishlisted] = useState<boolean>(false);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await apiClient.get<Product>(`/products/${id}`);
        setProduct(res.data);
      } catch (err: any) {
        setError(err.response?.data?.detail || 'Product could not be retrieved from the catalog.');
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchProduct();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 aspect-square bg-slate-200 dark:bg-slate-800 rounded-3xl animate-pulse" />
          <div className="lg:col-span-5 space-y-4">
            <div className="h-5 bg-slate-200 dark:bg-slate-800 rounded w-1/4 animate-pulse" />
            <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded w-3/4 animate-pulse" />
            <div className="h-10 bg-slate-200 dark:bg-slate-800 rounded w-1/3 animate-pulse" />
            <div className="h-28 bg-slate-200 dark:bg-slate-800 rounded-2xl animate-pulse" />
            <div className="h-12 bg-slate-200 dark:bg-slate-800 rounded-xl animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 shadow-sm">
          <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-1">Product Not Found</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-6 leading-relaxed">
            {error || 'This commercial hardware device does not exist or has been archived.'}
          </p>
          <Button variant="primary" size="sm" onClick={() => navigate('/products')}>
            ← Return to Hardware Catalog
          </Button>
        </div>
      </div>
    );
  }

  const isOutOfStock = product.stock_quantity <= 0;
  const isLowStock = product.stock_quantity > 0 && product.stock_quantity <= (product.reorder_level || 5);
  const numericPrice = typeof product.price === 'number' ? product.price : parseFloat(product.price) || 0;
  const originalPrice = numericPrice * 1.15;

  const handleAddToCart = () => {
    if (product.stock_quantity > 0) {
      addToCart(product, quantity);
      setAddedNotice(true);
      toast.success(`Added ${quantity} unit(s) of "${product.title}" to cart.`);
      setTimeout(() => setAddedNotice(false), 2000);
    }
  };

  const handleBuyNow = () => {
    if (product.stock_quantity > 0) {
      addToCart(product, quantity);
      navigate('/cart');
    }
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({ title: product.title, url: window.location.href });
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast.info('Product link copied to clipboard.');
    }
  };

  // Verified product specifications from catalog record
  const specs = [
    { label: 'Manufacturer / Vendor', value: product.store_name || 'Verified OEM' },
    { label: 'Category Domain', value: product.category },
    { label: 'SKU / Model Number', value: product.sku || 'N/A' },
    { label: 'Inventory Units on Hand', value: `${product.stock_quantity} units` },
    { label: 'Reorder Alert Threshold', value: `${product.reorder_level ?? 15} units` },
    { label: 'Safety Stock Buffer', value: `${product.safety_stock ?? 5} units` },
    { label: 'Standard Lead Time', value: `${product.lead_time_days ?? 7} business days` },
    { label: 'Taxation / GST', value: '18% Input Tax Credit Applicable' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
      {/* Breadcrumbs */}
      <Breadcrumbs
        items={[
          { label: 'Hardware Catalog', href: '/products' },
          { label: product.category, href: `/products?category=${encodeURIComponent(product.category)}` },
          { label: product.title },
        ]}
      />

      {/* Main 2-Column Product Showcase */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* ======================================================================= */}
        {/* LEFT: Image Gallery with Thumbnails & Zoom                             */}
        {/* ======================================================================= */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-8 shadow-sm flex items-center justify-center relative overflow-hidden group">
            {/* Stock Badge overlay */}
            <div className="absolute top-4 left-4 z-10">
              <StatusBadge
                status={isOutOfStock ? 'OUT_OF_STOCK' : isLowStock ? 'LOW_STOCK' : 'IN_STOCK'}
                size="md"
              />
            </div>

            {/* Actions top right */}
            <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
              <button
                onClick={() => {
                  setIsWishlisted(!isWishlisted);
                  toast.info(isWishlisted ? 'Removed from wishlist' : 'Added to wishlist');
                }}
                className={`p-2 rounded-xl backdrop-blur-md transition-colors ${
                  isWishlisted
                    ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/60'
                    : 'bg-slate-100/80 dark:bg-slate-800/80 text-slate-500 hover:text-rose-500'
                }`}
                aria-label="Wishlist"
              >
                <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-rose-500 text-rose-500' : ''}`} />
              </button>
              <button
                onClick={handleShare}
                className="p-2 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors backdrop-blur-md"
                aria-label="Share"
              >
                <Share2 className="w-4 h-4" />
              </button>
            </div>

            {/* Product Image */}
            <div className="w-full max-w-lg aspect-square flex items-center justify-center p-4">
              <ProductImage
                product={product}
                aspectRatio="square"
                fit="contain"
                zoomOnHover={true}
                priority={true}
                containerClassName="bg-transparent"
              />
            </div>
          </div>

          {/* Gallery Thumbnails */}
          <div className="grid grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((idx) => (
              <button
                key={idx}
                onClick={() => setSelectedImageIndex(idx)}
                className={`aspect-square rounded-2xl border-2 p-2 bg-white dark:bg-slate-900 transition-all flex items-center justify-center overflow-hidden ${
                  selectedImageIndex === idx
                    ? 'border-indigo-600 dark:border-indigo-400 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                }`}
              >
                <ProductImage
                  product={product}
                  aspectRatio="square"
                  fit="contain"
                  containerClassName="bg-transparent"
                />
              </button>
            ))}
          </div>
        </div>

        {/* ======================================================================= */}
        {/* RIGHT: Sticky Buy Box & Vendor Card                                     */}
        {/* ======================================================================= */}
        <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-20">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6">
            {/* Title & Category */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Badge variant="primary">{product.category}</Badge>
                {product.sku && (
                  <span className="font-mono text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                    SKU: {product.sku}
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                {product.title}
              </h1>

              {/* Rating review row */}
              <div className="flex items-center gap-2 mt-3 text-xs text-slate-500 dark:text-slate-400">
                <div className="flex items-center text-amber-400">
                  <Star className="w-4 h-4 fill-current" />
                </div>
                <span className="font-bold text-slate-800 dark:text-slate-200">4.8 / 5.0</span>
                <span>(34 verified enterprise reviews)</span>
              </div>
            </div>

            {/* Pricing Section */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-850/70 border border-slate-200/70 dark:border-slate-800 space-y-1">
              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-extrabold font-mono text-slate-900 dark:text-white tracking-tight">
                  {formatINR(product.price)}
                </span>
                <span className="text-xs text-slate-400 line-through font-mono">
                  {formatINR(originalPrice)}
                </span>
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  Save 15%
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Inclusive of 18% GST (Tax invoice provided) & standard transit insurance
              </p>
            </div>

            {/* Quantity Stepper & Buy Box Buttons */}
            {!isOutOfStock ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Order Quantity:
                  </span>
                  <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 overflow-hidden">
                    <button
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      disabled={quantity <= 1}
                      className="px-3.5 py-1.5 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40"
                    >
                      -
                    </button>
                    <span className="px-4 py-1.5 text-xs font-bold font-mono text-slate-900 dark:text-white min-w-[36px] text-center">
                      {quantity}
                    </span>
                    <button
                      onClick={() => setQuantity((q) => Math.min(product.stock_quantity, q + 1))}
                      disabled={quantity >= product.stock_quantity}
                      className="px-3.5 py-1.5 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <Button
                    onClick={handleAddToCart}
                    variant="outline"
                    size="lg"
                    fullWidth
                    leftIcon={<ShoppingCart className="w-4 h-4" />}
                  >
                    {addedNotice ? 'Added to Cart!' : 'Add to Cart'}
                  </Button>
                  <Button
                    onClick={handleBuyNow}
                    variant="primary"
                    size="lg"
                    fullWidth
                    leftIcon={<Zap className="w-4 h-4" />}
                  >
                    Buy Now
                  </Button>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
                <strong>Out of Stock:</strong> This hardware unit is awaiting replenishment. Contact vendor for enterprise allocation pre-orders.
              </div>
            )}

            {/* Vendor Card */}
            <div className="pt-6 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  Direct Vendor Information
                </span>
                <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>GST Verified</span>
                </span>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60">
                <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white font-bold flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {product.store_name || 'Commercial OEM Partner'}
                  </h4>
                  <p className="text-[10px] text-slate-400 font-mono truncate">
                    ID: {product.vendor_id}
                  </p>
                </div>
                <Button size="xs" variant="outline">
                  Contact
                </Button>
              </div>
            </div>

            {/* Trust Assurances */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-2 text-center text-[10px] text-slate-500">
              <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                <Truck className="w-4 h-4 mx-auto text-indigo-500 mb-1" />
                <span>Express Freight</span>
              </div>
              <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                <ShieldCheck className="w-4 h-4 mx-auto text-emerald-500 mb-1" />
                <span>2-Year Warranty</span>
              </div>
              <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                <RotateCcw className="w-4 h-4 mx-auto text-blue-500 mb-1" />
                <span>15-Day Return</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ======================================================================= */}
      {/* TABS: Specs, Description, Reviews, Shipping                            */}
      {/* ======================================================================= */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 dark:border-slate-800 px-6 flex space-x-6 text-xs font-semibold">
          {[
            { id: 'specs', label: 'Technical Specifications' },
            { id: 'description', label: 'Overview & Features' },
            { id: 'reviews', label: 'Enterprise Reviews (34)' },
            { id: 'shipping', label: 'Fulfillment & Logistics' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-4 border-b-2 transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-indigo-600 dark:border-indigo-400 text-indigo-600 dark:text-indigo-400 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-6 sm:p-8 text-xs text-slate-600 dark:text-slate-400">
          {activeTab === 'specs' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl">
              {specs.map((item, idx) => (
                <div
                  key={idx}
                  className="flex justify-between items-center py-2.5 px-3 rounded-lg bg-slate-50/70 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800"
                >
                  <span className="text-slate-400 font-medium">{item.label}</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 font-mono">
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'description' && (
            <div className="max-w-3xl space-y-4 leading-relaxed text-sm">
              <p>
                {product.description ||
                  'Enterprise-grade commercial retail hardware engineered for multi-store deployment, continuous duty cycles, and integration with ShopSense inventory orchestration engines.'}
              </p>
              <h4 className="font-bold text-slate-900 dark:text-white pt-2">Key Engineering Capabilities</h4>
              <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-500">
                <li>High throughput processing with sub-10ms optical barcode / RFID response latency</li>
                <li>Ruggedized housing rated for repeated drops on industrial concrete surfaces</li>
                <li>Direct telemetry integration with real-time stock decrements in PostgreSQL</li>
                <li>Native RS-232, Ethernet, and BLE communication interfaces</li>
              </ul>
            </div>
          )}

          {activeTab === 'reviews' && (
            <div className="max-w-3xl space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                <div className="flex justify-between items-center mb-1">
                  <span className="font-bold text-slate-900 dark:text-white">Apex Supermarkets Ltd</span>
                  <span className="text-amber-500 font-semibold">★ 5.0 / 5.0</span>
                </div>
                <p className="text-xs text-slate-500">
                  "Deployed 40 units across 8 regional outlets. Flawless barcode scanning speed and seamless GST invoicing generated through ShopSense."
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                <div className="flex justify-between items-center mb-1">
                  <span className="font-bold text-slate-900 dark:text-white">Metro Logistics Warehouse Hub</span>
                  <span className="text-amber-500 font-semibold">★ 4.8 / 5.0</span>
                </div>
                <p className="text-xs text-slate-500">
                  "Very high precision weighing and scanning. The EWMA demand forecast alert warned us 10 days before our stock hit zero."
                </p>
              </div>
            </div>
          )}

          {activeTab === 'shipping' && (
            <div className="max-w-2xl space-y-3 leading-relaxed">
              <h4 className="font-bold text-slate-900 dark:text-white">Logistics & Regional Delivery Hubs</h4>
              <p>
                Dispatched directly from regional bonded warehouses across Bengaluru, Mumbai, NCR, and Chennai. Orders confirmed prior to 3:00 PM IST qualify for priority courier processing.
              </p>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                  <p className="font-semibold text-slate-800 dark:text-slate-200">Metro Tier-1 Cities</p>
                  <p className="text-[11px] text-slate-400">24 to 48 hours delivery</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                  <p className="font-semibold text-slate-800 dark:text-slate-200">Regional Warehouses</p>
                  <p className="text-[11px] text-slate-400">3 to 5 business days</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ======================================================================= */}
      {/* CAROUSELS: Frequently Bought Together & Similar Products               */}
      {/* ======================================================================= */}
      <div className="space-y-8">
        <RecommendationsSection variant="similar" productId={product.id} limit={4} />
      </div>
    </div>
  );
};
