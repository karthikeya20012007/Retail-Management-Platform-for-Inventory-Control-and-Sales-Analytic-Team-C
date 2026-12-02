import React, { useState, useEffect } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';
import { apiClient } from '../api/client';
import type {
  RecommendationEvaluation,
  RecommendationShowcaseResponse,
  RecommendedProductItem,
  Product,
} from '../types';
import { Card, CardContent } from './ui/Card';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';
import { Modal } from './ui/Modal';
import { ProductImage } from './ProductImage';
import { getCategoryIcon } from '../utils/productImages';
import { formatINR } from '../utils/formatters';
import {
  transformRecommendationEvalChartData,
  transformRecommendationItemsScoreChart,
} from '../utils/chartTransformers';

export const RecommendationDiagnosticsView: React.FC = () => {
  // Scenario & Showcase states
  const [activeScenario, setActiveScenario] = useState<'PERSONALIZED' | 'SIMILAR' | 'POPULAR' | 'COLD_START'>('PERSONALIZED');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [categoryOptions, setCategoryOptions] = useState<string[]>([]);
  const [showcase, setShowcase] = useState<RecommendationShowcaseResponse | null>(null);
  const [showcaseLoading, setShowcaseLoading] = useState<boolean>(true);
  const [showcaseError, setShowcaseError] = useState<string | null>(null);
  const [productList, setProductList] = useState<Product[]>([]);

  // Detailed Modal Inspection
  const [inspectedProduct, setInspectedProduct] = useState<RecommendedProductItem | null>(null);

  // Evaluation states
  const [evaluation, setEvaluation] = useState<RecommendationEvaluation | null>(null);
  const [evalLoading, setEvalLoading] = useState<boolean>(true);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [kCutoff, setKCutoff] = useState<number>(5);
  const [trainRatio, setTrainRatio] = useState<number>(0.8);
  const [methodologyExpanded, setMethodologyExpanded] = useState<boolean>(false);

  // Fetch product list and categories independently on mount
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const catRes = await apiClient.get<string[]>('/products/categories');
        if (catRes.data && Array.isArray(catRes.data)) {
          setCategoryOptions(catRes.data);
        }
      } catch {
        // Fallback: keep empty category list
      }
    };

    const fetchProducts = async () => {
      try {
        const prodRes = await apiClient.get<{ items: Product[] }>('/products?page=1&page_size=100');
        const prods = prodRes.data.items || [];
        setProductList(prods);
        if (prods.length > 0 && !selectedProductId) {
          setSelectedProductId(prods[0].id);
        }
      } catch {
        // Fallback: keep empty product list
      }
    };

    fetchCategories();
    fetchProducts();
  }, []);

  // Fetch showcase recommendations based on active scenario and selection
  const loadShowcase = async () => {
    try {
      setShowcaseLoading(true);
      setShowcaseError(null);
      const params = new URLSearchParams();
      params.append('scenario', activeScenario);
      params.append('limit', '8');

      if (activeScenario === 'PERSONALIZED' && selectedCustomerId) {
        params.append('customer_id', selectedCustomerId);
      } else if (activeScenario === 'SIMILAR' && selectedProductId) {
        params.append('product_id', selectedProductId);
      } else if (activeScenario === 'POPULAR' && selectedCategory && selectedCategory !== 'ALL') {
        params.append('category', selectedCategory);
      }

      const res = await apiClient.get<RecommendationShowcaseResponse>(
        `/recommendations/preview?${params.toString()}`
      );
      setShowcase(res.data);

      // Auto-set selected customer ID if none chosen yet
      if (activeScenario === 'PERSONALIZED' && !selectedCustomerId && res.data.active_customer) {
        setSelectedCustomerId(res.data.active_customer.customer_id);
      }
    } catch (err: any) {
      setShowcase(null);
      setShowcaseError(err.response?.data?.detail || 'Failed to load live recommendations.');
    } finally {
      setShowcaseLoading(false);
    }
  };

  useEffect(() => {
    loadShowcase();
  }, [activeScenario, selectedCustomerId, selectedProductId, selectedCategory]);

  // Fetch offline holdout evaluation
  const loadEvaluation = async () => {
    try {
      setEvalLoading(true);
      setEvalError(null);
      const res = await apiClient.get<RecommendationEvaluation>(
        `/recommendations/evaluation?k=${kCutoff}&train_ratio=${trainRatio}`
      );
      setEvaluation(res.data);
    } catch (err: any) {
      setEvaluation(null);
      setEvalError(err.response?.data?.detail || 'Failed to execute recommendation offline evaluation.');
    } finally {
      setEvalLoading(false);
    }
  };

  useEffect(() => {
    loadEvaluation();
  }, [kCutoff, trainRatio]);

  const recommendedItems = showcase?.recommendations.items || [];
  const isSimilarScenario = activeScenario === 'SIMILAR';
  const resolvedScenario =
    showcase?.recommendations?.scenario ||
    (activeScenario === 'SIMILAR'
      ? 'SIMILAR_PRODUCTS'
      : activeScenario === 'POPULAR'
      ? 'POPULAR_BESTSELLERS'
      : activeScenario === 'COLD_START'
      ? 'COLD_START_FALLBACK'
      : 'PERSONALIZED');

  const recScoreChartData = transformRecommendationItemsScoreChart(recommendedItems);
  const evalChartData = transformRecommendationEvalChartData(evaluation);

  const handleResetFilters = () => {
    setActiveScenario('PERSONALIZED');
    setSelectedCategory('ALL');
    if (showcase?.sample_customers && showcase.sample_customers.length > 0) {
      setSelectedCustomerId(showcase.sample_customers[0].customer_id);
    }
    if (productList.length > 0) {
      setSelectedProductId(productList[0].id);
    }
  };

  return (
    <div className="space-y-10">
      {/* =========================================================================
          SECTION 1: RECOMMENDATION OVERVIEW
          ========================================================================= */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-pulse" />
              <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
                Recommendation Strategy &amp; Pipeline Status
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Production recommendation architecture combining collaborative purchase signals, category matching, and popularity
            </p>
          </div>
          <Badge variant="success" size="md">
            Engine State: Active &amp; Serving
          </Badge>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
          <Card className="border-slate-200/80 shadow-xs bg-slate-50/50">
            <CardContent className="p-4">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Recommendation Strategy
              </span>
              <div className="text-lg font-black text-slate-900">Hybrid</div>
              <span className="text-[11px] text-blue-600 font-semibold mt-0.5 block">
                Blended Multi-Signal
              </span>
            </CardContent>
          </Card>

          <Card className="border-slate-200/80 shadow-xs bg-slate-50/50">
            <CardContent className="p-4">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Collaborative Filtering
              </span>
              <div className="text-lg font-black text-emerald-600">
                {isSimilarScenario ? 'Enabled (60%)' : 'Enabled (50%)'}
              </div>
              <span className="text-[11px] text-slate-500 font-medium mt-0.5 block">
                {isSimilarScenario ? 'Item-Item Co-purchase' : 'Co-purchase Signal (50% Personal / 60% Similar)'}
              </span>
            </CardContent>
          </Card>

          <Card className="border-slate-200/80 shadow-xs bg-slate-50/50">
            <CardContent className="p-4">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Category Similarity
              </span>
              <div className="text-lg font-black text-indigo-600">
                {isSimilarScenario ? 'Enabled (25%)' : 'Enabled (30%)'}
              </div>
              <span className="text-[11px] text-slate-500 font-medium mt-0.5 block">
                {isSimilarScenario ? 'Content Taxonomy Match' : 'Affinity Match (30% Personal / 25% Similar)'}
              </span>
            </CardContent>
          </Card>

          <Card className="border-slate-200/80 shadow-xs bg-slate-50/50">
            <CardContent className="p-4">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Popularity Signal
              </span>
              <div className="text-lg font-black text-amber-600">
                {isSimilarScenario ? 'Enabled (15%)' : 'Enabled (20%)'}
              </div>
              <span className="text-[11px] text-slate-500 font-medium mt-0.5 block">
                {isSimilarScenario ? 'Sales Volume Damping' : 'Sales Volume (20% Personal / 15% Similar)'}
              </span>
            </CardContent>
          </Card>

          <Card className="border-slate-200/80 shadow-xs bg-slate-50/50">
            <CardContent className="p-4">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Cold-Start Fallback
              </span>
              <div className="text-lg font-black text-teal-600">Enabled</div>
              <span className="text-[11px] text-slate-500 font-medium mt-0.5 block">
                {isSimilarScenario ? '70% Cat / 30% Pop Fallback' : 'Zero-History Bestsellers'}
              </span>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* =========================================================================
          SECTION 2 & 3: RECOMMENDATION TYPE TABS & ACTUAL RECOMMENDATIONS
          ========================================================================= */}
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl">🎯</span>
              <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
                Live Product Recommendations
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Explore recommendations dynamically computed by the recommender pipeline across four distinct scenarios
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="xs" onClick={loadShowcase} disabled={showcaseLoading} className="font-semibold">
              {showcaseLoading ? 'Loading...' : '🔄 Refresh Recommendations'}
            </Button>
            <Button variant="outline" size="xs" onClick={handleResetFilters} className="font-semibold text-slate-600">
              Reset Filters
            </Button>
          </div>
        </div>

        {/* SECTION 3: Intuitive Recommendation Type Tabs */}
        <div className="flex flex-wrap gap-2 bg-slate-100 p-1.5 rounded-xl border border-slate-200 text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveScenario('PERSONALIZED')}
            className={`px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${
              activeScenario === 'PERSONALIZED'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <span>👤</span>
            <span>Personalized</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveScenario('SIMILAR')}
            className={`px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${
              activeScenario === 'SIMILAR'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <span>⚡</span>
            <span>Similar Products</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveScenario('POPULAR')}
            className={`px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${
              activeScenario === 'POPULAR'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <span>🔥</span>
            <span>Popular Bestsellers</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveScenario('COLD_START')}
            className={`px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${
              activeScenario === 'COLD_START'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <span>❄️</span>
            <span>Cold Start</span>
          </button>
        </div>

        {/* Interactive Scenario Controls & Active Context Banner */}
        <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-xl space-y-3 text-xs">
          {activeScenario === 'PERSONALIZED' && (
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider block">
                  Customer Context &bull; Hybrid Personalized Model
                </span>
                <p className="text-slate-600">
                  Recommendations generated from user order history, category affinity, and co-purchase collaborative filtering.
                </p>
                {showcase?.active_customer && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <span className="font-bold text-slate-800">
                      Buyer: {showcase.active_customer.user_name || 'Active Buyer'}
                    </span>
                    <span className="text-slate-400">&bull;</span>
                    <span className="text-slate-600">
                      {showcase.active_customer.orders_count} past orders
                    </span>
                    <span className="text-slate-400">&bull;</span>
                    <span className="text-slate-600">
                      Top interest: <strong>{showcase.active_customer.top_category || 'Hardware'}</strong>
                    </span>
                    {resolvedScenario === 'COLD_START_FALLBACK' && (
                      <Badge variant="success" size="sm">
                        Cold-Start Fallback Active
                      </Badge>
                    )}
                  </div>
                )}
              </div>

              {/* Sample Customer Picker */}
              {showcase?.sample_customers && showcase.sample_customers.length > 0 && (
                <div className="flex items-center gap-2 shrink-0">
                  <label className="font-semibold text-slate-700">Select Customer:</label>
                  <select
                    value={selectedCustomerId}
                    onChange={(e) => setSelectedCustomerId(e.target.value)}
                    className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-medium max-w-xs focus:outline-none focus:border-blue-600"
                  >
                    {showcase.sample_customers.map((c) => (
                      <option key={c.customer_id} value={c.customer_id}>
                        {c.user_name || 'Customer'} ({c.orders_count} orders - {c.top_category || 'Active'})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {activeScenario === 'SIMILAR' && (
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-purple-600 uppercase tracking-wider block">
                  Item-Item Similarity &bull; Seed Product Context
                </span>
                <p className="text-slate-600">
                  Recommends items co-purchased with the seed product, aligned with category and popularity signals.
                </p>
                {showcase?.reference_product && (
                  <div className="flex items-center gap-2 pt-0.5">
                    <span className="font-bold text-slate-800 truncate max-w-md">
                      Seed: {showcase.reference_product.title}
                    </span>
                    <Badge variant="default" size="sm">
                      {showcase.reference_product.category}
                    </Badge>
                  </div>
                )}
              </div>

              {/* Seed Product Picker */}
              <div className="flex items-center gap-2 shrink-0">
                <label className="font-semibold text-slate-700">Seed Product:</label>
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-medium max-w-xs truncate focus:outline-none focus:border-blue-600"
                >
                  {productList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {activeScenario === 'POPULAR' && (
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider block">
                  Marketplace Bestsellers &bull; Global Popularity Signal
                </span>
                <p className="text-slate-600">
                  Products ranked by verified sales volume across completed commercial transactions in the catalog.
                </p>
              </div>

              {/* Optional Category Filter for Popularity */}
              <div className="flex items-center gap-2 shrink-0">
                <label className="font-semibold text-slate-700">Filter Category:</label>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-medium max-w-xs focus:outline-none focus:border-blue-600"
                >
                  <option value="ALL">All Categories</option>
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {activeScenario === 'COLD_START' && (
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-teal-600 uppercase tracking-wider block">
                Cold-Start Fallback &bull; Zero Purchase History
              </span>
              <p className="text-slate-600">
                Demonstrates fallback behavior when a new customer arrives without prior interaction data. The system safely returns top-converting catalog bestsellers to avoid blank screens.
              </p>
            </div>
          )}
        </div>

        {/* SECTION 2 & 4: ACTUAL RECOMMENDATIONS (Cards Grid) */}
        {showcaseLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4 animate-pulse">
                <div className="h-44 bg-slate-200 rounded-xl" />
                <div className="h-4 bg-slate-200 rounded w-3/4" />
                <div className="h-3 bg-slate-200 rounded w-1/2" />
                <div className="h-8 bg-slate-100 rounded-lg" />
              </div>
            ))}
          </div>
        ) : showcaseError ? (
          <Card className="border-rose-200 bg-rose-50/60 p-6 text-center">
            <CardContent className="space-y-2 text-xs text-rose-800">
              <p className="font-bold">Failed to Load Recommendations</p>
              <p>{showcaseError}</p>
              <Button variant="outline" size="xs" onClick={loadShowcase}>
                Retry Recommendations
              </Button>
            </CardContent>
          </Card>
        ) : recommendedItems.length === 0 ? (
          <div className="p-12 text-center text-xs space-y-3 border border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
            <span className="text-3xl block mb-1">📦</span>
            <p className="font-bold text-slate-800 text-sm">
              No personalized recommendations are available for this customer yet.
            </p>
            <p className="text-slate-500 max-w-md mx-auto">
              This buyer has not accumulated enough interaction history. Try Popular Bestsellers or Similar Products.
            </p>
            <div className="pt-2 flex justify-center gap-2">
              <Button variant="secondary" size="xs" onClick={() => setActiveScenario('POPULAR')} className="font-bold">
                View Popular Bestsellers
              </Button>
              <Button variant="outline" size="xs" onClick={() => setActiveScenario('SIMILAR')} className="font-bold">
                Explore Similar Products
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {recScoreChartData.length > 0 && (
              <Card className="border-slate-200/80 shadow-xs">
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800">
                      Recommended Product Ranking Scores ({resolvedScenario.replace(/_/g, ' ')})
                    </span>
                    <span className="text-slate-500">Live backend affinity score per returned SKU</span>
                  </div>
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={recScoreChartData} margin={{ top: 8, right: 16, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="shortTitle" stroke="#64748b" fontSize={10} />
                        <YAxis stroke="#64748b" fontSize={11} />
                        <Tooltip
                          formatter={(val: any) => [Number(val).toFixed(4), 'Model Score']}
                          labelFormatter={(lbl, payload) => payload?.[0]?.payload?.title || lbl}
                        />
                        <Bar dataKey="score" name="Affinity Score" fill="#2563eb" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {recommendedItems.map((item) => {
              const categoryIcon = getCategoryIcon(item.category);

              return (
                <div
                  key={item.product_id}
                  onClick={() => setInspectedProduct(item)}
                  className="group bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-md hover:border-blue-400 transition-all duration-200 flex flex-col justify-between overflow-hidden cursor-pointer"
                >
                  {/* Top Image Section */}
                  <div className="relative bg-slate-50 border-b border-slate-100 overflow-hidden">
                    <ProductImage
                      product={{
                        id: item.product_id,
                        title: item.title,
                        category: item.category,
                        sku: item.sku,
                      }}
                      aspectRatio="4/3"
                      fit="contain"
                      containerClassName="p-3"
                      zoomOnHover={true}
                    />

                    {/* Category Pill */}
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md text-[10px] font-bold bg-white/95 text-slate-700 shadow-2xs border border-slate-200 flex items-center gap-1">
                      <span>{categoryIcon}</span>
                      <span className="truncate max-w-[110px]">{item.category}</span>
                    </span>

                    {/* Score Pill */}
                    {item.score !== undefined && item.score !== null && (
                      <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md text-[10px] font-black bg-blue-600 text-white shadow-2xs">
                        Score: {item.score.toFixed(2)}
                      </span>
                    )}
                  </div>

                  {/* Body Content */}
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div className="space-y-1">
                      <div className="text-[11px] font-mono text-slate-400">
                        SKU: {item.sku || 'N/A'}
                      </div>
                      <h3
                        className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors line-clamp-2"
                        title={item.title}
                      >
                        {item.title}
                      </h3>
                      <div className="text-base font-extrabold text-slate-900 pt-1">
                        {formatINR(item.price)}
                      </div>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
                      {/* Recommendation Type Badge */}
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-400 uppercase">Type:</span>
                        <Badge
                          variant={
                            resolvedScenario === 'PERSONALIZED'
                              ? 'info'
                              : resolvedScenario === 'SIMILAR_PRODUCTS'
                              ? 'default'
                              : resolvedScenario === 'POPULAR_BESTSELLERS'
                              ? 'warning'
                              : 'success'
                          }
                          size="sm"
                        >
                          {resolvedScenario === 'PERSONALIZED'
                            ? 'Personalized'
                            : resolvedScenario === 'SIMILAR_PRODUCTS'
                            ? 'Similar Product'
                            : resolvedScenario === 'POPULAR_BESTSELLERS'
                            ? 'Bestseller'
                            : 'Cold-Start Fallback'}
                        </Badge>
                      </div>

                      {/* SECTION 4: Recommendation Reason */}
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-[11px] text-slate-600 space-y-1">
                        <span className="font-bold text-slate-800 block text-[10px] uppercase tracking-wide">
                          Why Recommended?
                        </span>
                        <p className="line-clamp-2 leading-relaxed" title={item.recommendation_reason}>
                          {item.recommendation_reason}
                        </p>
                      </div>

                      {/* Compact Hybrid Weight Explanation */}
                      {resolvedScenario === 'PERSONALIZED' && (
                        <div className="text-[10px] text-slate-400 font-medium flex items-center justify-between pt-0.5">
                          <span>Hybrid Personalized</span>
                          <span>50% CF &bull; 30% Cat &bull; 20% Pop</span>
                        </div>
                      )}
                      {resolvedScenario === 'SIMILAR_PRODUCTS' && (
                        <div className="text-[10px] text-slate-400 font-medium flex items-center justify-between pt-0.5">
                          <span>Hybrid Similarity</span>
                          <span>60% CF &bull; 25% Cat &bull; 15% Pop</span>
                        </div>
                      )}
                      {resolvedScenario === 'COLD_START_FALLBACK' && (
                        <div className="text-[10px] text-teal-600 font-medium flex items-center justify-between pt-0.5">
                          <span>Cold-Start Defense</span>
                          <span>Zero-History Bestsellers</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            </div>
          </div>
        )}
      </div>

      {/* =========================================================================
          SECTION 6: MODEL EVALUATION (OFFLINE EVALUATION)
          ========================================================================= */}
      <div className="space-y-4 pt-4 border-t border-slate-200">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg">📊</span>
              <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
                Model Evaluation
              </h2>
              <Badge variant="warning" size="sm">
                Offline Evaluation
              </Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Rigorous chronologically partitioned holdout benchmark comparing Hybrid recommendation quality against popularity baseline
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <div className="flex items-center gap-1.5">
              <label className="font-semibold text-slate-600">Cutoff K:</label>
              <select
                value={kCutoff}
                onChange={(e) => setKCutoff(Number(e.target.value))}
                className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg bg-white font-medium"
              >
                <option value={5}>Top-5 (K=5)</option>
                <option value={10}>Top-10 (K=10)</option>
                <option value={15}>Top-15 (K=15)</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <label className="font-semibold text-slate-600">Train Split:</label>
              <select
                value={trainRatio}
                onChange={(e) => setTrainRatio(Number(e.target.value))}
                className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg bg-white font-medium"
              >
                <option value={0.8}>80% Train / 20% Test</option>
                <option value={0.85}>85% Train / 15% Test</option>
              </select>
            </div>
          </div>
        </div>

        {evalLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 rounded-2xl bg-slate-200 animate-pulse" />
            ))}
          </div>
        ) : evalError ? (
          <Card className="border-rose-200 bg-rose-50/60 p-4">
            <CardContent className="text-xs text-rose-800 font-medium">{evalError}</CardContent>
          </Card>
        ) : evaluation ? (
          <div className="space-y-4">
            {/* Primary Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {/* Hit Rate @ K */}
              <Card className="border-slate-200/80 shadow-xs">
                <CardContent className="p-4">
                  <div className="flex justify-between items-start mb-1">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      Hit Rate @ {evaluation.k}
                    </span>
                    <span className="text-slate-400 cursor-help" title="Percentage of held-out test customers whose exact purchased product was retrieved in Top-K recommendations.">
                      ℹ️
                    </span>
                  </div>
                  <div className="text-2xl font-black text-blue-600">
                    {evaluation.hybrid_exact_hit_rate.toFixed(2)}%
                  </div>
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    Exact SKU retrieval
                  </span>
                </CardContent>
              </Card>

              {/* Precision @ K */}
              <Card className="border-slate-200/80 shadow-xs">
                <CardContent className="p-4">
                  <div className="flex justify-between items-start mb-1">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      Precision @ {evaluation.k}
                    </span>
                    <span className="text-slate-400 cursor-help" title="Proportion of recommended items in Top-K that were confirmed purchases in the held-out test set.">
                      ℹ️
                    </span>
                  </div>
                  <div className="text-2xl font-black text-indigo-600">
                    {evaluation.hybrid_exact_precision.toFixed(2)}%
                  </div>
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    Average Precision in Top-{evaluation.k}
                  </span>
                </CardContent>
              </Card>

              {/* Category-Aligned Relevance */}
              <Card className="border-slate-200/80 shadow-xs">
                <CardContent className="p-4">
                  <div className="flex justify-between items-start mb-1">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      Category Hit Rate
                    </span>
                    <span className="text-slate-400 cursor-help" title="Proportion of test buyers whose Top-K recommendations aligned with their preferred category.">
                      ℹ️
                    </span>
                  </div>
                  <div className="text-2xl font-black text-emerald-600">
                    {evaluation.hybrid_category_hit_rate.toFixed(1)}%
                  </div>
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    Category taxonomy alignment
                  </span>
                </CardContent>
              </Card>

              {/* Algorithmic Lift over Popularity */}
              <Card className="border-slate-200/80 shadow-xs">
                <CardContent className="p-4">
                  <div className="flex justify-between items-start mb-1">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      Algorithmic Lift
                    </span>
                    <span className="text-slate-400 cursor-help" title="Relative percentage improvement of Hybrid Recommender Hit Rate over non-personalized popularity baseline.">
                      ℹ️
                    </span>
                  </div>
                  <div className="text-2xl font-black text-emerald-700">
                    {evaluation.lift_over_popularity >= 0 ? '+' : ''}
                    {evaluation.lift_over_popularity.toFixed(1)}%
                  </div>
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    Over Popularity ({evaluation.popularity_exact_hit_rate.toFixed(1)}%)
                  </span>
                </CardContent>
              </Card>
            </div>

            {/* Offline Evaluation Comparison Chart: Hybrid vs Popularity Baseline */}
            {evalChartData.length > 0 && (
              <Card className="border-slate-200/80 shadow-xs">
                <CardContent className="p-5 space-y-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Offline Holdout Comparison: Hybrid Engine vs Popularity Baseline (@ Top-{evaluation.k})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Exact SKU and Category Hit Rate percentages returned by the chronological holdout evaluator
                    </p>
                  </div>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={evalChartData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="metric" stroke="#64748b" fontSize={11} />
                        <YAxis stroke="#64748b" fontSize={11} tickFormatter={(v) => `${v}%`} />
                        <Tooltip formatter={(val: any, name: any) => [`${Number(val).toFixed(2)}%`, name]} />
                        <Legend />
                        <Bar dataKey="hybrid" name="Hybrid Recommender" fill="#2563eb" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="popularity" name="Popularity Baseline" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Benchmark Cohort Footprint */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-800">Holdout Partition Footprint:</span>
                <span>{evaluation.train_orders_count.toLocaleString()} Train Orders &bull; {evaluation.test_orders_count.toLocaleString()} Test Orders</span>
              </div>
              <div>
                <span>Evaluated Repeat Buyers: <strong>{evaluation.evaluated_customers_count} customers</strong></span>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* =========================================================================
          SECTION 7: EVALUATION METHODOLOGY (Collapsible)
          ========================================================================= */}
      <Card className="border-slate-200/80 shadow-xs">
        <CardContent className="p-5 space-y-3">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900 text-sm">Evaluation Methodology</span>
                <span className="text-[11px] text-slate-500">
                  Protocol: Chronological Holdout &bull; Train/Test: {(trainRatio * 100).toFixed(0)}% / {((1 - trainRatio) * 100).toFixed(0)}% &bull; K: {kCutoff}
                </span>
              </div>
            </div>

            <Button
              variant="outline"
              size="xs"
              onClick={() => setMethodologyExpanded(!methodologyExpanded)}
              className="text-blue-600 font-bold border-blue-200 hover:bg-blue-50"
            >
              {methodologyExpanded ? '▲ Hide Methodology' : '▼ View Methodology'}
            </Button>
          </div>

          {methodologyExpanded && (
            <div className="pt-3 border-t border-slate-100 text-xs text-slate-600 space-y-3 leading-relaxed">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-3 bg-slate-50 rounded-xl">
                <div>
                  <span className="font-bold text-slate-800 block mb-0.5">1. Chronological Holdout</span>
                  <p className="text-[11px] text-slate-500">
                    Orders are strictly partitioned by timestamp. The first {Math.round(trainRatio * 100)}% form the training matrix, while the latest {Math.round((1 - trainRatio) * 100)}% form the test evaluation set. Zero future data is leaked to training.
                  </p>
                </div>
                <div>
                  <span className="font-bold text-slate-800 block mb-0.5">2. Exact SKU vs Category Match</span>
                  <p className="text-[11px] text-slate-500">
                    Exact Hit Rate requires retrieving the precise product UUID ({evaluation?.hybrid_exact_hit_rate.toFixed(1)}%). Category Hit Rate ({evaluation?.hybrid_category_hit_rate.toFixed(1)}%) evaluates topical hardware relevance.
                  </p>
                </div>
                <div>
                  <span className="font-bold text-slate-800 block mb-0.5">3. Cold-Start Defense</span>
                  <p className="text-[11px] text-slate-500">
                    Buyers without previous transaction history automatically fall back to trending sales bestsellers, ensuring 100% catalog coverage and zero empty recommendation screens.
                  </p>
                </div>
              </div>

              {evaluation?.target_relevance_analysis && (
                <p className="text-[11px] text-slate-500 italic bg-white p-3 rounded-lg border border-slate-200">
                  {evaluation.target_relevance_analysis}
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recommendation Product Detail Modal */}
      {inspectedProduct && (
        <Modal
          isOpen={!!inspectedProduct}
          onClose={() => setInspectedProduct(null)}
          title="Recommendation Inspector"
        >
          <div className="space-y-4 text-xs">
            <div className="flex gap-4">
              <div className="w-28 h-28 rounded-xl border border-slate-200 overflow-hidden bg-slate-50 shrink-0">
                <ProductImage
                  product={{
                    id: inspectedProduct.product_id,
                    title: inspectedProduct.title,
                    category: inspectedProduct.category,
                    sku: inspectedProduct.sku,
                  }}
                  aspectRatio="square"
                  fit="contain"
                />
              </div>
              <div className="space-y-1">
                <h4 className="font-bold text-slate-900 text-sm">{inspectedProduct.title}</h4>
                <div className="font-mono text-slate-500">SKU: {inspectedProduct.sku}</div>
                <div className="text-slate-600">Category: <strong>{inspectedProduct.category}</strong></div>
                <div className="text-base font-extrabold text-slate-900 pt-1">
                  {formatINR(inspectedProduct.price)}
                </div>
              </div>
            </div>

            <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl space-y-1 text-blue-900">
              <span className="font-bold text-[11px] uppercase tracking-wide block">
                Recommendation Reason
              </span>
              <p>{inspectedProduct.recommendation_reason}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200 text-slate-700">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Algorithmic Score</span>
                <span className="text-sm font-black text-blue-600">
                  {inspectedProduct.score !== undefined ? inspectedProduct.score.toFixed(4) : 'N/A'}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Stock Units Available</span>
                <span className="text-sm font-black text-slate-900">
                  {inspectedProduct.stock_quantity} units
                </span>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <Button variant="secondary" size="xs" onClick={() => setInspectedProduct(null)}>
                Close Inspector
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
