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
import Sidebar from './components/Sidebar';
import MasterAIChat from './components/MasterAIChat';
import './App.css';
import './theme/glassTheme.css';

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [apiKey, setApiKey] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check for stored API key
    const storedKey = localStorage.getItem('admin_api_key');
    if (storedKey) {
      setApiKey(storedKey);
      setIsAuthenticated(true);
    }
    setLoading(false);
  }, []);

  const handleLogin = (key) => {
    setApiKey(key);
    setIsAuthenticated(true);
    localStorage.setItem('admin_api_key', key);
  };

  const handleLogout = () => {
    setApiKey(null);
    setIsAuthenticated(false);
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
    <Router>
      <div className="app-container">
        {isAuthenticated && <MasterAIChat apiKey={apiKey} />}
        <Sidebar onLogout={handleLogout} />
        <div className="main-content">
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
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </div>
    </Router>
  );
}

export default App;

