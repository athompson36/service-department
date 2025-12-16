/**
 * Materials/Parts Page
 * View and manage all parts and materials
 */

import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import { exportService } from '../services/exportService';
import { notificationService } from '../services/notificationService';
import Modal from '../components/Modal';
import AdvancedSearch from '../components/AdvancedSearch';
import './MaterialsPage.css';

function MaterialsPage({ apiKey }) {
  const [parts, setParts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingPart, setEditingPart] = useState(null);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({});

  useEffect(() => {
    apiService.setApiKey(apiKey);
    loadParts();
  }, [apiKey]);

  const loadParts = async () => {
    try {
      const data = await apiService.getParts();
      setParts(data || []);
      setLoading(false);
    } catch (error) {
      console.error('Error loading parts:', error);
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingPart(null);
    setShowModal(true);
  };

  const handleEdit = (part) => {
    setEditingPart(part);
    setShowModal(true);
  };

  const handleDelete = async (part) => {
    if (!window.confirm(`Are you sure you want to delete ${part.name}?`)) {
      return;
    }

    try {
      await apiService.deletePart(part.id);
      notificationService.showNotification('Part deleted successfully', 'success');
      loadParts();
    } catch (error) {
      console.error('Error deleting part:', error);
      notificationService.showNotification(
        `Failed to delete part: ${error.response?.data?.error?.message || error.message}`,
        'error'
      );
    }
  };

  const handleSave = async (formData) => {
    setSaving(true);
    try {
      if (editingPart) {
        await apiService.updatePart(editingPart.id, formData);
        notificationService.showNotification('Part updated successfully', 'success');
      } else {
        await apiService.createPart(formData);
        notificationService.showNotification('Part created successfully', 'success');
      }
      setShowModal(false);
      setEditingPart(null);
      loadParts();
    } catch (error) {
      console.error('Error saving part:', error);
      notificationService.showNotification(
        `Failed to save part: ${error.response?.data?.error?.message || error.message}`,
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const filteredParts = parts.filter(part => {
    const matchesSearch = !searchTerm ||
      part.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      part.partNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      part.category?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesCategory = !filters.category || part.category === filters.category;
    
    return matchesSearch && matchesCategory;
  });

  const handleExport = (format) => {
    if (filteredParts.length === 0) {
      notificationService.showNotification('No parts to export', 'warning');
      return;
    }

    const exportData = filteredParts.map(part => ({
      'Name': part.name || '',
      'Part Number': part.partNumber || '',
      'Category': part.category || '',
      'Unit': part.defaultUnit || '',
      'Cost': part.cost ? `$${parseFloat(part.cost).toFixed(2)}` : 'N/A',
      'Price': part.price ? `$${parseFloat(part.price).toFixed(2)}` : 'N/A',
    }));

    if (format === 'csv') {
      exportService.exportToCsv(exportData, `parts-${Date.now()}.csv`);
    } else if (format === 'json') {
      exportService.exportToJson(exportData, `parts-${Date.now()}.json`);
    }
  };

  if (loading) {
    return <div className="page-loading">Loading parts...</div>;
  }

  return (
    <div className="materials-page">
      <div className="page-header">
        <h1>Materials & Parts</h1>
        <div className="header-actions">
          <button onClick={handleAdd} className="glass-button glass-button-primary">
            + Add Part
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
        fields={[
          { key: 'category', label: 'Category', type: 'text' },
        ]}
        onSearch={({ searchTerm: term, filters: newFilters }) => {
          setSearchTerm(term);
          setFilters(newFilters);
        }}
        initialFilters={filters}
      />

      <div className="parts-table-container glass-card">
        <table className="parts-table">
          <thead>
            <tr>
              <th>Part Number</th>
              <th>Name</th>
              <th>Category</th>
              <th>Unit</th>
              <th>Cost</th>
              <th>Price</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredParts.map((part) => (
              <tr key={part.id}>
                <td>{part.partNumber || 'N/A'}</td>
                <td>{part.name}</td>
                <td>{part.category || 'N/A'}</td>
                <td>{part.defaultUnit || 'N/A'}</td>
                <td>{part.cost ? `$${parseFloat(part.cost).toFixed(2)}` : 'N/A'}</td>
                <td>{part.price ? `$${parseFloat(part.price).toFixed(2)}` : 'N/A'}</td>
                <td>
                  <div className="table-actions">
                    <button onClick={() => handleEdit(part)} className="icon-button" title="Edit">
                      ✏️
                    </button>
                    <button onClick={() => handleDelete(part)} className="icon-button" title="Delete">
                      🗑️
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setEditingPart(null);
        }}
        title={editingPart ? 'Edit Part' : 'Add New Part'}
        size="medium"
      >
        <PartForm
          part={editingPart}
          onSave={handleSave}
          onCancel={() => {
            setShowModal(false);
            setEditingPart(null);
          }}
          loading={saving}
        />
      </Modal>
    </div>
  );
}

function PartForm({ part, onSave, onCancel, loading }) {
  const [formData, setFormData] = useState({
    name: '',
    partNumber: '',
    category: '',
    defaultUnit: '',
    cost: '',
    price: '',
    description: '',
  });

  useEffect(() => {
    if (part) {
      setFormData({
        name: part.name || '',
        partNumber: part.partNumber || '',
        category: part.category || '',
        defaultUnit: part.defaultUnit || '',
        cost: part.cost ? parseFloat(part.cost).toFixed(2) : '',
        price: part.price ? parseFloat(part.price).toFixed(2) : '',
        description: part.description || '',
      });
    }
  }, [part]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const submitData = {
      ...formData,
      cost: formData.cost ? parseFloat(formData.cost) : null,
      price: formData.price ? parseFloat(formData.price) : null,
    };
    onSave(submitData);
  };

  return (
    <form onSubmit={handleSubmit} className="part-form">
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
        <div className="form-group">
          <label>Part Number</label>
          <input
            type="text"
            name="partNumber"
            value={formData.partNumber}
            onChange={handleChange}
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Category</label>
          <input
            type="text"
            name="category"
            value={formData.category}
            onChange={handleChange}
          />
        </div>
        <div className="form-group">
          <label>Unit</label>
          <select name="defaultUnit" value={formData.defaultUnit} onChange={handleChange}>
            <option value="">Select Unit</option>
            <option value="each">Each</option>
            <option value="ft">Foot</option>
            <option value="sqft">Square Foot</option>
            <option value="lb">Pound</option>
            <option value="gal">Gallon</option>
          </select>
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Cost</label>
          <input
            type="number"
            step="0.01"
            name="cost"
            value={formData.cost}
            onChange={handleChange}
          />
        </div>
        <div className="form-group">
          <label>Price</label>
          <input
            type="number"
            step="0.01"
            name="price"
            value={formData.price}
            onChange={handleChange}
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Description</label>
          <textarea
            name="description"
            value={formData.description}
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
          {loading ? 'Saving...' : part ? 'Update Part' : 'Create Part'}
        </button>
      </div>
    </form>
  );
}

export default MaterialsPage;


