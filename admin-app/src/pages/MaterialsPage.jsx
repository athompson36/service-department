/**
 * Materials/Parts Page
 * View and manage all parts and materials
 */

import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import { exportService } from '../services/exportService';
import { notificationService } from '../services/notificationService';
import { handleApiError } from '../services/errorHandler';
import logger from '../services/logger';
import Modal from '../components/Modal';
import AdvancedSearch from '../components/AdvancedSearch';
import './MaterialsPage.css';

const log = logger.withContext('MaterialsPage');

function MaterialsPage({ apiKey }) {
  const [parts, setParts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingPart, setEditingPart] = useState(null);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({});
  const [importing, setImporting] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showImportConfirm, setShowImportConfirm] = useState(false);
  const [pendingFile, setPendingFile] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [uploadStatus, setUploadStatus] = useState('uploading');

  useEffect(() => {
    apiService.setApiKey(apiKey);
    loadParts();
  }, [apiKey]);

  const loadParts = async () => {
    try {
      setLoading(true);
      log.debug('Loading parts');
      
      const data = await apiService.getParts();
      log.debug('Received data, type:', typeof data, 'Is array:', Array.isArray(data));
      
      // Ensure data is an array
      const partsArray = Array.isArray(data) ? data : (data?.data && Array.isArray(data.data) ? data.data : []);
      log.debug('Setting parts array with length:', partsArray.length);
      setParts(partsArray);
    } catch (error) {
      handleApiError(error, 'Loading parts');
      setParts([]);
    } finally {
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
      log.error('Error deleting part', error);
      handleApiError(error, 'Deleting part');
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
      log.error('Error saving part', error);
      handleApiError(error, 'Saving part');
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
      'Common': part.isCommon ? 'Yes' : 'No',
      'Truck Stock': part.isTruckStock ? 'Yes' : 'No',
      'Description': part.description || '',
    }));

    if (format === 'csv') {
      exportService.exportToCsv(exportData, `parts-${Date.now()}.csv`);
    } else if (format === 'json') {
      exportService.exportToJson(exportData, `parts-${Date.now()}.json`);
    }
  };

  const handleImportFile = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    // Show confirmation modal first
    setPendingFile(file);
    setShowImportConfirm(true);
    event.target.value = ''; // Reset input
  };

  const [uploadProgress, setUploadProgress] = useState(null);
  const [uploadStatus, setUploadStatus] = useState('uploading');

  const handleImportConfirm = async () => {
    if (!pendingFile) return;

    setShowImportConfirm(false);
    setShowImportModal(false);
    setImporting(true);
    setUploadProgress(0);
    setUploadStatus('uploading');
    
    try {
      const file = pendingFile;
      log.debug('Starting file import:', file.name);
      
      const apiBaseUrl = apiService.getApiBaseUrl() || apiClient.defaults.baseURL;
      const uploadUrl = `${apiBaseUrl}/parts/import/csv`;
      log.debug('Uploading to:', uploadUrl);
      
      // Use XMLHttpRequest for progress tracking
      const xhr = new XMLHttpRequest();
      const formData = new FormData();
      formData.append('file', file);

      const response = await new Promise((resolve, reject) => {
        xhr.upload.addEventListener('progress', (e) => {
          if (e.lengthComputable) {
            const percentComplete = (e.loaded / e.total) * 100;
            setUploadProgress(percentComplete);
          }
        });

        xhr.addEventListener('load', () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              resolve(JSON.parse(xhr.responseText));
            } catch (error) {
              reject(new Error('Invalid response format'));
            }
          } else {
            try {
              const error = JSON.parse(xhr.responseText);
              reject(new Error(error.error?.message || 'Upload failed'));
            } catch {
              reject(new Error(`Upload failed with status ${xhr.status}`));
            }
          }
        });

        xhr.addEventListener('error', () => {
          reject(new Error('Network error during upload'));
        });

        xhr.open('POST', uploadUrl);
        xhr.setRequestHeader('Authorization', `Bearer ${apiKey}`);
        xhr.send(formData);
      });

      const result = response;

      if (!result.data) {
        throw new Error('Invalid response format from server');
      }

      // Show detailed success message
      const created = result.data.created || 0;
      const skipped = result.data.skipped || 0;
      const errors = result.data.errors || 0;
      
      let successMessage = '';
      if (created > 0) {
        successMessage = `✅ Successfully imported ${created} part${created === 1 ? '' : 's'}!`;
        if (skipped > 0) {
          successMessage += ` (${skipped} skipped)`;
        }
        if (errors > 0) {
          successMessage += ` (${errors} errors)`;
        }
      } else if (skipped > 0) {
        successMessage = `ℹ️ Import completed: ${skipped} part${skipped === 1 ? ' was' : 's were'} already in database`;
      } else {
        successMessage = '⚠️ Import completed with no new parts added';
      }
      
      notificationService.showNotification(
        successMessage,
        errors > 0 ? 'warning' : (created > 0 ? 'success' : 'info')
      );
      
      // Close modal first
      setShowImportModal(false);
      setUploadStatus('success');
      setUploadProgress(100);
      
      // Reload parts immediately and again after a short delay to ensure database is updated
      log.debug('Reloading parts after import...');
      loadParts();
      setTimeout(() => {
        log.debug('Refreshing parts again to ensure all data is loaded...');
        loadParts();
        setUploadProgress(null);
        setUploadStatus('uploading');
      }, 2000);
    } catch (error) {
      log.error('Error importing file', error);
      setUploadStatus('error');
      handleApiError(error, 'Importing file');
      setTimeout(() => {
        setUploadProgress(null);
        setUploadStatus('uploading');
      }, 3000);
    } finally {
      setImporting(false);
    }
  };

  const handleImportImage = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    setImporting(true);
    try {
      const formData = new FormData();
      formData.append('image', file);

      // Get API base URL - try multiple sources
      let apiBaseUrl = apiClient?.defaults?.baseURL;
      if (!apiBaseUrl && window.electronAPI) {
        try {
          apiBaseUrl = await window.electronAPI.getApiBaseUrl();
        } catch (e) {
          log.warn('Could not get API URL from Electron', e);
        }
      }
      if (!apiBaseUrl) {
        apiBaseUrl = apiService.getApiBaseUrl();
      }
      
      log.debug('Importing image to:', `${apiBaseUrl}/parts/import/image`);
      const response = await fetch(`${apiBaseUrl}/parts/import/image`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
        },
        body: formData,
      });

      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(result.error?.message || 'Image analysis failed');
      }

      notificationService.showNotification(
        `Extracted ${result.data.total} materials: ${result.data.created} created, ${result.data.skipped} skipped, ${result.data.errors} errors`,
        result.data.errors > 0 ? 'warning' : 'success'
      );
      
      loadParts();
      setShowImportModal(false);
    } catch (error) {
      log.error('Error analyzing image', error);
      handleApiError(error, 'Analyzing image');
    } finally {
      setImporting(false);
      event.target.value = ''; // Reset input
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
          <button onClick={() => setShowImportModal(true)} className="glass-button glass-button-secondary">
            📥 Import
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
              <th>Common</th>
              <th>Truck Stock</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredParts.length === 0 ? (
              <tr>
                <td colSpan="7" className="empty-state">
                  {parts.length === 0 ? (
                    <>
                      No materials found. Import materials from a spreadsheet or photo, or click "Add Part" to create one manually.
                      <div style={{ marginTop: '16px' }}>
                        <button 
                          onClick={() => setShowImportModal(true)} 
                          className="glass-button glass-button-primary"
                          style={{ marginRight: '8px' }}
                        >
                          📥 Import Materials
                        </button>
                        <button 
                          onClick={handleAdd} 
                          className="glass-button glass-button-secondary"
                        >
                          + Add Part
                        </button>
                      </div>
                    </>
                  ) : (
                    'No parts match your search criteria. Try adjusting your filters.'
                  )}
                </td>
              </tr>
            ) : (
              filteredParts.map((part) => (
                <tr key={part.id}>
                  <td>{part.partNumber || 'N/A'}</td>
                  <td>{part.name}</td>
                  <td>{part.category || 'N/A'}</td>
                  <td>{part.defaultUnit || 'N/A'}</td>
                  <td>{part.isCommon ? '✓' : '—'}</td>
                  <td>{part.isTruckStock ? '✓' : '—'}</td>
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
              ))
            )}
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

      <Modal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        title="Import Materials"
        size="medium"
      >
        <div className="import-options">
          {uploadProgress !== null && pendingFile && (
            <FileUploadProgress
              fileName={pendingFile.name}
              progress={uploadProgress}
              status={uploadStatus}
              error={uploadStatus === 'error' ? 'Upload failed' : null}
            />
          )}
          
          <div className="import-option">
            <h3>📄 Import from Spreadsheet</h3>
            <p>Upload a CSV or Excel file with material data</p>
            <label className="file-upload-button glass-button glass-button-primary">
              {importing ? 'Uploading...' : 'Choose CSV/Excel File'}
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={handleImportFile}
                disabled={importing}
                style={{ display: 'none' }}
              />
            </label>
            <small>Supports CSV, XLS, and XLSX formats</small>
          </div>
          
          <div className="import-option">
            <h3>📷 Analyze Material List Photo</h3>
            <p>Upload a photo of a material list and AI will extract the items</p>
            <label className="file-upload-button glass-button glass-button-primary">
              {importing ? 'Analyzing...' : 'Choose Image File'}
              <input
                type="file"
                accept="image/*"
                onChange={handleImportImage}
                disabled={importing}
                style={{ display: 'none' }}
              />
            </label>
            <small>Supports JPEG, PNG, GIF, and WebP images</small>
          </div>
        </div>
      </Modal>

      {/* Import Confirmation Modal */}
      {showImportConfirm && pendingFile && (
        <Modal
          isOpen={showImportConfirm}
          onClose={() => {
            setShowImportConfirm(false);
            setPendingFile(null);
          }}
          title="Confirm Import"
          size="small"
        >
          <div style={{ padding: '20px' }}>
            <p style={{ marginBottom: '20px', fontSize: '1.1rem', color: '#fff' }}>
              You are about to import materials from:
              <br />
              <strong>{pendingFile.name}</strong>
              <br /><br />
              The AI will analyze and organize the parts according to database maintenance rules.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '15px' }}>
              <button
                className="glass-button glass-button-secondary"
                onClick={() => {
                  setShowImportConfirm(false);
                  setPendingFile(null);
                }}
              >
                Cancel
              </button>
              <button
                className="glass-button glass-button-primary"
                onClick={handleImportConfirm}
                disabled={importing}
              >
                {importing ? '⏳ Importing...' : '✅ Import & Analyze'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function PartForm({ part, onSave, onCancel, loading }) {
  const [formData, setFormData] = useState({
    name: '',
    partNumber: '',
    category: '',
    defaultUnit: 'each',
    description: '',
    isCommon: false,
    isTruckStock: false,
  });

  useEffect(() => {
    if (part) {
      setFormData({
        name: part.name || '',
        partNumber: part.partNumber || '',
        category: part.category || '',
        defaultUnit: part.defaultUnit || 'each',
        description: part.description || '',
        isCommon: part.isCommon || false,
        isTruckStock: part.isTruckStock || false,
      });
    }
  }, [part]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const submitData = {
      ...formData,
      partNumber: formData.partNumber || null,
      description: formData.description || null,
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
          <label>Description</label>
          <textarea
            name="description"
            value={formData.description}
            onChange={handleChange}
            rows={4}
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>
            <input
              type="checkbox"
              name="isCommon"
              checked={formData.isCommon}
              onChange={handleChange}
            />
            Common Part
          </label>
          <small className="form-hint">Mark as commonly used part</small>
        </div>
        <div className="form-group">
          <label>
            <input
              type="checkbox"
              name="isTruckStock"
              checked={formData.isTruckStock}
              onChange={handleChange}
            />
            Truck Stock
          </label>
          <small className="form-hint">Available in truck inventory</small>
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


