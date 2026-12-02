import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  X,
  SlidersHorizontal,
  LayoutGrid,
  List,
  Plus,
  Check,
  Trash2,
  Edit2,
  TableProperties,
} from 'lucide-react';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { Product, ProductListResponse } from '../types';
import { ProductCard } from '../components/ProductCard';
import { ProductImage } from '../components/ProductImage';
import { CardSkeleton } from '../components/ui/Skeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Modal } from '../components/ui/Modal';
import { Pagination } from '../components/ui/Pagination';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { StatusBadge } from '../components/StatusBadge';
import { formatINR } from '../utils/formatters';
import { useToast } from '../components/ui/Toast';

export const ProductsPage: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const isAdmin = user?.role === 'ADMIN';
  const isVendor = user?.role === 'VENDOR' && user?.vendor_profile?.status === 'APPROVED';
  const isStaff = isAdmin || isVendor;

  // View Layout
  const [layoutMode, setLayoutMode] = useState<'grid' | 'list'>('grid');
  const [viewMode, setViewMode] = useState<'catalog' | 'table'>('catalog');

  // Products Data
  const [products, setProducts] = useState<Product[]>([]);
  const [categoryOptions, setCategoryOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [, setError] = useState<string | null>(null);

  // Filters state from URL or defaults
  const initialCategory = searchParams.get('category') || '';
  const initialSearch = searchParams.get('search') || '';

  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [stockFilter, setStockFilter] = useState<'ALL' | 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK'>('ALL');
  const [selectedVendor, setSelectedVendor] = useState('ALL');
  const [minPrice, setMinPrice] = useState<number>(0);
  const [maxPrice, setMaxPrice] = useState<number>(200000);
  const [ratingFilter, setRatingFilter] = useState<number>(0);
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'rating' | 'name'>('featured');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(12);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);

  // Vendor Add/Edit Modal
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    price: '',
    category: 'Barcode & QR Scanners',
    sku: '',
    stock_quantity: 15,
    is_published: true,
  });

  // Sync with URL query params
  useEffect(() => {
    const cat = searchParams.get('category') || '';
    const q = searchParams.get('search') || '';
    if (cat !== selectedCategory) setSelectedCategory(cat);
    if (q !== searchQuery) setSearchQuery(q);
  }, [searchParams]);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      if (searchQuery.trim()) params.append('query', searchQuery.trim());
      if (selectedCategory && selectedCategory !== 'ALL') params.append('category', selectedCategory);
      if (stockFilter !== 'ALL') params.append('stock_status', stockFilter);
      params.append('page', page.toString());
      params.append('page_size', pageSize.toString());

      const res = await apiClient.get<ProductListResponse>(`/products?${params.toString()}`);
      setProducts(res.data.items || []);
      setTotalPages(res.data.total_pages || 1);
      setTotalCount(res.data.total || 0);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load product catalog.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await apiClient.get<string[]>('/products/categories');
        if (Array.isArray(res.data)) {
          setCategoryOptions(res.data);
        }
      } catch {
        setCategoryOptions([]);
      }
    };
    fetchCategories();
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [selectedCategory, stockFilter, page, pageSize, searchQuery]);

  // Derive vendor options from loaded products
  const vendorList = useMemo(() => {
    const names = new Set<string>();
    products.forEach((p) => {
      if (p.store_name) names.add(p.store_name);
    });
    return Array.from(names);
  }, [products]);

  // Client-side filtering & sorting for price slider, vendor, rating
  const processedProducts = useMemo(() => {
    let list = [...products];

    // Price range
    list = list.filter((p) => {
      const price = typeof p.price === 'number' ? p.price : parseFloat(p.price) || 0;
      return price >= minPrice && price <= maxPrice;
    });

    // Vendor filter
    if (selectedVendor !== 'ALL') {
      list = list.filter((p) => p.store_name === selectedVendor);
    }

    // Sort
    if (sortBy === 'price-asc') {
      list.sort((a, b) => Number(a.price) - Number(b.price));
    } else if (sortBy === 'price-desc') {
      list.sort((a, b) => Number(b.price) - Number(a.price));
    } else if (sortBy === 'name') {
      list.sort((a, b) => a.title.localeCompare(b.title));
    }

    return list;
  }, [products, minPrice, maxPrice, selectedVendor, sortBy]);

  const handleClearAllFilters = () => {
    setSelectedCategory('');
    setSearchQuery('');
    setStockFilter('ALL');
    setSelectedVendor('ALL');
    setMinPrice(0);
    setMaxPrice(200000);
    setRatingFilter(0);
    setSortBy('featured');
    setSearchParams({});
    setPage(1);
  };

  const activeFiltersCount = [
    selectedCategory && selectedCategory !== 'ALL',
    searchQuery.trim() !== '',
    stockFilter !== 'ALL',
    selectedVendor !== 'ALL',
    minPrice > 0 || maxPrice < 200000,
    ratingFilter > 0,
  ].filter(Boolean).length;

  const handleOpenAddModal = () => {
    setEditingProduct(null);
    setFormData({
      title: '',
      description: '',
      price: '',
      category: 'Barcode & QR Scanners',
      sku: '',
      stock_quantity: 15,
      is_published: true,
    });
    setShowModal(true);
  };

  const handleOpenEditModal = (p: Product) => {
    setEditingProduct(p);
    setFormData({
      title: p.title,
      description: p.description || '',
      price: String(p.price),
      category: p.category,
      sku: p.sku || '',
      stock_quantity: p.stock_quantity,
      is_published: p.is_published,
    });
    setShowModal(true);
  };

  const handleSubmitProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setFormLoading(true);
      const payload = {
        title: formData.title,
        description: formData.description,
        price: parseFloat(formData.price),
        category: formData.category,
        sku: formData.sku || undefined,
        stock_quantity: Number(formData.stock_quantity),
        is_published: formData.is_published,
      };

      if (editingProduct) {
        await apiClient.put(`/vendors/me/products/${editingProduct.id}`, payload);
        toast.success(`Updated ${formData.title}`);
      } else {
        await apiClient.post('/vendors/me/products', payload);
        toast.success(`Published ${formData.title}`);
      }

      setShowModal(false);
      fetchProducts();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to save product listing.');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!window.confirm('Are you sure you want to delete this commercial product?')) return;
    try {
      await apiClient.delete(`/vendors/me/products/${productId}`);
      toast.success('Product deleted.');
      fetchProducts();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to delete product.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header & Breadcrumbs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-slate-800">
        <div>
          <Breadcrumbs items={[{ label: 'Catalog' }, { label: selectedCategory || 'All Commercial Products' }]} />
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-1">
            Commercial Hardware Catalog
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Verified B2B direct OEM procurement for barcode scanners, RFID, POS terminals, and retail telemetry.
          </p>
        </div>

        {/* View mode actions */}
        <div className="flex items-center gap-2">
          {isStaff && (
            <Button
              variant={viewMode === 'table' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setViewMode(viewMode === 'table' ? 'catalog' : 'table')}
              leftIcon={<TableProperties className="w-4 h-4" />}
            >
              {viewMode === 'table' ? 'Show Visual Catalog' : 'Admin Table View'}
            </Button>
          )}

          {isVendor && (
            <Button variant="primary" size="sm" onClick={handleOpenAddModal} leftIcon={<Plus className="w-4 h-4" />}>
              Add Product
            </Button>
          )}

          {/* Grid vs List toggle */}
          <div className="hidden sm:flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            <button
              onClick={() => setLayoutMode('grid')}
              className={`p-1.5 rounded-lg text-slate-600 dark:text-slate-400 transition-colors ${
                layoutMode === 'grid'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                  : 'hover:text-slate-900 dark:hover:text-white'
              }`}
              aria-label="Grid view"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setLayoutMode('list')}
              className={`p-1.5 rounded-lg text-slate-600 dark:text-slate-400 transition-colors ${
                layoutMode === 'list'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                  : 'hover:text-slate-900 dark:hover:text-white'
              }`}
              aria-label="List view"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid: Filter Sidebar + Products Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 items-start">
        {/* ======================================================================= */}
        {/* LEFT FILTER SIDEBAR                                                     */}
        {/* ======================================================================= */}
        <aside className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm space-y-6 sticky top-20">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Filter Hardware</h2>
            </div>
            {activeFiltersCount > 0 && (
              <button
                onClick={handleClearAllFilters}
                className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-semibold"
              >
                Clear all ({activeFiltersCount})
              </button>
            )}
          </div>

          {/* Search within catalog */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Keywords or Model
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Filter by title, SKU..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-8 pr-3 py-2 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Equipment Category Selection */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Category
            </label>
            <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
              <button
                onClick={() => {
                  setSelectedCategory('');
                  setSearchParams({});
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center justify-between ${
                  !selectedCategory || selectedCategory === 'ALL'
                    ? 'bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span>All Categories</span>
                <span className="text-[10px] font-mono text-slate-400">{totalCount}</span>
              </button>
              {categoryOptions.map((cat) => (
                <button
                  key={cat}
                  onClick={() => {
                    setSelectedCategory(cat);
                    setSearchParams({ category: cat });
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center justify-between ${
                    selectedCategory === cat
                      ? 'bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="truncate mr-2">{cat}</span>
                  {selectedCategory === cat && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              ))}
            </div>
          </div>

          {/* Stock Availability Toggle */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Inventory Status
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'IN_STOCK', label: 'In Stock' },
                  { id: 'LOW_STOCK', label: 'Low Stock' },
                  { id: 'OUT_OF_STOCK', label: 'Out of Stock' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setStockFilter(s.id);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium text-center transition-colors ${
                    stockFilter === s.id
                      ? 'bg-indigo-600 text-white font-semibold shadow-2xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Price Range Slider */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex justify-between items-center">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Price (INR)
              </label>
              <span className="text-[11px] font-mono text-slate-500">
                {formatINR(minPrice, { hideDecimals: true })} - {formatINR(maxPrice, { hideDecimals: true })}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={200000}
              step={5000}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-indigo-600 cursor-pointer"
            />
          </div>

          {/* Vendor Filter */}
          {vendorList.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Verified Vendor
              </label>
              <select
                value={selectedVendor}
                onChange={(e) => setSelectedVendor(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="ALL">All Vendors</option>
                {vendorList.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          )}
        </aside>

        {/* ======================================================================= */}
        {/* RIGHT PRODUCTS STREAM                                                   */}
        {/* ======================================================================= */}
        <div className="lg:col-span-3 space-y-6">
          {/* Top Bar: Active Chips & Sorters */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {processedProducts.length}
              </span>
              <span>hardware models listed</span>
              {selectedCategory && (
                <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-semibold text-[11px] flex items-center gap-1">
                  <span>{selectedCategory}</span>
                  <X
                    className="w-3 h-3 cursor-pointer"
                    onClick={() => {
                      setSelectedCategory('');
                      setSearchParams({});
                    }}
                  />
                </span>
              )}
            </div>

            {/* Sort selection */}
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <span className="text-xs text-slate-500 whitespace-nowrap">Sort by:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="featured">Featured First</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="name">Product Name (A-Z)</option>
              </select>
            </div>
          </div>

          {/* Catalog Products Display */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <CardSkeleton key={i} />
              ))}
            </div>
          ) : processedProducts.length === 0 ? (
            <EmptyState
              title="No commercial products matched"
              description="Try adjusting your filter criteria, price slider, or inventory availability toggle."
              actionLabel="Clear All Filters"
              onAction={handleClearAllFilters}
            />
          ) : viewMode === 'table' ? (
            /* Staff Admin Table View */
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 font-semibold border-b border-slate-200/80 dark:border-slate-800">
                    <tr>
                      <th className="py-3 px-4">Product</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">SKU</th>
                      <th className="py-3 px-4 text-right">Price (INR)</th>
                      <th className="py-3 px-4 text-center">Stock Units</th>
                      <th className="py-3 px-4">Vendor</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {processedProducts.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100 max-w-[200px] truncate">
                          {p.title}
                        </td>
                        <td className="py-3 px-4 text-slate-500">{p.category}</td>
                        <td className="py-3 px-4 font-mono text-indigo-600 dark:text-indigo-400">{p.sku || '—'}</td>
                        <td className="py-3 px-4 text-right font-mono font-semibold">{formatINR(p.price)}</td>
                        <td className="py-3 px-4 text-center">
                          <StatusBadge
                            status={p.stock_quantity <= 0 ? 'OUT_OF_STOCK' : p.stock_quantity <= (p.reorder_level ?? 15) ? 'LOW_STOCK' : 'HEALTHY'}
                            size="sm"
                          />
                        </td>
                        <td className="py-3 px-4 text-slate-500 truncate max-w-[120px]">{p.store_name || '—'}</td>
                        <td className="py-3 px-4 text-right space-x-1">
                          <Button size="xs" variant="ghost" onClick={() => handleOpenEditModal(p)}>
                            <Edit2 className="w-3.5 h-3.5" />
                          </Button>
                          <Button size="xs" variant="ghost" onClick={() => handleDeleteProduct(p.id)}>
                            <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : layoutMode === 'grid' ? (
            /* Visual Grid Mode */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {processedProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          ) : (
            /* Visual List Mode */
            <div className="space-y-4">
              {processedProducts.map((p) => (
                <div
                  key={p.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm hover:shadow-md transition-shadow flex flex-col sm:flex-row items-center gap-4"
                >
                  <div className="w-32 h-24 shrink-0 rounded-xl overflow-hidden bg-slate-50 dark:bg-slate-800">
                    <ProductImage product={p} fit="contain" aspectRatio="4/3" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="text-[10px] font-semibold text-slate-400">{p.category}</span>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{p.title}</h3>
                    <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">{p.description}</p>
                    <div className="flex items-center gap-3 mt-2 text-xs">
                      <span className="font-mono text-indigo-600 dark:text-indigo-400 font-semibold">{p.sku}</span>
                      <span>•</span>
                      <span className="text-slate-400">{p.store_name || 'Verified Vendor'}</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-base font-bold font-mono text-slate-900 dark:text-slate-100">
                      {formatINR(p.price)}
                    </div>
                    <div className="mt-2">
                      <Button size="xs" variant="primary" onClick={() => {}}>
                        Quick Add
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800">
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                onPageChange={setPage}
                totalItems={totalCount}
                pageSize={pageSize}
                onPageSizeChange={setPageSize}
              />
            </div>
          )}
        </div>
      </div>

      {/* Vendor Add/Edit Product Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingProduct ? 'Edit Commercial Product' : 'Add New Hardware Product'}
        description="Publish hardware listings to the multi-vendor B2B marketplace."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleSubmitProduct} isLoading={formLoading}>
              {editingProduct ? 'Save Changes' : 'Publish Product'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmitProduct} className="space-y-4">
          <Input
            label="Product Title"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            placeholder="e.g. Enterprise Touch POS Station X5"
            required
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="SKU Identifier"
              value={formData.sku}
              onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
              placeholder="e.g. SKU-POS-001"
              required
            />
            <Input
              label="Unit Price (INR)"
              type="number"
              value={formData.price}
              onChange={(e) => setFormData({ ...formData, price: e.target.value })}
              placeholder="e.g. 54999.00"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Equipment Category"
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
            >
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Select>

            <Input
              label="Initial Stock Units"
              type="number"
              value={formData.stock_quantity}
              onChange={(e) => setFormData({ ...formData, stock_quantity: Number(e.target.value) })}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Technical Description
            </label>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Enter device specifications, interface protocols, and warranty..."
              className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-3 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
