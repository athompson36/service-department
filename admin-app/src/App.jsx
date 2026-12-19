/**
 * Main App Component
 * Service Department Admin Dashboard
 */

import React, { useState, useEffect, Suspense, lazy } from 'react';
import { HashRouter as Router, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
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
import './App.css';
import './theme/glassTheme.css';
import './theme/lightTheme.css';

// Set configService reference in apiService to avoid circular dependency
setConfigServiceModule(configService);

// Lazy load page components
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

const PageLoader = () => (
  <div className="page-loading" role="status" aria-live="polite">
    <div className="spinner"></div>
    <p>Loading...</p>
  </div>
);

function AuthenticatedShell({ apiKey, betaUser, onLogout }) {
  const navigate = useNavigate();

  useEffect(() => {
    keyboardShortcutsService.init({
      onNavigate: (path) => {
        navigate(path);
      },
      onCreate: () => {
        const createButton = document.querySelector(
          '[data-action="create"], [data-testid^="create-"], [data-testid^="add-"]'
        );
        if (createButton) createButton.click();
      },
      onSearch: () => {
        const searchInput = document.querySelector(
          'input[type="search"], input[placeholder*="Search" i]'
        );
        if (searchInput) searchInput.focus();
      },
      onClose: () => {
        const modal = document.querySelector('.modal, [role="dialog"]');
        if (modal) {
          const closeButton = modal.querySelector(
            'button[aria-label="Close"], .modal-close, .close-button'
          );
          if (closeButton) closeButton.click();
        }
      },
      onThemeChange: (theme) => {
        themeService.setTheme(theme);
      },
    });

    return () => {
      keyboardShortcutsService.destroy();
    };
  }, [navigate]);

  return (
    <div className="app-container" data-testid="admin-app-shell">
      <MasterAIChat apiKey={apiKey} />
      <Sidebar betaUser={betaUser} onLogout={onLogout} />
      <main id="main-content" className="main-content" tabIndex={-1}>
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
      </main>
    </div>
  );
}

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [apiKey, setApiKey] = useState(null);
  const [betaUser, setBetaUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    themeService.init();
    initAccessibility();

    const loadStoredKey = async () => {
      try {
        await configService.init();
        await apiService.updateApiBaseUrl(configService.getApiBaseUrl());

        // When hosted in a web browser behind the FS-Tech Beta Access System,
        // bootstrap directly from the verified HttpOnly beta session cookie.
        const isHostedWeb =
          typeof window !== 'undefined' &&
          !window.electronAPI &&
          /^https?:$/i.test(window.location?.protocol || '') &&
          window.location?.port !== '4173';

        if (isHostedWeb) {
          try {
            const resp = await fetch('/beta-access/me', {
              credentials: 'include',
              headers: { Accept: 'application/json' },
            });
            if (resp.ok) {
              const data = await resp.json();
              if (data?.enabled && data?.authenticated && data?.accessToken) {
                const originApiUrl = `${window.location.origin}/api/v1`;
                await apiService.updateApiBaseUrl(originApiUrl);
                apiService.setApiKey(data.accessToken);
                setApiKey(data.accessToken);
                setBetaUser(data.betaUser || null);
                setIsAuthenticated(true);
                setUserContext({
                  id: data.user?.id || data.betaUser?.id || 'beta',
                  username: data.betaUser?.username || data.user?.email || 'beta',
                });
                return;
              }
            }
          } catch (_betaErr) {
            // Fall through to standard API key auth when /beta-access is unavailable
          }
        }

        const storedKey = await getSecureItem('admin_api_key');
        if (storedKey) {
          setApiKey(storedKey);
          setIsAuthenticated(true);
          apiService.setApiKey(storedKey);
        }
      } catch (_error) {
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
    if (apiBaseUrl) {
      await configService.setApiBaseUrl(apiBaseUrl);
      await apiService.updateApiBaseUrl(apiBaseUrl);
    } else {
      await configService.init();
      await apiService.updateApiBaseUrl(configService.getApiBaseUrl());
    }

    await setSecureItem('admin_api_key', key);
    apiService.setApiKey(key);
    setApiKey(key);
    setIsAuthenticated(true);

    setUserContext({
      id: key.substring(0, 8),
      username: 'admin',
    });
  };

  const handleLogout = async () => {
    const hadBetaSession = Boolean(betaUser);
    setApiKey(null);
    setBetaUser(null);
    setIsAuthenticated(false);
    apiService.setApiKey(null);
    removeSecureItem('admin_api_key');
    localStorage.removeItem('admin_api_key');
    clearUserContext();

    if (hadBetaSession) {
      try {
        await fetch('/beta-access/logout', { method: 'POST', credentials: 'include' });
      } catch (_e) {
        // Ignore network errors during logout
      }
      if (typeof window !== 'undefined') {
        window.location.assign('/beta-access/login');
      }
    }
  };

  if (loading) {
    return (
      <div className="loading-screen" role="status" aria-live="polite">
        <div className="spinner"></div>
        <p>Loading Service Department Admin...</p>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <NotificationContainer />
      {!isAuthenticated ? (
        <LoginPage onLogin={handleLogin} />
      ) : (
        <Router>
          <AuthenticatedShell apiKey={apiKey} betaUser={betaUser} onLogout={handleLogout} />
        </Router>
      )}
    </ErrorBoundary>
  );
}

export default App;
