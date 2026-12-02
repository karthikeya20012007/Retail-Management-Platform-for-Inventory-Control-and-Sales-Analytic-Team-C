import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ShieldCheck,
  ScanLine,
  Radio,
  Tag,
  Monitor,
  Scale,
  Printer,
  Wifi,
  Users,
  ChevronDown,
  Building2,
  Cpu,
  BarChart2,
  FileText,
} from 'lucide-react';
import { apiClient } from '../api/client';
import type { Product, ProductListResponse, StorefrontSummaryResponse } from '../types';
import { ProductCard } from '../components/ProductCard';
import { useAuth } from '../context/AuthContext';
import { RecommendationsSection } from '../components/RecommendationsSection';
import { CardSkeleton } from '../components/ui/Skeleton';
import { Button } from '../components/ui/Button';
import { formatINR } from '../utils/formatters';

interface CategoryPresentationMeta {
  displayName: string;
  subtitle: string;
  icon: React.ReactNode;
  badge: string;
}

export const HomePage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [bestsellerProducts, setBestsellerProducts] = useState<Product[]>([]);
  const [storefrontSummary, setStorefrontSummary] = useState<StorefrontSummaryResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    const loadHomeData = async () => {
      try {
        setLoading(true);
        const [res1, res2, summaryRes] = await Promise.allSettled([
          apiClient.get<ProductListResponse>('/products?page=1&page_size=8'),
          apiClient.get<ProductListResponse>('/products?page=2&page_size=4'),
          apiClient.get<StorefrontSummaryResponse>('/products/storefront-summary'),
        ]);
        if (res1.status === 'fulfilled') {
          setFeaturedProducts(res1.value.data.items || []);
        }
        if (res2.status === 'fulfilled') {
          setBestsellerProducts(res2.value.data.items || []);
        }
        if (summaryRes.status === 'fulfilled') {
          setStorefrontSummary(summaryRes.value.data);
        }
      } catch (err) {
        console.error('Failed to load home page products', err);
      } finally {
        setLoading(false);
      }
    };
    loadHomeData();
  }, []);

  const categoryMetaMap: Record<string, CategoryPresentationMeta> = {
    'Barcode & QR Scanners': {
      displayName: 'Barcode & QR Scanners',
      subtitle: 'Cordless, handheld & in-counter 2D imagers',
      icon: <ScanLine className="w-6 h-6 text-indigo-500" />,
      badge: 'Scanners',
    },
    'Point of Sale (POS) Terminals': {
      displayName: 'POS Touchstations',
      subtitle: 'Dual-display capacitive commercial workstations',
      icon: <Monitor className="w-6 h-6 text-violet-500" />,
      badge: 'Terminals',
    },
    'RFID Tags & Smart Readers': {
      displayName: 'RFID Infrastructure',
      subtitle: 'UHF portals, fixed antennas & printable tags',
      icon: <Radio className="w-6 h-6 text-blue-500" />,
      badge: 'RFID',
    },
    'Electronic Shelf Labels (ESL)': {
      displayName: 'Electronic Shelf Labels',
      subtitle: 'Dynamic wireless e-paper price displays',
      icon: <Tag className="w-6 h-6 text-emerald-500" />,
      badge: 'Smart Retail',
    },
    'Inventory Counting Scales': {
      displayName: 'Precision Counting Scales',
      subtitle: 'High-capacity platform & bench scales',
      icon: <Scale className="w-6 h-6 text-amber-500" />,
      badge: 'Industrial',
    },
    'Cash Drawers & Receipt Printers': {
      displayName: 'Printers & Peripherals',
      subtitle: 'Thermal POS printers & heavy-duty drawers',
      icon: <Printer className="w-6 h-6 text-rose-500" />,
      badge: 'Peripherals',
    },
    'IoT Environmental Sensors': {
      displayName: 'IoT Telemetry Sensors',
      subtitle: 'Cold-chain temperature & humidity loggers',
      icon: <Wifi className="w-6 h-6 text-sky-500" />,
      badge: 'Telemetry',
    },
    'Footfall & Customer Tracking': {
      displayName: 'Footfall People Counters',
      subtitle: 'AI stereoscopic 3D customer tracking nodes',
      icon: <Users className="w-6 h-6 text-teal-500" />,
      badge: 'Analytics',
    },
  };

  const liveCategories = (storefrontSummary?.category_counts || []).map((c) => {
    const meta = categoryMetaMap[c.category];
    return {
      id: c.category,
      name: meta?.displayName || c.category,
      subtitle: meta?.subtitle || 'Verified enterprise hardware domain',
      icon: meta?.icon || <Cpu className="w-6 h-6 text-indigo-500" />,
      itemCount: `${c.product_count} SKUs`,
      badge: meta?.badge || 'Catalog',
    };
  });

  const liveVendors = storefrontSummary?.featured_vendors || [];

  const valueProps = [
    {
      icon: <Cpu className="w-6 h-6 text-indigo-500" />,
      title: 'Predictive ML Forecasting',
      description: 'Integrated EWMA and seasonal demand forecasting calculates suggested replenishment batches before stockouts happen.',
    },
    {
      icon: <ShieldCheck className="w-6 h-6 text-emerald-500" />,
      title: 'PostgreSQL Stock Isolation',
      description: 'Atomic row-level reservation prevents over-selling across multi-vendor checkout carts with full transaction rollback.',
    },
    {
      icon: <FileText className="w-6 h-6 text-blue-500" />,
      title: 'Automated GST 18% Invoicing',
      description: 'Generate compliance-ready B2B tax invoices with vendor GSTIN and buyer company details automatically formatted.',
    },
    {
      icon: <BarChart2 className="w-6 h-6 text-purple-500" />,
      title: 'Hybrid Recommendation Engine',
      description: '50% Collaborative filtering, 30% Category affinity, and 20% popularity scoring with seamless cold-start fallbacks.',
    },
  ];

  const faqs = [
    {
      q: 'How does multi-vendor checkout work in ShopSense?',
      a: 'Orders can contain hardware from multiple certified vendors simultaneously. Checkout automatically groups items by vendor, calculates separate GST breakdowns, and dispatches parallel order fulfillment workflows.',
    },
    {
      q: 'Are all product prices quoted in INR with GST?',
      a: 'Yes. All prices are listed in Indian Rupees (₹) with standard Indian digit grouping. Applicable 18% Goods and Services Tax (GST) is calculated transparently at checkout with full input tax credit invoicing.',
    },
    {
      q: 'What is the ML Inventory Demand Forecasting model?',
      a: 'ShopSense uses an exponentially weighted moving average (EWMA) demand forecasting pipeline combined with historical order velocity to predict stockout risk and calculate suggested restock batches.',
    },
    {
      q: 'How do vendors get approved on the marketplace?',
      a: 'Vendors register through a dedicated 3-step onboarding wizard. Marketplace administrators review business credentials, GSTIN registration, and catalog quality before granting approved listing status.',
    },
  ];

  return (
    <div className="bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* ========================================================================= */}
      {/* 1. HERO SECTION: 2-Column Benefit-Led Architecture                         */}
      {/* ========================================================================= */}
      <section className="relative overflow-hidden pt-12 pb-16 md:pt-20 md:pb-24 border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-b from-white via-slate-50/50 to-slate-50 dark:from-slate-900 dark:via-slate-950/80 dark:to-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Column: Headline, Subcopy, CTAs, Trust Strip */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/60 shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
                <span>Enterprise Retail Technology & Sensing Infrastructure</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.15]">
                Commercial Electronics & Retail IoT Infrastructure,{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 via-indigo-500 to-blue-500 dark:from-indigo-400 dark:to-blue-400">
                  Built for Scale.
                </span>
              </h1>

              <p className="text-slate-600 dark:text-slate-300 text-sm sm:text-base leading-relaxed max-w-xl">
                The consolidated B2B procurement marketplace for 2D barcode imagers, UHF RFID gateways, wireless electronic shelf labels, and POS workstations — backed by predictive ML demand forecasting.
              </p>

              {/* CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button
                  size="lg"
                  variant="primary"
                  onClick={() => navigate('/products')}
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                >
                  Explore Hardware Catalog
                </Button>

                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => navigate('/register/vendor')}
                  leftIcon={<Building2 className="w-4 h-4" />}
                >
                  Become a Verified Vendor
                </Button>
              </div>

              {/* Trust Stats Strip */}
              <div className="pt-6 border-t border-slate-200/80 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-4 text-left">
                <div>
                  <div className="text-xl sm:text-2xl font-bold font-mono text-slate-900 dark:text-white">
                    {storefrontSummary ? storefrontSummary.approved_vendors_count : '—'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Verified OEM Vendors</div>
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-bold font-mono text-slate-900 dark:text-white">
                    {storefrontSummary ? storefrontSummary.published_products_count : '—'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Commercial SKUs</div>
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-bold font-mono text-indigo-600 dark:text-indigo-400">18% GST</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Automated Tax Invoicing</div>
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-bold font-mono text-slate-900 dark:text-white">
                    {storefrontSummary ? storefrontSummary.category_counts.length : '—'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Hardware Categories</div>
                </div>
              </div>
            </div>

            {/* Right Column: Live Catalog Preview */}
            <div className="lg:col-span-5 relative">
              <div className="relative mx-auto w-full max-w-md lg:max-w-none">
                {/* Decorative background glow */}
                <div className="absolute -inset-4 bg-gradient-to-r from-indigo-500/20 via-blue-500/20 to-purple-500/20 rounded-3xl blur-2xl -z-10" />

                {/* Main showcase card */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-xl p-5 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-emerald-500" />
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Live B2B Hardware Catalog
                      </span>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-semibold">
                      ShopSense Live Feed
                    </span>
                  </div>

                  {loading ? (
                    <div className="space-y-3 py-2">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
                      ))}
                    </div>
                  ) : featuredProducts.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-500">
                      Catalog highlights unavailable. Browse full directory below.
                    </div>
                  ) : (
                    featuredProducts.slice(0, 3).map((item) => {
                      const meta = categoryMetaMap[item.category];
                      const isOos = item.stock_quantity <= 0;
                      const isLow = item.stock_quantity > 0 && item.stock_quantity <= (item.reorder_level ?? 15);
                      return (
                        <Link
                          key={item.id}
                          to={`/products/${item.id}`}
                          className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 flex items-center justify-between gap-3 hover:scale-[1.01] transition-transform"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center shrink-0">
                              {meta?.icon || <Cpu className="w-5 h-5 text-indigo-600" />}
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {item.title}
                              </h4>
                              <p className="text-[10px] text-slate-400 truncate">{item.category}</p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-xs font-bold font-mono text-slate-900 dark:text-slate-100">
                              {formatINR(item.price)}
                            </div>
                            <span
                              className={`text-[9px] font-semibold ${
                                isOos
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : isLow
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {isOos
                                ? '■ Backordered (0)'
                                : isLow
                                ? `▲ Low Stock (${item.stock_quantity})`
                                : `● In Stock (${item.stock_quantity})`}
                            </span>
                          </div>
                        </Link>
                      );
                    })
                  )}

                  <div className="pt-2 flex justify-between items-center text-[11px] text-slate-500">
                    <span>Transactional Multi-Vendor Allocation</span>
                    <Link to="/products" className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline">
                      View All {storefrontSummary ? storefrontSummary.published_products_count : ''} SKUs →
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 2. CATEGORY TILES: 8 Retail Technology Categories                          */}
      {/* ========================================================================= */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1">
              Curated Hardware Domains
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Explore Commercial Hardware Categories
            </h2>
          </div>
          <Link
            to="/products"
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 flex items-center gap-1"
          >
            <span>Browse Full Catalog</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {liveCategories.length === 0 ? (
            <div className="col-span-full py-6 text-center text-xs text-slate-500">
              {loading ? 'Loading live catalog categories...' : 'No published product categories available yet.'}
            </div>
          ) : (
            liveCategories.map((cat) => (
              <Link
                key={cat.id}
                to={`/products?category=${encodeURIComponent(cat.id)}`}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm hover:shadow-md hover:-translate-y-1 hover:border-indigo-300 dark:hover:border-indigo-700 transition-all duration-200 flex flex-col justify-between group"
              >
                <div>
                  <div className="flex justify-between items-start mb-4">
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 group-hover:bg-indigo-50 dark:group-hover:bg-indigo-950/60 transition-colors">
                      {cat.icon}
                    </div>
                    <span className="text-[10px] font-semibold font-mono text-slate-400 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">
                      {cat.itemCount}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                    {cat.subtitle}
                  </p>
                </div>

                <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                  <span className="font-medium text-[11px]">{cat.badge}</span>
                  <ArrowRight className="w-3.5 h-3.5 transform group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            ))
          )}
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 3. STOREFRONT PERSONALIZED RECOMMENDATIONS (Authenticated Customer)        */}
      {/* ========================================================================= */}
      {user && (
        <section className="py-8 bg-slate-100/50 dark:bg-slate-900/50 border-y border-slate-200/80 dark:border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <RecommendationsSection variant="for-me" />
          </div>
        </section>
      )}

      {/* ========================================================================= */}
      {/* 4. FEATURED PRODUCTS GRID                                                 */}
      {/* ========================================================================= */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1">
              Direct OEM Listings
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Featured Commercial Hardware
            </h2>
          </div>
          <Link
            to="/products"
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 flex items-center gap-1"
          >
            <span>View All Products</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>

      {/* ========================================================================= */}
      {/* 4B. MARKETPLACE BESTSELLERS SECTION                                       */}
      {/* ========================================================================= */}
      {bestsellerProducts.length > 0 && (
        <section className="py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-slate-200/60 dark:border-slate-800">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-amber-500 mb-1">
                Highest Procurement Volume
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                Marketplace Bestsellers
              </h2>
            </div>
            <Link
              to="/products"
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 flex items-center gap-1"
            >
              <span>Explore Bestsellers</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {bestsellerProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* ========================================================================= */}
      {/* 5. TOP VERIFIED VENDORS                                                    */}
      {/* ========================================================================= */}
      <section className="py-16 bg-white dark:bg-slate-900 border-y border-slate-200/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1">
                Verified Partners
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                Top Rated Marketplace Vendors
              </h2>
            </div>
            <Link
              to="/products"
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 flex items-center gap-1"
            >
              <span>Explore All Vendors</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {liveVendors.length === 0 ? (
              <div className="col-span-full py-6 text-center text-xs text-slate-500">
                {loading ? 'Loading verified storefronts...' : 'Verified supplier listings unavailable.'}
              </div>
            ) : (
              liveVendors.map((v) => (
                <div
                  key={v.vendor_id}
                  className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 bg-slate-50/50 dark:bg-slate-850/40 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white font-bold text-sm flex items-center justify-center shrink-0">
                      {v.store_name.substring(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {v.store_name}
                      </h3>
                      <p className="text-[10px] text-slate-400 truncate">
                        {v.primary_category || 'Commercial Hardware'}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-200/60 dark:border-slate-800">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Verification:</span>
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">Approved OEM</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Active Catalog SKUs:</span>
                      <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                        {v.published_product_count} items
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 6. WHY SHOPSENSE (Value Propositions)                                      */}
      {/* ========================================================================= */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <div className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1">
            Engineered For Scale
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Why Enterprise Retailers Procure with ShopSense
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
            From automated GST tax compliance to predictive machine learning forecasting, ShopSense modernizes industrial hardware procurement.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {valueProps.map((prop, idx) => (
            <div
              key={idx}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 w-fit mb-4">
                {prop.icon}
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-2">
                {prop.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {prop.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 7. HOW IT WORKS TIMELINE                                                   */}
      {/* ========================================================================= */}
      <section className="py-16 bg-slate-100/70 dark:bg-slate-900/40 border-y border-slate-200/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto mb-12">
            <div className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1">
              Procurement Workflow
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              How ShopSense Works
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 relative">
              <span className="text-3xl font-extrabold font-mono text-indigo-200 dark:text-indigo-900">01</span>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-2 mb-1">
                Browse & Verify Technical Specs
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Search across {storefrontSummary ? storefrontSummary.published_products_count : 'verified'} commercial devices with real-time inventory counts, pricing, and verified supplier profiles.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 relative">
              <span className="text-3xl font-extrabold font-mono text-indigo-200 dark:text-indigo-900">02</span>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-2 mb-1">
                Multi-Vendor Procurement Cart
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Combine barcode scanners, ESL tags, and POS terminals from different vendors in a single unified order with row-level stock reservation.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 relative">
              <span className="text-3xl font-extrabold font-mono text-indigo-200 dark:text-indigo-900">03</span>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-2 mb-1">
                Automated Invoicing & Tracking
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Receive instant GST-compliant tax invoices, track order status transitions in real-time, and monitor replenishment alerts via the BI hub.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 8. FAQ ACCORDION                                                           */}
      {/* ========================================================================= */}
      <section className="py-16 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <div className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1">
            Questions & Answers
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={idx}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-2xs"
              >
                <button
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-6 py-4 flex items-center justify-between text-left text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform duration-200 shrink-0 ml-2 ${
                      isOpen ? 'rotate-180 text-indigo-600' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-4 pt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed border-t border-slate-100 dark:border-slate-800">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
