import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  Package,
  Layers,
  BarChart3,
  TrendingUp,
  Boxes,
  FileSpreadsheet,
  Cpu,
  Users,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Bell,
  Calendar,
  Sun,
  Moon,
  LogOut,
  ExternalLink,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useTheme } from '../context/ThemeContext';
import { Avatar } from './ui/Avatar';
import { StatusBadge } from './StatusBadge';
import { Breadcrumbs } from './ui/Breadcrumbs';

interface AppShellProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  breadcrumbs?: { label: string; href?: string }[];
}

export const AppShell: React.FC<AppShellProps> = ({
  children,
  title,
  subtitle,
  actions,
  breadcrumbs = [],
}) => {
  const { user, logout } = useAuth();
  const { resetCartOnLogout } = useCart();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [analyticsExpanded, setAnalyticsExpanded] = useState(true);
  const [datePreset, setDatePreset] = useState<'7D' | '30D' | 'QTD' | 'YTD'>('30D');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const handleLogout = async () => {
    resetCartOnLogout();
    await logout();
    navigate('/login');
  };

  const isActive = (path: string) => {
    if (path === '/dashboard') return location.pathname === '/dashboard';
    if (path === '/analytics') return location.pathname === '/analytics';
    return location.pathname.startsWith(path);
  };

  const isAdmin = user?.role === 'ADMIN';

  const defaultBreadcrumbs = breadcrumbs.length > 0 ? breadcrumbs : [
    { label: 'ShopSense BI', href: '/dashboard' },
    { label: title || 'Dashboard' },
  ];

  const notifications = [
    { id: '1', title: 'Low Stock Alert', time: '10m ago', desc: 'Cyber Industrial Scale (X-235) reached 0 stock units.' },
    { id: '2', title: 'ML Demand Model Synced', time: '1h ago', desc: 'EWMA forecast weights recalculated across 8 categories.' },
    { id: '3', title: 'New Vendor Application', time: '3h ago', desc: 'Apex Telemetry Ltd submitted onboarding review.' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex transition-colors">
      {/* SIDEBAR (Desktop) */}
      <aside
        className={`hidden md:flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 transition-all duration-200 shrink-0 select-none z-30 sticky top-0 h-screen ${
          isCollapsed ? 'w-18' : 'w-64'
        }`}
      >
        {/* Brand header */}
        <div className="h-16 px-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          {!isCollapsed && (
            <Link to="/dashboard" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-blue-500 flex items-center justify-center text-white shadow-xs">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white leading-none">
                  Shop<span className="text-indigo-600 dark:text-indigo-400">Sense</span>
                </span>
                <span className="text-[9px] font-mono uppercase text-slate-400 mt-0.5">BI PLATFORM</span>
              </div>
            </Link>
          )}

          {isCollapsed && (
            <Link to="/dashboard" className="mx-auto">
              <div className="w-8 h-8 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-xs">
                <Sparkles className="w-4 h-4" />
              </div>
            </Link>
          )}

          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation list */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {/* Main Core Links */}
          <Link
            to="/dashboard"
            className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
              isActive('/dashboard')
                ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
            title="Dashboard"
          >
            <LayoutDashboard className="w-4 h-4 shrink-0" />
            {!isCollapsed && <span>Dashboard</span>}
          </Link>

          <Link
            to="/vendors"
            className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
              isActive('/vendors')
                ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
            title="Vendors"
          >
            <Building2 className="w-4 h-4 shrink-0" />
            {!isCollapsed && <span>Vendors</span>}
          </Link>

          <Link
            to="/products"
            className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
              location.pathname === '/products'
                ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
            title="Products"
          >
            <Package className="w-4 h-4 shrink-0" />
            {!isCollapsed && <span>Products</span>}
          </Link>

          <Link
            to="/transactions"
            className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
              isActive('/transactions')
                ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
            title="Transactions"
          >
            <Layers className="w-4 h-4 shrink-0" />
            {!isCollapsed && <span>Transactions</span>}
          </Link>

          {/* Analytics Section Divider */}
          <div className="pt-3 pb-1">
            {!isCollapsed ? (
              <div
                onClick={() => setAnalyticsExpanded(!analyticsExpanded)}
                className="flex items-center justify-between px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400 cursor-pointer hover:text-slate-600"
              >
                <span>Analytics & ML</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${analyticsExpanded ? '' : '-rotate-90'}`}
                />
              </div>
            ) : (
              <div className="w-full border-t border-slate-100 dark:border-slate-800 my-2" />
            )}
          </div>

          {(analyticsExpanded || isCollapsed) && (
            <div className="space-y-1">
              <Link
                to="/analytics"
                className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                  location.pathname === '/analytics'
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
                title="Analytics Hub"
              >
                <BarChart3 className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span>Analytics Hub</span>}
              </Link>

              <Link
                to="/analytics/benchmarks"
                className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                  isActive('/analytics/benchmarks')
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
                title="Marketplace Benchmarks"
              >
                <TrendingUp className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span>Benchmarks</span>}
              </Link>

              <Link
                to="/analytics/inventory"
                className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                  isActive('/analytics/inventory')
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
                title="Inventory & Forecast"
              >
                <Boxes className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span>Inventory & Forecast</span>}
              </Link>

              <Link
                to="/analytics/reports"
                className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                  isActive('/analytics/reports')
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
                title="Reports & Exports"
              >
                <FileSpreadsheet className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span>Reports & Exports</span>}
              </Link>

              <Link
                to="/analytics/workflows"
                className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                  isActive('/analytics/workflows')
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
                title="Background Workflows"
              >
                <Cpu className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span>Workflows</span>}
              </Link>

              {isAdmin && (
                <>
                  <Link
                    to="/analytics/customer-segmentation"
                    className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                      isActive('/analytics/customer-segmentation')
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                    title="Customer RFM Segmentation"
                  >
                    <Users className="w-4 h-4 shrink-0" />
                    {!isCollapsed && <span>Customer Segments</span>}
                  </Link>

                  <Link
                    to="/analytics/recommendations"
                    className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                      isActive('/analytics/recommendations')
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                    title="Recommendation Engine Diagnostics"
                  >
                    <Sparkles className="w-4 h-4 shrink-0" />
                    {!isCollapsed && <span>Recommendations</span>}
                  </Link>
                </>
              )}
            </div>
          )}

          {/* Dedicated Administration / Vendor link */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1">
            {isAdmin ? (
              <Link
                to="/admin"
                className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                  isActive('/admin')
                    ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
                title="Admin Console"
              >
                <ShieldCheck className="w-4 h-4 shrink-0 text-purple-500" />
                {!isCollapsed && <span>Admin Console</span>}
              </Link>
            ) : (
              <Link
                to="/vendor/dashboard"
                className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                  isActive('/vendor/dashboard')
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
                title="Vendor Management Portal"
              >
                <Store className="w-4 h-4 shrink-0 text-indigo-500" />
                {!isCollapsed && <span>Vendor Portal</span>}
              </Link>
            )}

            <Link
              to="/products"
              className="flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Storefront Catalog"
            >
              <ExternalLink className="w-4 h-4 shrink-0" />
              {!isCollapsed && <span>View Storefront</span>}
            </Link>
          </div>
        </nav>

        {/* Sidebar user footer */}
        <div className="p-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-850/60 border border-slate-100 dark:border-slate-800">
            <Avatar name={user?.full_name || 'Admin'} role={user?.role} size="sm" />
            {!isCollapsed && (
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {user?.full_name}
                </p>
                <p className="text-[10px] text-slate-400 uppercase font-mono">{user?.role}</p>
              </div>
            )}
            <button
              onClick={handleLogout}
              className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-slate-200/50 dark:hover:bg-slate-800 transition-colors"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN VIEWPORT */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top App Header */}
        <header className="h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20">
          {/* Breadcrumbs & Mobile toggle */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
              className="md:hidden p-2 text-slate-600 dark:text-slate-300 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <LayoutDashboard className="w-5 h-5" />
            </button>
            <Breadcrumbs items={defaultBreadcrumbs} />
          </div>

          {/* Right Topbar Actions */}
          <div className="flex items-center gap-3">
            {/* Global Date Range Preset Picker */}
            <div className="hidden lg:flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-medium">
              <Calendar className="w-3.5 h-3.5 text-slate-400 ml-2 mr-1" />
              {(['7D', '30D', 'QTD', 'YTD'] as const).map((preset) => (
                <button
                  key={preset}
                  onClick={() => setDatePreset(preset)}
                  className={`px-2.5 py-1 rounded-lg text-xs transition-colors ${
                    datePreset === preset
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 font-semibold shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            {/* Notification Bell */}
            <div className="relative">
              <button
                onClick={() => setNotificationsOpen(!notificationsOpen)}
                className="p-2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors relative"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-indigo-600" />
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-3 z-50 animate-slide-up">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800 px-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      System Notifications
                    </span>
                    <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-medium">
                      Mark all read
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 py-1">
                    {notifications.map((n) => (
                      <div key={n.id} className="p-2 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors">
                        <div className="flex justify-between items-center">
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">{n.title}</p>
                          <span className="text-[10px] text-slate-400">{n.time}</span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">{n.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="p-2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Role indicator pill */}
            <StatusBadge status={user?.role || 'ADMIN'} size="sm" />
          </div>
        </header>

        {/* Page Header (if title is provided) */}
        {title && (
          <div className="bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-8 py-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    {subtitle}
                  </p>
                )}
              </div>
              {actions && <div className="flex items-center gap-3 shrink-0">{actions}</div>}
            </div>
          </div>
        )}

        {/* Content Children */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
