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
import './CustomersPage.css';

const log = logger.withContext('CustomersPage');

function CustomersPage({ apiKey }) {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({});
  const [showModal, setShowModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiService.setApiKey(apiKey);
    loadCustomers();
  }, [apiKey]);

  const loadCustomers = async () => {
    try {
      const data = await apiService.getCustomers();
      setCustomers(data || []);
      setLoading(false);
    } catch (error) {
      log.error('Error loading customers', error);
      handleApiError(error, 'Loading customers');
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

  const handleExport = (format) => {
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
  };

  if (loading) {
    return <div className="page-loading">Loading customers...</div>;
  }

  return (
    <div className="customers-page">
      <div className="page-header">
        <h1>Customers</h1>
        <div className="header-actions">
          <button onClick={handleAdd} className="glass-button glass-button-primary">
            + Add Customer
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
        filters={[]}
        placeholder="Search customers by name, email, phone..."
      />

      <div className="customers-grid">
        {filteredCustomers.map((customer) => (
          <div key={customer.id} className="customer-card glass-card">
            <div className="customer-card-header">
              <h3>{customer.name}</h3>
              <div className="customer-actions">
                <button 
                  onClick={() => handleEdit(customer)} 
                  className="icon-button"
                  title="Edit customer"
                >
                  ✏️
                </button>
                <button 
                  onClick={() => handleDelete(customer)} 
                  className="icon-button"
                  title="Delete customer"
                >
                  🗑️
                </button>
              </div>
            </div>
            <div className="customer-info">
              {customer.primaryEmail && (
                <p><strong>Email:</strong> {customer.primaryEmail}</p>
              )}
              {customer.phone && (
                <p><strong>Phone:</strong> {customer.phone}</p>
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




