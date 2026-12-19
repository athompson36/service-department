/**
 * Employees Page
 * View and manage all employees
 */

import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import { exportService } from '../services/exportService';
import { notificationService } from '../services/notificationService';
import { handleApiError } from '../services/errorHandler';
import { validateRequired, validateEmail, validatePhone, validateNumber, validateForm } from '../utils/validation';
import logger from '../services/logger';
import AdvancedSearch from '../components/AdvancedSearch';
import Modal from '../components/Modal';
import './EmployeesPage.css';

const log = logger.withContext('EmployeesPage');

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
  const [showPayrollModal, setShowPayrollModal] = useState(false);
  const [selectedEmployeeForPayroll, setSelectedEmployeeForPayroll] = useState(null);
  const [loadingPayroll, setLoadingPayroll] = useState(false);
  const [payrollHistory, setPayrollHistory] = useState([]);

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
      log.error('Error loading employees', error);
      handleApiError(error, 'Loading employees');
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
      log.error('Error loading employee', error);
      handleApiError(error, 'Loading employee details');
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
      log.error('Error deleting employee', error);
      handleApiError(error, 'Deleting employee');
    }
  };

  const handleViewPayroll = async (employee) => {
    try {
      setSelectedEmployeeForPayroll(employee);
      setLoadingPayroll(true);
      const history = await apiService.getEmployeePayrollHistory(employee.id);
      const entries = Array.isArray(history) ? history : (history?.entries || history?.data || []);
      setPayrollHistory(Array.isArray(entries) ? entries : []);
      setShowPayrollModal(true);
    } catch (error) {
      log.error('Error loading payroll history', error);
      handleApiError(error, 'Loading payroll history');
    } finally {
      setLoadingPayroll(false);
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
      log.error('Error saving employee', error);
      handleApiError(error, 'Saving employee');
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
                <button onClick={() => handleViewPayroll(employee)} className="icon-button" title="View Payroll History">
                  💰
                </button>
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

      <Modal
        isOpen={showPayrollModal}
        onClose={() => {
          setShowPayrollModal(false);
          setSelectedEmployeeForPayroll(null);
          setPayrollHistory([]);
        }}
        title={`Payroll History - ${selectedEmployeeForPayroll?.name || ''}`}
        size="large"
      >
        {loadingPayroll ? (
          <div className="page-loading">Loading payroll history...</div>
        ) : payrollHistory.length === 0 ? (
          <div className="empty-state">
            <p>No payroll history found for this employee.</p>
          </div>
        ) : (
          <div className="payroll-history">
            <table className="glass-table">
              <thead>
                <tr>
                  <th>Pay Period</th>
                  <th>Pay Date</th>
                  <th>Hours</th>
                  <th>Gross Pay</th>
                  <th>Taxes</th>
                  <th>Deductions</th>
                  <th>Net Pay</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {payrollHistory.map((entry) => (
                  <tr key={entry.id}>
                    <td>
                      {entry.payrollRun?.runNumber || 'N/A'}
                    </td>
                    <td>
                      {entry.payrollRun?.payDate 
                        ? new Date(entry.payrollRun.payDate).toLocaleDateString()
                        : 'N/A'}
                    </td>
                    <td>
                      {parseFloat(entry.regularHours || 0).toFixed(2)} / {parseFloat(entry.overtimeHours || 0).toFixed(2)} OT
                    </td>
                    <td>${parseFloat(entry.grossPay || 0).toFixed(2)}</td>
                    <td>${parseFloat(entry.totalTaxes || 0).toFixed(2)}</td>
                    <td>${parseFloat(entry.totalDeductions || 0).toFixed(2)}</td>
                    <td>${parseFloat(entry.netPay || 0).toFixed(2)}</td>
                    <td>
                      <span className={`status-badge badge-${entry.paymentStatus || 'pending'}`}>
                        {entry.paymentStatus || 'Pending'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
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

  const [errors, setErrors] = useState({});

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
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: null }));
    }
  };

  const validate = () => {
    const schema = {
      name: [(v) => validateRequired(v, 'Name')],
      email: [(v) => validateRequired(v, 'Email'), (v) => validateEmail(v)],
      phone: [
        (v) => !v || validatePhone(v).valid ? { valid: true } : validatePhone(v),
      ],
      hourlyRate: [
        (v) => !v || validateNumber(v, { min: 0, required: false }).valid 
          ? { valid: true } 
          : validateNumber(v, { min: 0, required: false }),
      ],
    };
    
    const result = validateForm(formData, schema);
    setErrors(result.errors);
    return result.valid;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validate()) {
      const submitData = {
        ...formData,
        hourlyRate: formData.hourlyRate ? parseFloat(formData.hourlyRate) : null,
      };
      onSave(submitData);
    }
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
            className={errors.email ? 'error' : ''}
          />
          {errors.email && <span className="error-message">{errors.email}</span>}
        </div>
        <div className="form-group">
          <label>Phone</label>
          <input
            type="tel"
            name="phone"
            value={formData.phone}
            onChange={handleChange}
            className={errors.phone ? 'error' : ''}
          />
          {errors.phone && <span className="error-message">{errors.phone}</span>}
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
            min="0"
            className={errors.hourlyRate ? 'error' : ''}
          />
          {errors.hourlyRate && <span className="error-message">{errors.hourlyRate}</span>}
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




