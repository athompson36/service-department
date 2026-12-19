/**
 * Customer Form Component
 * Accessible form for creating and editing customer records
 */

import React, { useState, useEffect } from 'react';
import { validateRequired, validateEmail, validatePhone, validateForm } from '../utils/validation';
import './CustomerForm.css';

const EMPTY_FORM = {
  name: '',
  phone: '',
  primaryEmail: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  zipCode: '',
  notes: '',
};

function CustomerForm({ customer, onSave, onCancel, loading = false }) {
  const [formData, setFormData] = useState(EMPTY_FORM);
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
    } else {
      setFormData(EMPTY_FORM);
    }
    setErrors({});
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
        (v) => (!v || validateEmail(v).valid ? { valid: true } : validateEmail(v)),
      ],
      phone: [
        (v) => (!v || validatePhone(v).valid ? { valid: true } : validatePhone(v)),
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
    <form onSubmit={handleSubmit} className="customer-form" data-testid="customer-form">
      <div className="form-row">
        <div className="form-group">
          <label htmlFor="customer-name">Name *</label>
          <input
            id="customer-name"
            type="text"
            name="name"
            data-testid="customer-name-input"
            value={formData.name}
            onChange={handleChange}
            className={errors.name ? 'error' : ''}
            required
          />
          {errors.name && <span className="field-error" role="alert">{errors.name}</span>}
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="customer-email">Email</label>
          <input
            id="customer-email"
            type="email"
            name="primaryEmail"
            data-testid="customer-email-input"
            value={formData.primaryEmail}
            onChange={handleChange}
            className={errors.primaryEmail ? 'error' : ''}
          />
          {errors.primaryEmail && <span className="field-error" role="alert">{errors.primaryEmail}</span>}
        </div>
        <div className="form-group">
          <label htmlFor="customer-phone">Phone</label>
          <input
            id="customer-phone"
            type="tel"
            name="phone"
            data-testid="customer-phone-input"
            value={formData.phone}
            onChange={handleChange}
            className={errors.phone ? 'error' : ''}
          />
          {errors.phone && <span className="field-error" role="alert">{errors.phone}</span>}
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="customer-address1">Address Line 1</label>
          <input
            id="customer-address1"
            type="text"
            name="addressLine1"
            data-testid="customer-address-input"
            value={formData.addressLine1}
            onChange={handleChange}
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="customer-address2">Address Line 2</label>
          <input
            id="customer-address2"
            type="text"
            name="addressLine2"
            value={formData.addressLine2}
            onChange={handleChange}
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="customer-city">City</label>
          <input
            id="customer-city"
            type="text"
            name="city"
            data-testid="customer-city-input"
            value={formData.city}
            onChange={handleChange}
          />
        </div>
        <div className="form-group">
          <label htmlFor="customer-state">State</label>
          <input
            id="customer-state"
            type="text"
            name="state"
            data-testid="customer-state-input"
            value={formData.state}
            onChange={handleChange}
            maxLength={2}
            placeholder="CA"
          />
        </div>
        <div className="form-group">
          <label htmlFor="customer-zip">Zip Code</label>
          <input
            id="customer-zip"
            type="text"
            name="zipCode"
            data-testid="customer-postal-code-input"
            value={formData.zipCode}
            onChange={handleChange}
            maxLength={10}
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="customer-notes">Notes</label>
          <textarea
            id="customer-notes"
            name="notes"
            value={formData.notes}
            onChange={handleChange}
            rows={4}
          />
        </div>
      </div>

      <div className="form-actions">
        <button
          type="button"
          onClick={onCancel}
          className="glass-button glass-button-secondary"
          disabled={loading}
        >
          Cancel
        </button>
        <button
          type="submit"
          data-testid="save-customer-button"
          className="glass-button glass-button-primary"
          disabled={loading}
        >
          {loading ? 'Saving...' : customer ? 'Update Customer' : 'Create Customer'}
        </button>
      </div>
    </form>
  );
}

export default CustomerForm;
