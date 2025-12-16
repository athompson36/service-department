/**
 * Employees Page
 * View and manage all employees
 */

import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import { exportService } from '../services/exportService';
import { notificationService } from '../services/notificationService';
import AdvancedSearch from '../components/AdvancedSearch';
import Modal from '../components/Modal';
import './EmployeesPage.css';

function EmployeesPage({ apiKey }) {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showCredentialsModal, setShowCredentialsModal] = useState(false);
  const [generatedCredentials, setGeneratedCredentials] = useState(null);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({});

  useEffect(() => {
    apiService.setApiKey(apiKey);
    loadEmployees();
  }, [apiKey]);

  const loadEmployees = async () => {
    try {
      const data = await apiService.getEmployees();
      setEmployees(data || []);
      setLoading(false);
    } catch (error) {
      console.error('Error loading employees:', error);
      setLoading(false);
    }
  };

  const handleSearch = (term, activeFilters) => {
    setSearchTerm(term);
    setFilters(activeFilters);
  };

  const filteredEmployees = employees.filter(employee => {
    const matchesSearch = !searchTerm ||
      employee.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      employee.email?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesRole = !filters.role || employee.role === filters.role;
    
    return matchesSearch && matchesRole;
  });

  const handleAdd = () => {
    setEditingEmployee(null);
    setShowModal(true);
  };

  const handleEdit = async (employee) => {
    try {
      const fullEmployee = await apiService.getEmployee(employee.id);
      setEditingEmployee(fullEmployee);
      setShowModal(true);
    } catch (error) {
      console.error('Error loading employee:', error);
      notificationService.showNotification('Failed to load employee details', 'error');
    }
  };

  const handleDelete = async (employee) => {
    if (!window.confirm(`Are you sure you want to delete ${employee.name}?`)) {
      return;
    }

    try {
      await apiService.deleteEmployee(employee.id);
      notificationService.showNotification('Employee deleted successfully', 'success');
      loadEmployees();
    } catch (error) {
      console.error('Error deleting employee:', error);
      notificationService.showNotification(
        `Failed to delete employee: ${error.response?.data?.error?.message || error.message}`,
        'error'
      );
    }
  };

  const handleSave = async (formData) => {
    setSaving(true);
    try {
      if (editingEmployee) {
        await apiService.updateEmployee(editingEmployee.id, formData);
        notificationService.showNotification('Employee updated successfully', 'success');
        setShowModal(false);
        setEditingEmployee(null);
      } else {
        // Create new employee - backend will generate API key
        const response = await apiService.createEmployee(formData);
        
        // Backend returns: { data: { ...employee, apiKey: "..." }, message: "..." }
        // The apiService returns response.data.data, so response should have apiKey
        // Check if API key was returned (only on creation)
        if (response && response.apiKey) {
          setGeneratedCredentials({
            name: response.name || formData.name,
            email: response.email || formData.email,
            apiKey: response.apiKey,
          });
          setShowModal(false);
          setShowCredentialsModal(true);
        } else {
          notificationService.showNotification('Employee created successfully', 'success');
          setShowModal(false);
        }
      }
      loadEmployees();
    } catch (error) {
      console.error('Error saving employee:', error);
      notificationService.showNotification(
        `Failed to save employee: ${error.response?.data?.error?.message || error.message}`,
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCopyApiKey = () => {
    if (generatedCredentials?.apiKey) {
      navigator.clipboard.writeText(generatedCredentials.apiKey).then(() => {
        notificationService.showNotification('API key copied to clipboard', 'success');
      }).catch(() => {
        // Fallback for older browsers
        const textArea = document.createElement('textarea');
        textArea.value = generatedCredentials.apiKey;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
        notificationService.showNotification('API key copied to clipboard', 'success');
      });
    }
  };

  const handleCloseCredentialsModal = () => {
    setShowCredentialsModal(false);
    setGeneratedCredentials(null);
  };

  const handleExport = (format) => {
    if (filteredEmployees.length === 0) {
      notificationService.showNotification('No employees to export', 'warning');
      return;
    }

    const exportData = filteredEmployees.map(employee => ({
      'Name': employee.name || '',
      'Email': employee.email || 'N/A',
      'Role': employee.role || 'N/A',
      'Phone': employee.phone || 'N/A',
      'Hourly Rate': employee.hourlyRate ? `$${parseFloat(employee.hourlyRate).toFixed(2)}` : 'N/A',
    }));

    if (format === 'csv') {
      exportService.exportToCsv(exportData, `employees-${Date.now()}.csv`);
    } else if (format === 'json') {
      exportService.exportToJson(exportData, `employees-${Date.now()}.json`);
    }
  };

  const searchFilters = [
    {
      key: 'role',
      label: 'Role',
      type: 'select',
      options: [
        { value: 'admin', label: 'Admin' },
        { value: 'manager', label: 'Manager' },
        { value: 'technician', label: 'Technician' },
        { value: 'employee', label: 'Employee' },
      ],
    },
  ];

  if (loading) {
    return <div className="page-loading">Loading employees...</div>;
  }

  return (
    <div className="employees-page">
      <div className="page-header">
        <h1>Employees</h1>
        <div className="header-actions">
          <button onClick={handleAdd} className="glass-button glass-button-primary">
            + Add Employee
          </button>
          <div className="export-buttons">
            <button onClick={() => handleExport('csv')} className="glass-button glass-button-secondary">
              Export CSV
            </button>
            <button onClick={() => handleExport('json')} className="glass-button glass-button-secondary">
              Export JSON
            </button>
          </div>
        </div>
      </div>

      <AdvancedSearch
        onSearch={handleSearch}
        onFilterChange={setFilters}
        filters={searchFilters}
        placeholder="Search employees by name, email..."
      />

      <div className="employees-grid">
        {filteredEmployees.map((employee) => (
          <div key={employee.id} className="employee-card glass-card">
            <div className="employee-card-header">
              <h3>{employee.name}</h3>
              <div className="employee-actions">
                <button onClick={() => handleEdit(employee)} className="icon-button" title="Edit">
                  ✏️
                </button>
                <button onClick={() => handleDelete(employee)} className="icon-button" title="Delete">
                  🗑️
                </button>
              </div>
            </div>
            <div className="employee-info">
              <p><strong>Email:</strong> {employee.email}</p>
              <p><strong>Role:</strong> <span className={`role-badge role-${employee.role}`}>{employee.role}</span></p>
              <p><strong>Phone:</strong> {employee.phone || 'N/A'}</p>
              {employee.hourlyRate && (
                <p><strong>Hourly Rate:</strong> ${employee.hourlyRate}</p>
              )}
              {employee.apiKey && (
                <div className="api-key-info">
                  <p><strong>API Key:</strong> 
                    <span className={employee.apiKey.isActive ? 'api-key-active' : 'api-key-inactive'}>
                      {employee.apiKey.isActive ? ' ✓ Active' : ' ✗ Inactive'}
                    </span>
                  </p>
                  {employee.apiKey.lastUsedAt && (
                    <p className="api-key-meta">
                      <small>Last used: {new Date(employee.apiKey.lastUsedAt).toLocaleDateString()}</small>
                    </p>
                  )}
                  {employee.apiKey && (
                    <p className="api-key-note">
                      <small>⚠️ API key is only shown when employee is created</small>
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setEditingEmployee(null);
        }}
        title={editingEmployee ? 'Edit Employee' : 'Add New Employee'}
        size="medium"
      >
        <EmployeeForm
          employee={editingEmployee}
          onSave={handleSave}
          onCancel={() => {
            setShowModal(false);
            setEditingEmployee(null);
          }}
          loading={saving}
        />
      </Modal>

      <Modal
        isOpen={showCredentialsModal}
        onClose={handleCloseCredentialsModal}
        title="Employee Credentials Generated"
        size="medium"
      >
        <CredentialsDisplay
          credentials={generatedCredentials}
          onCopy={handleCopyApiKey}
          onClose={handleCloseCredentialsModal}
        />
      </Modal>
    </div>
  );
}

function EmployeeForm({ employee, onSave, onCancel, loading }) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'employee',
    hourlyRate: '',
  });

  useEffect(() => {
    if (employee) {
      setFormData({
        name: employee.name || '',
        email: employee.email || '',
        phone: employee.phone || '',
        role: employee.role || 'employee',
        hourlyRate: employee.hourlyRate ? parseFloat(employee.hourlyRate).toFixed(2) : '',
      });
    }
  }, [employee]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const submitData = {
      ...formData,
      hourlyRate: formData.hourlyRate ? parseFloat(formData.hourlyRate) : null,
    };
    onSave(submitData);
  };

  return (
    <form onSubmit={handleSubmit} className="employee-form">
      <div className="form-row">
        <div className="form-group">
          <label>Name *</label>
          <input
            type="text"
            name="name"
            value={formData.name}
            onChange={handleChange}
            required
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Email *</label>
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            required
          />
        </div>
        <div className="form-group">
          <label>Phone</label>
          <input
            type="tel"
            name="phone"
            value={formData.phone}
            onChange={handleChange}
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Role *</label>
          <select name="role" value={formData.role} onChange={handleChange} required>
            <option value="employee">Employee</option>
            <option value="technician">Technician</option>
            <option value="manager">Manager</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        <div className="form-group">
          <label>Hourly Rate</label>
          <input
            type="number"
            step="0.01"
            name="hourlyRate"
            value={formData.hourlyRate}
            onChange={handleChange}
          />
        </div>
      </div>

      <div className="form-actions">
        <button type="button" onClick={onCancel} className="glass-button glass-button-secondary" disabled={loading}>
          Cancel
        </button>
        <button type="submit" className="glass-button glass-button-primary" disabled={loading}>
          {loading ? 'Saving...' : employee ? 'Update Employee' : 'Create Employee'}
        </button>
      </div>
    </form>
  );
}

function CredentialsDisplay({ credentials, onCopy, onClose }) {
  if (!credentials) return null;

  return (
    <div className="credentials-display">
      <div className="credentials-warning">
        <p>⚠️ <strong>Important:</strong> Save these credentials now. The API key will not be shown again.</p>
      </div>

      <div className="credentials-info">
        <div className="credential-item">
          <label>Employee Name:</label>
          <span>{credentials.name}</span>
        </div>
        <div className="credential-item">
          <label>Email:</label>
          <span>{credentials.email}</span>
        </div>
        <div className="credential-item">
          <label>API Key (Login Credential):</label>
          <div className="api-key-display">
            <code className="api-key-value">{credentials.apiKey}</code>
            <button onClick={onCopy} className="copy-button" title="Copy API Key">
              📋 Copy
            </button>
          </div>
        </div>
      </div>

      <div className="credentials-instructions">
        <h4>How to use these credentials:</h4>
        <ol>
          <li>Share the API key with the employee securely</li>
          <li>They can use it to log into the admin app</li>
          <li>The API key should be entered in the "API Key" field on the login page</li>
          <li>Make sure to save this information - it cannot be retrieved later</li>
        </ol>
      </div>

      <div className="form-actions">
        <button onClick={onClose} className="glass-button glass-button-primary">
          I've Saved the Credentials
        </button>
      </div>
    </div>
  );
}

export default EmployeesPage;




