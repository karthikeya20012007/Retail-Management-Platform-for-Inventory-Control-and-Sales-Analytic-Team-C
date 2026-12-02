import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Search,
  ShoppingCart,
  Sun,
  Moon,
  Menu,
  X,
  LogOut,
  LayoutDashboard,
  Package,
  Layers,
  History,
  Award,
  ChevronDown,
  Sparkles,
  Store,
  ShieldCheck,
  Building2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useTheme } from '../context/ThemeContext';
import { Avatar } from './ui/Avatar';
import { StatusBadge } from './StatusBadge';
import { getProductImage } from '../utils/productImages';
import { formatINR } from '../utils/formatters';
import { apiClient } from '../api/client';

const RECENT_SEARCHES_KEY = 'shopsense_recent_searches';

const CATEGORIES = [
  'All Categories',
  'Point of Sale (POS) Terminals',
  'Barcode & QR Scanners',
  'RFID Tags & Smart Readers',
  'Inventory Counting Scales',
  'Cash Drawers & Receipt Printers',
  'IoT Environmental Sensors',
  'Electronic Shelf Labels (ESL)',
  'Footfall & Customer Tracking',
];

export const Navbar: React.FC = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const { totalItems, resetCartOnLogout } = useCart();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Categories');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [suggestions, setSuggestions] = useState<any[]>([]);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Load recent searches
  useEffect(() => {
    try {
      const stored = localStorage.getItem(RECENT_SEARCHES_KEY);
      if (stored) {
        setRecentSearches(JSON.parse(stored).slice(0, 5));
      }
    } catch {
      // ignore
    }
  }, []);

  // Keyboard shortcut "/" to focus search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setIsSearchFocused(false);
        setUserMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsSearchFocused(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Debounced search autocomplete
  useEffect(() => {
    if (!searchQuery.trim() || searchQuery.length < 2) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const params: Record<string, any> = { search: searchQuery.trim(), page: 1, page_size: 4 };
        if (selectedCategory !== 'All Categories') {
          params.category = selectedCategory;
        }
        const res = await apiClient.get('/products', { params });
        const items = res.data?.items || res.data || [];
        setSuggestions(Array.isArray(items) ? items.slice(0, 4) : []);
      } catch {
        setSuggestions([]);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [searchQuery, selectedCategory]);

  const saveRecentSearch = (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    const updated = [trimmed, ...recentSearches.filter((s) => s.toLowerCase() !== trimmed.toLowerCase())].slice(0, 5);
    setRecentSearches(updated);
    try {
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSearchFocused(false);
    if (searchQuery.trim()) {
      saveRecentSearch(searchQuery.trim());
      const params = new URLSearchParams();
      params.set('search', searchQuery.trim());
      if (selectedCategory !== 'All Categories') {
        params.set('category', selectedCategory);
      }
      navigate(`/products?${params.toString()}`);
    } else if (selectedCategory !== 'All Categories') {
      navigate(`/products?category=${encodeURIComponent(selectedCategory)}`);
    } else {
      navigate('/products');
    }
  };

  const handleLogout = async () => {
    resetCartOnLogout();
    await logout();
    setUserMenuOpen(false);
    navigate('/login');
  };

  const isBIUser = user?.role === 'ADMIN' || (user?.role === 'VENDOR' && user?.vendor_profile?.status === 'APPROVED');
  const isBIPage =
    location.pathname.startsWith('/dashboard') ||
    location.pathname.startsWith('/vendors') ||
    location.pathname.startsWith('/transactions') ||
    location.pathname.startsWith('/analytics') ||
    location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/vendor/dashboard');

  return (
    <header className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 sticky top-0 z-40 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center gap-3 sm:gap-6">
          {/* LEFT: Logo & Brand */}
          <Link to="/" className="flex items-center space-x-3 shrink-0 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-blue-500 flex items-center justify-center text-white shadow-sm group-hover:shadow-md transition-all">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div className="flex flex-col">
              <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white leading-none">
                Shop<span className="text-indigo-600 dark:text-indigo-400">Sense</span>
              </span>
              <span className="text-[10px] tracking-wider uppercase font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                B2B Retail & IoT
              </span>
            </div>
          </Link>

          {/* CENTER: Prominent Search with Category Dropdown & Keyboard Shortcut Hint */}
          <div className="flex-1 max-w-2xl relative hidden md:block" ref={searchContainerRef}>
            <form onSubmit={handleSearchSubmit} className="relative flex items-center">
              <div className="relative flex items-center w-full bg-slate-100/90 dark:bg-slate-800/90 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700/80 focus-within:border-indigo-500 dark:focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-100 dark:focus-within:ring-indigo-950/60 focus-within:bg-white dark:focus-within:bg-slate-900 transition-all">
                {/* Category selector */}
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="bg-transparent text-xs font-medium text-slate-600 dark:text-slate-300 pl-3 pr-2 py-2 border-r border-slate-200 dark:border-slate-700 rounded-l-xl focus:outline-none max-w-[130px] truncate cursor-pointer"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat} className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200">
                      {cat === 'All Categories' ? 'All' : cat}
                    </option>
                  ))}
                </select>

                <Search className="w-4 h-4 text-slate-400 ml-3 shrink-0" />

                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search scanners, RFID, POS terminals, scales..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onFocus={() => setIsSearchFocused(true)}
                  className="w-full bg-transparent text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-3 py-2 focus:outline-none"
                />

                {/* Keyboard shortcut hint */}
                {!searchQuery && (
                  <kbd className="hidden lg:inline-flex items-center mr-2 px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-slate-200/60 dark:bg-slate-700/60 rounded border border-slate-300 dark:border-slate-600">
                    /
                  </kbd>
                )}

                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSuggestions([]);
                    }}
                    className="p-1 mr-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  type="submit"
                  className="m-1 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors shrink-0"
                >
                  Search
                </button>
              </div>
            </form>

            {/* Autocomplete Dropdown */}
            {isSearchFocused && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden z-50 animate-slide-up">
                {/* Suggestions */}
                {suggestions.length > 0 && (
                  <div className="p-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="text-[11px] font-semibold text-slate-400 uppercase px-2 py-1">
                      Matching Products
                    </div>
                    {suggestions.map((item) => (
                      <Link
                        key={item.id}
                        to={`/products/${item.id}`}
                        onClick={() => {
                          saveRecentSearch(item.title);
                          setIsSearchFocused(false);
                        }}
                        className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors group"
                      >
                        <img
                          src={getProductImage(item)}
                          alt={item.title}
                          className="w-9 h-9 object-contain rounded-md bg-slate-100 dark:bg-slate-800 p-1 shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                            {item.title}
                          </p>
                          <p className="text-[10px] text-slate-400">{item.category}</p>
                        </div>
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 font-mono">
                          {formatINR(item.price)}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}

                {/* Recent Searches */}
                {recentSearches.length > 0 && !searchQuery && (
                  <div className="p-2">
                    <div className="text-[11px] font-semibold text-slate-400 uppercase px-2 py-1">
                      Recent Searches
                    </div>
                    <div className="flex flex-wrap gap-1.5 p-1">
                      {recentSearches.map((term, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => {
                            setSearchQuery(term);
                            setIsSearchFocused(false);
                            navigate(`/products?search=${encodeURIComponent(term)}`);
                          }}
                          className="px-2.5 py-1 text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-md transition-colors"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Popular Categories Shortcut */}
                <div className="p-2 bg-slate-50/70 dark:bg-slate-850/50 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 px-3">
                  <span>Quick filter:</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsSearchFocused(false);
                        navigate('/products?category=Barcode%20%26%20QR%20Scanners');
                      }}
                      className="hover:text-indigo-600 dark:hover:text-indigo-400"
                    >
                      Scanners
                    </button>
                    <span>•</span>
                    <button
                      type="button"
                      onClick={() => {
                        setIsSearchFocused(false);
                        navigate('/products?category=Point%20of%20Sale%20(POS)%20Terminals');
                      }}
                      className="hover:text-indigo-600 dark:hover:text-indigo-400"
                    >
                      POS Terminals
                    </button>
                    <span>•</span>
                    <button
                      type="button"
                      onClick={() => {
                        setIsSearchFocused(false);
                        navigate('/products?category=RFID%20Tags%20%26%20Smart%20Readers');
                      }}
                      className="hover:text-indigo-600 dark:hover:text-indigo-400"
                    >
                      RFID
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT: Actions (Catalog, Cart, Theme, User Menu) */}
          <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
            {/* Catalog Link */}
            <Link
              to="/products"
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                location.pathname === '/products'
                  ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60'
                  : 'text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Catalog
            </Link>

            {/* Styleguide link */}
            <Link
              to="/styleguide"
              className={`hidden lg:inline-flex px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                location.pathname === '/styleguide'
                  ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Styleguide
            </Link>

            {/* Dedicated BI / Portal pill for Admin / Approved Vendor */}
            {isBIUser && !isBIPage && (
              <Link
                to="/dashboard"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>BI Dashboard</span>
              </Link>
            )}

            {/* Cart Button */}
            <Link
              to="/cart"
              className="relative p-2 text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors flex items-center gap-1.5"
              aria-label="Shopping Cart"
            >
              <ShoppingCart className="w-5 h-5" />
              {totalItems > 0 && (
                <span className="absolute -top-1 -right-1 bg-indigo-600 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full min-w-[18px] text-center shadow-xs animate-scale-in">
                  {totalItems > 99 ? '99+' : totalItems}
                </span>
              )}
            </Link>

            {/* Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              className="p-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* User Dropdown or Auth Actions */}
            {isAuthenticated && user ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2 p-1 pl-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none"
                  aria-expanded={userMenuOpen}
                >
                  <Avatar name={user.full_name || 'User'} role={user.role} size="sm" />
                  <div className="hidden xl:flex flex-col text-left">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 max-w-[100px] truncate leading-tight">
                      {user.full_name || 'User'}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">{user.role}</span>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {/* Dropdown Menu */}
                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-60 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl py-2 z-50 animate-slide-up">
                    <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {user.full_name}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
                      <div className="mt-1.5">
                        <StatusBadge status={user.role} size="sm" />
                      </div>
                    </div>

                    <div className="py-1">
                      {isBIUser && (
                        <Link
                          to="/dashboard"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <LayoutDashboard className="w-4 h-4 text-indigo-500" />
                          <span>Executive BI Dashboard</span>
                        </Link>
                      )}

                      {user.role === 'ADMIN' && (
                        <Link
                          to="/admin"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <ShieldCheck className="w-4 h-4 text-purple-500" />
                          <span>Admin Console</span>
                        </Link>
                      )}

                      {user.role === 'VENDOR' && (
                        <>
                          <Link
                            to="/vendor/dashboard"
                            onClick={() => setUserMenuOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <Store className="w-4 h-4 text-indigo-500" />
                            <span>Vendor Management Portal</span>
                          </Link>
                          <Link
                            to="/vendor/onboarding-status"
                            onClick={() => setUserMenuOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <Building2 className="w-4 h-4 text-slate-400" />
                            <span>Onboarding Status</span>
                          </Link>
                        </>
                      )}

                      {user.role === 'CUSTOMER' && (
                        <>
                          <Link
                            to="/orders"
                            onClick={() => setUserMenuOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <History className="w-4 h-4 text-slate-400" />
                            <span>Order History</span>
                          </Link>
                          <Link
                            to="/my-segment"
                            onClick={() => setUserMenuOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <Award className="w-4 h-4 text-amber-500" />
                            <span>Tier & Customer Perks</span>
                          </Link>
                        </>
                      )}
                    </div>

                    <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center space-x-2 pl-2 border-l border-slate-200 dark:border-slate-800">
                <Link
                  to="/login"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/register/customer"
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors"
                >
                  Register
                </Link>
              </div>
            )}

            {/* Mobile Navigation Drawer Toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
              aria-label="Toggle navigation drawer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="md:hidden pb-3">
          <form onSubmit={handleSearchSubmit} className="relative flex items-center">
            <Search className="absolute left-3 w-4 h-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search catalog products..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-xs rounded-xl pl-9 pr-16 py-2 border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              className="absolute right-1 px-3 py-1 bg-indigo-600 text-white text-xs font-semibold rounded-lg"
            >
              Go
            </button>
          </form>
        </div>

        {/* Mobile Navigation Menu Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 py-3 space-y-2 text-xs font-medium bg-white dark:bg-slate-900 animate-slide-down">
            <Link
              to="/products"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg"
            >
              <Package className="w-4 h-4 text-indigo-500" />
              <span>Product Catalog</span>
            </Link>
            <Link
              to="/cart"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg"
            >
              <ShoppingCart className="w-4 h-4 text-indigo-500" />
              <span>Shopping Cart ({totalItems})</span>
            </Link>
            <Link
              to="/styleguide"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg"
            >
              <Sparkles className="w-4 h-4 text-indigo-500" />
              <span>Design System Styleguide</span>
            </Link>

            {isBIUser && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-400 px-3 tracking-wider">
                  BI & Management
                </span>
                <Link
                  to="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 text-indigo-600 dark:text-indigo-400 font-semibold hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-lg"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span>Executive Dashboard</span>
                </Link>
                <Link
                  to="/vendors"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg"
                >
                  <Building2 className="w-4 h-4 text-slate-400" />
                  <span>Vendors</span>
                </Link>
                <Link
                  to="/transactions"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg"
                >
                  <Layers className="w-4 h-4 text-slate-400" />
                  <span>Transactions</span>
                </Link>
                <Link
                  to="/analytics"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg"
                >
                  <Sparkles className="w-4 h-4 text-slate-400" />
                  <span>Analytics Hub</span>
                </Link>
              </div>
            )}

            {!isAuthenticated && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg"
                >
                  Sign In
                </Link>
                <Link
                  to="/register/customer"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 bg-indigo-600 text-white font-semibold rounded-lg text-center"
                >
                  Create Customer Account
                </Link>
                <Link
                  to="/register/vendor"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-center"
                >
                  Apply as a Vendor
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
};
