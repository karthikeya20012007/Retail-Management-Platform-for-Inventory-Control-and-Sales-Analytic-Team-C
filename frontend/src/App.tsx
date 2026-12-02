import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ToastProvider } from './components/ui/Toast';
import { AnnouncementBar } from './components/AnnouncementBar';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ProtectedRoute } from './components/ProtectedRoute';

import { HomePage } from './pages/HomePage';
import { ProductsPage } from './pages/ProductsPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CartPage } from './pages/CartPage';
import { OrderHistoryPage } from './pages/OrderHistoryPage';
import { LoginPage } from './pages/LoginPage';
import { CustomerRegisterPage } from './pages/CustomerRegisterPage';
import { VendorRegisterPage } from './pages/VendorRegisterPage';
import { VendorOnboardingStatusPage } from './pages/VendorOnboardingStatusPage';
import { VendorDashboardPage } from './pages/VendorDashboardPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { CustomerSegmentPage } from './pages/CustomerSegmentPage';
import { StyleguidePage } from './pages/StyleguidePage';

// Milestone 3 Phase 6 — BI Navigation & Analytics Pages
import { DashboardPage } from './pages/DashboardPage';
import { VendorsPage } from './pages/VendorsPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { AnalyticsHubPage } from './pages/analytics/AnalyticsHubPage';
import { CustomerSegmentationPage } from './pages/analytics/CustomerSegmentationPage';
import { RecommendationsPage } from './pages/analytics/RecommendationsPage';
import { InventoryForecastPage } from './pages/analytics/InventoryForecastPage';
import { MarketplaceBenchmarkPage } from './pages/analytics/MarketplaceBenchmarkPage';
import { ReportsExportPage } from './pages/analytics/ReportsExportPage';
import { WorkflowsMonitoringPage } from './pages/analytics/WorkflowsMonitoringPage';

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <CartProvider>
          <ToastProvider>
            <BrowserRouter>
              <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col font-sans text-slate-900 dark:text-slate-100 transition-colors duration-150">
                <AnnouncementBar />
                <Navbar />

                <main className="flex-1">
                  <Routes>
                    {/* Public Catalog and Cart Routes */}
                    <Route path="/" element={<HomePage />} />
                    <Route path="/products" element={<ProductsPage />} />
                    <Route path="/products/:id" element={<ProductDetailPage />} />
                    <Route path="/cart" element={<CartPage />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register/customer" element={<CustomerRegisterPage />} />
                    <Route path="/register/vendor" element={<VendorRegisterPage />} />
                    <Route path="/styleguide" element={<StyleguidePage />} />

                  {/* Customer Routes */}
                  <Route
                    path="/orders"
                    element={
                      <ProtectedRoute roles={['CUSTOMER']}>
                        <OrderHistoryPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/my-segment"
                    element={
                      <ProtectedRoute roles={['CUSTOMER']}>
                        <CustomerSegmentPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* BI Primary Navigation (Admin & Approved Vendor) */}
                  <Route
                    path="/dashboard"
                    element={
                      <ProtectedRoute roles={['ADMIN', 'VENDOR']} requireApprovedVendor={true}>
                        <DashboardPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/vendors"
                    element={
                      <ProtectedRoute roles={['ADMIN', 'VENDOR']} requireApprovedVendor={true}>
                        <VendorsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/transactions"
                    element={
                      <ProtectedRoute roles={['ADMIN', 'VENDOR']} requireApprovedVendor={true}>
                        <TransactionsPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* BI Analytics Sub-Routes */}
                  <Route
                    path="/analytics"
                    element={
                      <ProtectedRoute roles={['ADMIN', 'VENDOR']} requireApprovedVendor={true}>
                        <AnalyticsHubPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/analytics/benchmarks"
                    element={
                      <ProtectedRoute roles={['ADMIN', 'VENDOR']} requireApprovedVendor={true}>
                        <MarketplaceBenchmarkPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/analytics/inventory"
                    element={
                      <ProtectedRoute roles={['ADMIN', 'VENDOR']} requireApprovedVendor={true}>
                        <InventoryForecastPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/analytics/reports"
                    element={
                      <ProtectedRoute roles={['ADMIN', 'VENDOR']} requireApprovedVendor={true}>
                        <ReportsExportPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/analytics/workflows"
                    element={
                      <ProtectedRoute roles={['ADMIN', 'VENDOR']} requireApprovedVendor={true}>
                        <WorkflowsMonitoringPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Admin Only Analytics Views */}
                  <Route
                    path="/analytics/customer-segmentation"
                    element={
                      <ProtectedRoute roles={['ADMIN']}>
                        <CustomerSegmentationPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/analytics/recommendations"
                    element={
                      <ProtectedRoute roles={['ADMIN']}>
                        <RecommendationsPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Vendor Onboarding & Dedicated Portal */}
                  <Route
                    path="/vendor/onboarding-status"
                    element={
                      <ProtectedRoute roles={['VENDOR']}>
                        <VendorOnboardingStatusPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/vendor/dashboard"
                    element={
                      <ProtectedRoute roles={['VENDOR']} requireApprovedVendor={true}>
                        <VendorDashboardPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Admin Console */}
                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute roles={['ADMIN']}>
                        <AdminDashboardPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Fallback */}
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </main>

              <Footer />
            </div>
          </BrowserRouter>
        </ToastProvider>
      </CartProvider>
    </AuthProvider>
  </ThemeProvider>
  );
};

export default App;
