/**
 * Customers Page
 * View and manage all customers
 */

import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import './CustomersPage.css';

function CustomersPage({ apiKey }) {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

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
      console.error('Error loading customers:', error);
      setLoading(false);
    }
  };

  const filteredCustomers = customers.filter(customer =>
    customer.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    customer.primaryEmail?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    customer.phone?.includes(searchTerm)
  );

  if (loading) {
    return <div className="page-loading">Loading customers...</div>;
  }

  return (
    <div className="customers-page">
      <div className="page-header">
        <h1>Customers</h1>
        <div className="search-box">
          <input
            type="text"
            placeholder="Search customers..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="customers-grid">
        {filteredCustomers.map((customer) => (
          <div key={customer.id} className="customer-card">
            <h3>{customer.name}</h3>
            <div className="customer-info">
              <p><strong>Email:</strong> {customer.primaryEmail || 'N/A'}</p>
              <p><strong>Phone:</strong> {customer.phone || 'N/A'}</p>
              <p><strong>Address:</strong> {customer.addressLine1 || 'N/A'}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default CustomersPage;

