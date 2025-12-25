/**
 * Main App Component
 * Service Department Admin Dashboard
 */

import React, { useState, useEffect, Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import Sidebar from './components/Sidebar';
import MasterAIChat from './components/MasterAIChat';
import ErrorBoundary from './components/ErrorBoundary';
import NotificationContainer from './components/NotificationContainer';
import { themeService } from './services/themeService';
import { keyboardShortcutsService } from './services/keyboardShortcutsService';
import { getSecureItem, setSecureItem, removeSecureItem } from './services/secureStorage';
import { setUserContext, clearUserContext } from './services/errorTracking';
import { initAccessibility } from './utils/accessibility';
import configService from './services/configService';
import apiService, { setConfigServiceModule } from './services/apiService';

// Set configService reference in apiService to avoid circular dependency
setConfigServiceModule(configService);
import './App.css';
import './theme/glassTheme.css';
import './theme/lightTheme.css';

// Lazy load page components for code splitting
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const HealthPage = lazy(() => import('./pages/HealthPage'));
const JobsPage = lazy(() => import('./pages/JobsPage'));
const CustomersPage = lazy(() => import('./pages/CustomersPage'));
const EmployeesPage = lazy(() => import('./pages/EmployeesPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const AIAgentsPage = lazy(() => import('./pages/AIAgentsPage'));
const BookkeepingPage = lazy(() => import('./pages/BookkeepingPage'));
const TaxPage = lazy(() => import('./pages/TaxPage'));
const CompliancePage = lazy(() => import('./pages/CompliancePage'));
const LegalAidPage = lazy(() => import('./pages/LegalAidPage'));
const SyncManagementPage = lazy(() => import('./pages/SyncManagementPage'));
const MaterialsPage = lazy(() => import('./pages/MaterialsPage'));
const QuotesPage = lazy(() => import('./pages/QuotesPage'));
const TimeCardsPage = lazy(() => import('./pages/TimeCardsPage'));
const EmailsPage = lazy(() => import('./pages/EmailsPage'));
const SchedulingPage = lazy(() => import('./pages/SchedulingPage'));
const InvoicesPage = lazy(() => import('./pages/InvoicesPage'));
const PaymentsPage = lazy(() => import('./pages/PaymentsPage'));
const SystemUtilitiesPage = lazy(() => import('./pages/SystemUtilitiesPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const PayrollPage = lazy(() => import('./pages/PayrollPage'));
const EmployeeBankAccountsPage = lazy(() => import('./pages/EmployeeBankAccountsPage'));

// Loading component for lazy-loaded routes
const PageLoader = () => (
  <div className="page-loading">
    <div className="spinner"></div>
    <p>Loading...</p>
  </div>
);

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [apiKey, setApiKey] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Initialize theme
    themeService.init();
    
    // Initialize accessibility features
    initAccessibility();
    
    // Initialize keyboard shortcuts
    keyboardShortcutsService.init({
      onNavigate: (path) => {
        window.location.hash = path;
      },
      onCreate: () => {
        const createButton = document.querySelector('button:has-text("Create"), button:has-text("New"), [data-action="create"]');
        if (createButton) createButton.click();
      },
      onSearch: () => {
        const searchInput = document.querySelector('input[type="search"], input[placeholder*="Search" i]');
        if (searchInput) searchInput.focus();
      },
      onClose: () => {
        const modal = document.querySelector('.modal, [role="dialog"]');
        if (modal) {
          const closeButton = modal.querySelector('button[aria-label="Close"], .close-button');
          if (closeButton) closeButton.click();
        }
      },
      onThemeChange: (theme) => {
        themeService.setTheme(theme);
      },
    });
    
    // Initialize config service and load stored credentials
    const loadStoredKey = async () => {
      try {
        // Initialize config service first
        await configService.init();
        
        // Update API service with the configured base URL
        await apiService.updateApiBaseUrl(configService.getApiBaseUrl());
        
        // Load stored API key
        const storedKey = await getSecureItem('admin_api_key');
        if (storedKey) {
          setApiKey(storedKey);
          setIsAuthenticated(true);
          // Set API key in apiService
          apiService.setApiKey(storedKey);
        }
      } catch (error) {
        // Fallback to localStorage if secure storage fails
        const fallbackKey = localStorage.getItem('admin_api_key');
        if (fallbackKey) {
          setApiKey(fallbackKey);
          setIsAuthenticated(true);
          apiService.setApiKey(fallbackKey);
        }
      } finally {
        setLoading(false);
      }
    };
    
    loadStoredKey();
  }, []);

  const handleLogin = async (key, apiBaseUrl) => {
    setApiKey(key);
    setIsAuthenticated(true);
    
    // Store API key using secure storage
    await setSecureItem('admin_api_key', key);
    // Also store in localStorage as fallback
    localStorage.setItem('admin_api_key', key);
    
    // Store and set API base URL
    if (apiBaseUrl) {
      await configService.setApiBaseUrl(apiBaseUrl);
      await apiService.updateApiBaseUrl(apiBaseUrl);
    } else {
      // Initialize config service if not already done
      await configService.init();
      await apiService.updateApiBaseUrl(configService.getApiBaseUrl());
    }
    
    // Set API key in apiService
    apiService.setApiKey(key);
    
    // Set user context for error tracking (using API key as identifier)
    setUserContext({
      id: key.substring(0, 8), // Use first 8 chars of API key as identifier
      username: 'admin',
    });
  };

  const handleLogout = () => {
    setApiKey(null);
    setIsAuthenticated(false);
    removeSecureItem('admin_api_key');
    localStorage.removeItem('admin_api_key');
    
    // Clear user context for error tracking
    clearUserContext();
  };

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner"></div>
        <p>Loading Service Department Admin...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return (
    <ErrorBoundary>
      <Router>
        <div className="app-container">
          <NotificationContainer />
          {isAuthenticated && <MasterAIChat apiKey={apiKey} />}
          <Sidebar onLogout={handleLogout} />
          <div className="main-content">
            <ErrorBoundary>
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  <Route path="/" element={<DashboardPage apiKey={apiKey} />} />
                  <Route path="/health" element={<HealthPage apiKey={apiKey} />} />
                  <Route path="/jobs" element={<JobsPage apiKey={apiKey} />} />
                  <Route path="/customers" element={<CustomersPage apiKey={apiKey} />} />
                  <Route path="/employees" element={<EmployeesPage apiKey={apiKey} />} />
                  <Route path="/ai-agents" element={<AIAgentsPage apiKey={apiKey} />} />
                  <Route path="/bookkeeping" element={<BookkeepingPage apiKey={apiKey} />} />
                  <Route path="/tax" element={<TaxPage apiKey={apiKey} />} />
                  <Route path="/compliance" element={<CompliancePage apiKey={apiKey} />} />
                  <Route path="/legal" element={<LegalAidPage apiKey={apiKey} />} />
                  <Route path="/sync" element={<SyncManagementPage apiKey={apiKey} />} />
                  <Route path="/settings" element={<SettingsPage apiKey={apiKey} />} />
                  <Route path="/materials" element={<MaterialsPage apiKey={apiKey} />} />
                  <Route path="/quotes" element={<QuotesPage apiKey={apiKey} />} />
                  <Route path="/time-cards" element={<TimeCardsPage apiKey={apiKey} />} />
                  <Route path="/emails" element={<EmailsPage apiKey={apiKey} />} />
                  <Route path="/scheduling" element={<SchedulingPage apiKey={apiKey} />} />
                  <Route path="/invoices" element={<InvoicesPage apiKey={apiKey} />} />
                  <Route path="/payments" element={<PaymentsPage apiKey={apiKey} />} />
                  <Route path="/system-utilities" element={<SystemUtilitiesPage apiKey={apiKey} />} />
                  <Route path="/reports" element={<ReportsPage apiKey={apiKey} />} />
                  <Route path="/payroll" element={<PayrollPage apiKey={apiKey} />} />
                  <Route path="/employee-bank-accounts" element={<EmployeeBankAccountsPage apiKey={apiKey} />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </ErrorBoundary>
          </div>
        </div>
      </Router>
    </ErrorBoundary>
  );
}

export default App;

