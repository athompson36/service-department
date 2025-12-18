/**
 * Customer Form Component
 * Reusable form for creating and editing customer records
 * 
 * @component
 * @param {Object} [customer] - Existing customer object to edit (if provided, form is in edit mode)
 * @param {Function} onSave - Callback when form is submitted with valid data
 * @param {Function} onCancel - Callback when cancel button is clicked
 * @param {boolean} [loading=false] - Whether form is in loading state (disables submit)
 * @returns {React.ReactElement} Customer form component
 * 
 * @example
 * <CustomerForm
 *   customer={selectedCustomer}
 *   onSave={(data) => handleSave(data)}
 *   onCancel={() => setShowForm(false)}
 *   loading={saving}
 * />
 */

import React, { useState, useEffect } from 'react';
import { validateRequired, validateEmail, validatePhone, validateForm } from '../utils/validation';
import './CustomerForm.css';

function CustomerForm({ customer, onSave, onCancel, loading = false }) {
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    primaryEmail: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    zipCode: '',
    notes: '',
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (customer) {
      setFormData({
        name: customer.name || '',
        phone: customer.phone || '',
        primaryEmail: customer.primaryEmail || '',
        addressLine1: customer.addressLine1 || '',
        addressLine2: customer.addressLine2 || '',
        city: customer.city || '',
        state: customer.state || '',
        zipCode: customer.zipCode || '',
        notes: customer.notes || '',
      });
    }
  }, [customer]);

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
      primaryEmail: [
        (v) => !v || validateEmail(v).valid ? { valid: true } : validateEmail(v),
      ],
      phone: [
        (v) => !v || validatePhone(v).valid ? { valid: true } : validatePhone(v),
      ],
    };
    
    const result = validateForm(formData, schema);
    setErrors(result.errors);
    return result.valid;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validate()) {
      onSave(formData);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="customer-form">
      <div className="form-row">
        <div className="form-group">
          <label>Name *</label>
          <input
            type="text"
            name="name"
            value={formData.name}
            onChange={handleChange}
            className={errors.name ? 'error' : ''}
            required
          />
          {errors.name && <span className="error-message">{errors.name}</span>}
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Email</label>
          <input
            type="email"
            name="primaryEmail"
            value={formData.primaryEmail}
            onChange={handleChange}
            className={errors.primaryEmail ? 'error' : ''}
          />
          {errors.primaryEmail && <span className="error-message">{errors.primaryEmail}</span>}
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
          <label>Address Line 1</label>
          <input
            type="text"
            name="addressLine1"
            value={formData.addressLine1}
            onChange={handleChange}
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Address Line 2</label>
          <input
            type="text"
            name="addressLine2"
            value={formData.addressLine2}
            onChange={handleChange}
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>City</label>
          <input
            type="text"
            name="city"
            value={formData.city}
            onChange={handleChange}
          />
        </div>
        <div className="form-group">
          <label>State</label>
          <input
            type="text"
            name="state"
            value={formData.state}
            onChange={handleChange}
            maxLength={2}
            placeholder="CA"
          />
        </div>
        <div className="form-group">
          <label>Zip Code</label>
          <input
            type="text"
            name="zipCode"
            value={formData.zipCode}
            onChange={handleChange}
            maxLength={10}
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Notes</label>
          <textarea
            name="notes"
            value={formData.notes}
            onChange={handleChange}
            rows={4}
          />
        </div>
      </div>

      <div className="form-actions">
        <button type="button" onClick={onCancel} className="glass-button glass-button-secondary" disabled={loading}>
          Cancel
        </button>
        <button type="submit" className="glass-button glass-button-primary" disabled={loading}>
          {loading ? 'Saving...' : customer ? 'Update Customer' : 'Create Customer'}
        </button>
      </div>
    </form>
  );
}

export default CustomerForm;






