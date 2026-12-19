/**
 * Customers Page
 * View and manage all customer records with CRUD operations
 * 
 * @component
 * @param {string} apiKey - API key for backend authentication
 * @returns {React.ReactElement} Customers page component
 * 
 * Features:
 * - List all customers with search and filtering
 * - Create new customers
 * - Edit existing customers
 * - Delete customers
 * - Export customer data (CSV/JSON)
 */

import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import { exportService } from '../services/exportService';
import { notificationService } from '../services/notificationService';
import { handleApiError } from '../services/errorHandler';
import logger from '../services/logger';
import AdvancedSearch from '../components/AdvancedSearch';
import Modal from '../components/Modal';
import CustomerForm from '../components/CustomerForm';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import BulkActionsBar from '../components/BulkActionsBar';
import './CustomersPage.css';

const log = logger.withContext('CustomersPage');

function CustomersPage({ apiKey }) {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({});
  const [showModal, setShowModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [saving, setSaving] = useState(false);
  const [selectedCustomers, setSelectedCustomers] = useState(new Set());
  const [bulkOperationLoading, setBulkOperationLoading] = useState(false);

  useEffect(() => {
    apiService.setApiKey(apiKey);
    loadCustomers();
  }, [apiKey]);

  const loadCustomers = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await apiService.getCustomers();
      // Handle paginated response
      const data = response?.data || response || [];
      setCustomers(Array.isArray(data) ? data : []);
      setSelectedCustomers(new Set()); // Clear selections on reload
    } catch (err) {
      log.error('Error loading customers', err);
      setError(err);
      handleApiError(err, 'Loading customers');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (term, activeFilters) => {
    setSearchTerm(term);
    setFilters(activeFilters);
  };

  const filteredCustomers = customers.filter(customer => {
    const matchesSearch = !searchTerm ||
      customer.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      customer.primaryEmail?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      customer.phone?.includes(searchTerm);
    
    return matchesSearch;
  });

  const handleAdd = () => {
    setEditingCustomer(null);
    setShowModal(true);
  };

  const handleEdit = (customer) => {
    setEditingCustomer(customer);
    setShowModal(true);
  };

  const handleDelete = async (customer) => {
    if (!window.confirm(`Are you sure you want to delete ${customer.name}?`)) {
      return;
    }

    try {
      await apiService.deleteCustomer(customer.id);
      notificationService.showNotification('Customer deleted successfully', 'success');
      loadCustomers();
    } catch (error) {
      log.error('Error deleting customer', error);
      handleApiError(error, 'Deleting customer');
    }
  };

  const handleSave = async (formData) => {
    setSaving(true);
    try {
      if (editingCustomer) {
        await apiService.updateCustomer(editingCustomer.id, formData);
        notificationService.showNotification('Customer updated successfully', 'success');
      } else {
        await apiService.createCustomer(formData);
        notificationService.showNotification('Customer created successfully', 'success');
      }
      setShowModal(false);
      setEditingCustomer(null);
      loadCustomers();
    } catch (error) {
      log.error('Error saving customer', error);
      handleApiError(error, 'Saving customer');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async (format) => {
    try {
      // Use backend export endpoint if available, otherwise fallback to client-side
      const blob = await apiService.exportCustomers(format, { search: searchTerm, ...filters });
      
      // Create download link
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `customers-${new Date().toISOString().split('T')[0]}.${format === 'excel' ? 'xlsx' : format}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      notificationService.showNotification(`Customers exported to ${format.toUpperCase()}`, 'success');
    } catch (err) {
      log.error('Error exporting customers', err);
      // Fallback to client-side export
      if (filteredCustomers.length === 0) {
        notificationService.showNotification('No customers to export', 'warning');
        return;
      }

      const exportData = filteredCustomers.map(customer => ({
        'Name': customer.name || '',
        'Email': customer.primaryEmail || 'N/A',
        'Phone': customer.phone || 'N/A',
        'Address': customer.addressLine1 || 'N/A',
        'City': customer.city || 'N/A',
        'State': customer.state || 'N/A',
        'Zip': customer.zipCode || 'N/A',
      }));

      if (format === 'csv') {
        exportService.exportToCsv(exportData, `customers-${Date.now()}.csv`);
        notificationService.showNotification('Customers exported to CSV', 'success');
      } else if (format === 'json') {
        exportService.exportToJson(exportData, `customers-${Date.now()}.json`);
        notificationService.showNotification('Customers exported to JSON', 'success');
      }
    }
  };

  // Bulk operations
  const handleSelectCustomer = (customerId) => {
    const newSelected = new Set(selectedCustomers);
    if (newSelected.has(customerId)) {
      newSelected.delete(customerId);
    } else {
      newSelected.add(customerId);
    }
    setSelectedCustomers(newSelected);
  };

  const handleSelectAll = () => {
    if (selectedCustomers.size === filteredCustomers.length) {
      setSelectedCustomers(new Set());
    } else {
      setSelectedCustomers(new Set(filteredCustomers.map(c => c.id)));
    }
  };

  const handleBulkDelete = async () => {
    if (selectedCustomers.size === 0) return;
    
    if (!window.confirm(`Are you sure you want to delete ${selectedCustomers.size} customer(s)?`)) {
      return;
    }

    try {
      setBulkOperationLoading(true);
      const ids = Array.from(selectedCustomers);
      await apiService.bulkDeleteCustomers(ids);
      notificationService.showNotification(`${ids.length} customer(s) deleted successfully`, 'success');
      setSelectedCustomers(new Set());
      loadCustomers();
    } catch (err) {
      log.error('Error bulk deleting customers', err);
      handleApiError(err, 'Bulk deleting customers');
    } finally {
      setBulkOperationLoading(false);
    }
  };

  const handleBulkExport = () => {
    if (selectedCustomers.size === 0) {
      notificationService.showNotification('Please select customers to export', 'warning');
      return;
    }

    const selectedData = filteredCustomers.filter(c => selectedCustomers.has(c.id));
    const exportData = selectedData.map(customer => ({
      'Name': customer.name || '',
      'Email': customer.primaryEmail || 'N/A',
      'Phone': customer.phone || 'N/A',
    }));

    exportService.exportToCsv(exportData, `customers-selected-${Date.now()}.csv`);
    notificationService.showNotification(`${selectedData.length} customer(s) exported`, 'success');
  };

  if (loading) {
    return <LoadingState message="Loading customers..." />;
  }

  if (error) {
    return <ErrorState error={error} onRetry={loadCustomers} />;
  }

  return (
    <div className="customers-page">
      <div className="page-header">
        <h1>Customers</h1>
        <div className="header-actions">
          <button
            onClick={handleAdd}
            className="glass-button glass-button-primary"
            data-testid="create-customer-button"
            data-action="create"
          >
            + Add Customer
          </button>
          <div className="export-buttons">
            <button onClick={() => handleExport('csv')} className="glass-button glass-button-secondary">
              📥 Export CSV
            </button>
            <button onClick={() => handleExport('json')} className="glass-button glass-button-secondary">
              📥 Export JSON
            </button>
            <button onClick={() => handleExport('excel')} className="glass-button glass-button-secondary">
              📥 Export Excel
            </button>
          </div>
        </div>
      </div>

      <AdvancedSearch
        onSearch={handleSearch}
        onFilterChange={setFilters}
        filters={[]}
        searchTestId="customer-search-input"
        placeholder="Search customers by name, email, phone..."
      />

      {selectedCustomers.size > 0 && (
        <BulkActionsBar
          selectedCount={selectedCustomers.size}
          totalCount={filteredCustomers.length}
          onSelectAll={handleSelectAll}
          onDeselectAll={() => setSelectedCustomers(new Set())}
          onBulkDelete={handleBulkDelete}
          onBulkExport={handleBulkExport}
          isAllSelected={selectedCustomers.size === filteredCustomers.length}
          isIndeterminate={selectedCustomers.size > 0 && selectedCustomers.size < filteredCustomers.length}
        />
      )}

      {filteredCustomers.length === 0 ? (
        <EmptyState
          icon="👥"
          title="No customers found"
          message={searchTerm || Object.keys(filters).length > 0 
            ? "Try adjusting your search or filters" 
            : "Get started by adding your first customer"}
          actionLabel="+ Add Customer"
          onAction={handleAdd}
        />
      ) : (
        <div className="customers-grid">
          {filteredCustomers.map((customer) => (
            <div
              key={customer.id}
              className="customer-card glass-card"
              data-testid={`customer-card-${customer.id}`}
              data-customer-id={customer.id}
            >
              <div className="customer-card-header">
                <label className="customer-checkbox">
                  <input
                    type="checkbox"
                    aria-label={`Select ${customer.name}`}
                    checked={selectedCustomers.has(customer.id)}
                    onChange={() => handleSelectCustomer(customer.id)}
                    onClick={(e) => e.stopPropagation()}
                  />
                </label>
                <h3 data-testid="customer-name">{customer.name}</h3>
                <div className="customer-actions">
                  <button
                    type="button"
                    onClick={() => handleEdit(customer)}
                    className="icon-button"
                    data-testid="edit-customer-button"
                    aria-label={`Edit ${customer.name}`}
                    title="Edit customer"
                  >
                    ✏️
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(customer)}
                    className="icon-button"
                    data-testid="delete-customer-button"
                    aria-label={`Delete ${customer.name}`}
                    title="Delete customer"
                  >
                    🗑️
                  </button>
                </div>
              </div>
              <div className="customer-info">
                {customer.primaryEmail && (
                  <p data-testid="customer-email"><strong>Email:</strong> {customer.primaryEmail}</p>
                )}
                {customer.phone && (
                  <p data-testid="customer-phone"><strong>Phone:</strong> {customer.phone}</p>
                )}
                {customer.addressLine1 && (
                  <p><strong>Address:</strong> {customer.addressLine1}</p>
                )}
                {customer._count?.jobs > 0 && (
                  <p><strong>Jobs:</strong> {customer._count.jobs}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setEditingCustomer(null);
        }}
        title={editingCustomer ? 'Edit Customer' : 'Add New Customer'}
        size="medium"
      >
        <CustomerForm
          customer={editingCustomer}
          onSave={handleSave}
          onCancel={() => {
            setShowModal(false);
            setEditingCustomer(null);
          }}
          loading={saving}
        />
      </Modal>
    </div>
  );
}

export default CustomersPage;




