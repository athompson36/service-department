/**
 * Main App Component
 * Service Department Admin Dashboard
 */

import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import HealthPage from './pages/HealthPage';
import JobsPage from './pages/JobsPage';
import CustomersPage from './pages/CustomersPage';
import EmployeesPage from './pages/EmployeesPage';
import SettingsPage from './pages/SettingsPage';
import AIAgentsPage from './pages/AIAgentsPage';
import BookkeepingPage from './pages/BookkeepingPage';
import TaxPage from './pages/TaxPage';
import CompliancePage from './pages/CompliancePage';
import LegalAidPage from './pages/LegalAidPage';
import SyncManagementPage from './pages/SyncManagementPage';
import MaterialsPage from './pages/MaterialsPage';
import QuotesPage from './pages/QuotesPage';
import TimeCardsPage from './pages/TimeCardsPage';
import EmailsPage from './pages/EmailsPage';
import SchedulingPage from './pages/SchedulingPage';
import InvoicesPage from './pages/InvoicesPage';
import PaymentsPage from './pages/PaymentsPage';
import SystemUtilitiesPage from './pages/SystemUtilitiesPage';
import Sidebar from './components/Sidebar';
import MasterAIChat from './components/MasterAIChat';
import ErrorBoundary from './components/ErrorBoundary';
import NotificationContainer from './components/NotificationContainer';
import { themeService } from './services/themeService';
import { getSecureItem, setSecureItem, removeSecureItem } from './services/secureStorage';
import './App.css';
import './theme/glassTheme.css';
import './theme/lightTheme.css';

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [apiKey, setApiKey] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Initialize theme
    themeService.init();
    
    // Check for stored API key (using secure storage)
    const loadStoredKey = async () => {
      try {
        const storedKey = await getSecureItem('admin_api_key');
        if (storedKey) {
          setApiKey(storedKey);
          setIsAuthenticated(true);
        }
      } catch (error) {
        // Fallback to localStorage if secure storage fails
        const fallbackKey = localStorage.getItem('admin_api_key');
        if (fallbackKey) {
          setApiKey(fallbackKey);
          setIsAuthenticated(true);
        }
      } finally {
        setLoading(false);
      }
    };
    
    loadStoredKey();
  }, []);

  const handleLogin = async (key) => {
    setApiKey(key);
    setIsAuthenticated(true);
    // Store using secure storage
    await setSecureItem('admin_api_key', key);
    // Also store in localStorage as fallback
    localStorage.setItem('admin_api_key', key);
  };

  const handleLogout = () => {
    setApiKey(null);
    setIsAuthenticated(false);
    removeSecureItem('admin_api_key');
    localStorage.removeItem('admin_api_key');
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
                    <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </ErrorBoundary>
          </div>
        </div>
      </Router>
    </ErrorBoundary>
  );
}

export default App;

