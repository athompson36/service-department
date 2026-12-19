/**
 * Jobs Page
 * View and manage all jobs with full CRUD, status management, and scheduling
 */

import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import { exportService } from '../services/exportService';
import { notificationService } from '../services/notificationService';
import { handleApiError } from '../services/errorHandler';
import { validateRequired, validateEmail, validatePhone, validateForm } from '../utils/validation';
import logger from '../services/logger';
import AdvancedSearch from '../components/AdvancedSearch';
import Modal from '../components/Modal';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import BulkActionsBar from '../components/BulkActionsBar';
import './JobsPage.css';

const log = logger.withContext('JobsPage');

function JobsPage({ apiKey }) {
  const [jobs, setJobs] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [editingJob, setEditingJob] = useState(null);
  const [schedulingJob, setSchedulingJob] = useState(null);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({});
  const [selectedJobs, setSelectedJobs] = useState(new Set());
  const [bulkOperationLoading, setBulkOperationLoading] = useState(false);

  useEffect(() => {
    apiService.setApiKey(apiKey);
    loadData();
  }, [apiKey]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [jobsData, customersData] = await Promise.all([
        apiService.getJobs().catch(() => []),
        apiService.getCustomers().catch(() => []),
      ]);
      // Handle paginated response
      const jobs = jobsData?.data || jobsData || [];
      setJobs(Array.isArray(jobs) ? jobs : []);
      setCustomers(customersData?.data || customersData || []);
      setSelectedJobs(new Set()); // Clear selections on reload
    } catch (err) {
      log.error('Error loading data', err);
      setError(err);
      handleApiError(err, 'Loading jobs');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingJob(null);
    setShowModal(true);
  };

  const handleEdit = async (job) => {
    try {
      const fullJob = await apiService.getJob(job.id);
      setEditingJob(fullJob);
      setShowModal(true);
    } catch (error) {
      log.error('Error loading job', error);
      handleApiError(error, 'Loading job details');
    }
  };

  const handleSchedule = async (job) => {
    try {
      const fullJob = await apiService.getJob(job.id);
      setSchedulingJob(fullJob);
      setShowScheduleModal(true);
    } catch (error) {
      log.error('Error loading job', error);
      handleApiError(error, 'Loading job details');
    }
  };

  const handleStatusChange = async (job, newStatus) => {
    try {
      await apiService.updateJobStatus(job.id, newStatus);
      notificationService.showNotification(`Job status updated to ${newStatus}`, 'success');
      loadData();
    } catch (error) {
      log.error('Error updating status', error);
      handleApiError(error, 'Updating job status');
    }
  };

  const handleDelete = async (job) => {
    if (!window.confirm(`Are you sure you want to delete job ${job.jobNumber}?`)) {
      return;
    }

    try {
      await apiService.deleteJob(job.id);
      notificationService.showNotification('Job deleted successfully', 'success');
      loadData();
    } catch (error) {
      log.error('Error deleting job', error);
      handleApiError(error, 'Deleting job');
    }
  };

  const handleSave = async (formData) => {
    setSaving(true);
    try {
      const submitData = {
        ...formData,
        laborRate: formData.laborRate ? parseFloat(formData.laborRate) : null,
        laborRateOverride: formData.laborRateOverride ? parseFloat(formData.laborRateOverride) : null,
      };
      if (editingJob) {
        await apiService.updateJob(editingJob.id, submitData);
        notificationService.showNotification('Job updated successfully', 'success');
      } else {
        await apiService.createJob(submitData);
        notificationService.showNotification('Job created successfully', 'success');
      }
      setShowModal(false);
      setEditingJob(null);
      loadData();
    } catch (error) {
      log.error('Error saving job', error);
      handleApiError(error, 'Saving job');
    } finally {
      setSaving(false);
    }
  };

  const handleScheduleSave = async (scheduleData) => {
    setSaving(true);
    try {
      await apiService.createScheduleItem({
        jobId: schedulingJob.id,
        ...scheduleData,
      });
      notificationService.showNotification('Job scheduled successfully', 'success');
      setShowScheduleModal(false);
      setSchedulingJob(null);
      loadData();
    } catch (error) {
      log.error('Error scheduling job', error);
      handleApiError(error, 'Scheduling job');
    } finally {
      setSaving(false);
    }
  };

  const filteredJobs = jobs.filter(job => {
    const matchesSearch = !searchTerm || 
      job.jobNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      job.customer?.name?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = !filters.status || job.status?.toLowerCase() === filters.status.toLowerCase();
    const matchesType = !filters.jobType || job.jobType === filters.jobType;
    
    return matchesSearch && matchesStatus && matchesType;
  });

  const handleExport = async (format) => {
    try {
      // Use backend export endpoint if available
      const blob = await apiService.exportJobs(format, { search: searchTerm, ...filters });
      
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `jobs-${new Date().toISOString().split('T')[0]}.${format === 'excel' ? 'xlsx' : format}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      notificationService.showNotification(`Jobs exported to ${format.toUpperCase()}`, 'success');
    } catch (err) {
      log.error('Error exporting jobs', err);
      // Fallback to client-side export
      if (filteredJobs.length === 0) {
        notificationService.showNotification('No jobs to export', 'warning');
        return;
      }

      const exportData = filteredJobs.map(job => ({
        'Job Number': job.jobNumber || '',
        'Customer': job.customer?.name || 'N/A',
        'Status': job.status || '',
        'Type': job.jobType || '',
        'Scheduled': job.scheduledDate ? new Date(job.scheduledDate).toLocaleDateString() : 'N/A',
        'Created': new Date(job.createdAt).toLocaleDateString(),
        'Total': job.total ? `$${parseFloat(job.total).toFixed(2)}` : 'N/A',
      }));

      if (format === 'csv') {
        exportService.exportToCsv(exportData, `jobs-${Date.now()}.csv`);
      } else if (format === 'json') {
        exportService.exportToJson(exportData, `jobs-${Date.now()}.json`);
      }
    }
  };

  // Bulk operations
  const handleSelectJob = (jobId) => {
    const newSelected = new Set(selectedJobs);
    if (newSelected.has(jobId)) {
      newSelected.delete(jobId);
    } else {
      newSelected.add(jobId);
    }
    setSelectedJobs(newSelected);
  };

  const handleBulkDelete = async () => {
    if (selectedJobs.size === 0) return;
    
    if (!window.confirm(`Are you sure you want to delete ${selectedJobs.size} job(s)?`)) {
      return;
    }

    try {
      setBulkOperationLoading(true);
      const ids = Array.from(selectedJobs);
      await apiService.bulkDeleteJobs(ids);
      notificationService.showNotification(`${ids.length} job(s) deleted successfully`, 'success');
      setSelectedJobs(new Set());
      loadData();
    } catch (err) {
      log.error('Error bulk deleting jobs', err);
      handleApiError(err, 'Bulk deleting jobs');
    } finally {
      setBulkOperationLoading(false);
    }
  };

  const handleBulkExport = () => {
    if (selectedJobs.size === 0) {
      notificationService.showNotification('Please select jobs to export', 'warning');
      return;
    }

    const selectedData = filteredJobs.filter(j => selectedJobs.has(j.id));
    const exportData = selectedData.map(job => ({
      'Job Number': job.jobNumber || '',
      'Customer': job.customer?.name || 'N/A',
      'Status': job.status || '',
    }));

    exportService.exportToCsv(exportData, `jobs-selected-${Date.now()}.csv`);
    notificationService.showNotification(`${selectedData.length} job(s) exported`, 'success');
  };

  const searchFilters = [
    {
      key: 'status',
      label: 'Status',
      type: 'select',
      options: [
        { value: 'lead', label: 'Lead' },
        { value: 'estimating', label: 'Estimating' },
        { value: 'scheduled', label: 'Scheduled' },
        { value: 'in-progress', label: 'In Progress' },
        { value: 'completed', label: 'Completed' },
        { value: 'cancelled', label: 'Cancelled' },
      ],
    },
    {
      key: 'jobType',
      label: 'Job Type',
      type: 'select',
      options: [
        { value: 'service', label: 'Service' },
        { value: 'repair', label: 'Repair' },
        { value: 'installation', label: 'Installation' },
        { value: 'maintenance', label: 'Maintenance' },
      ],
    },
  ];

  if (loading) {
    return <LoadingState message="Loading jobs..." />;
  }

  if (error) {
    return <ErrorState error={error} onRetry={loadData} />;
  }

  return (
    <div className="jobs-page">
      <div className="page-header">
        <h1>Jobs</h1>
        <div className="header-actions">
          <button
            onClick={handleAdd}
            className="glass-button glass-button-primary"
            data-testid="create-job-button"
            data-action="create"
          >
            + Add Job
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
        filters={searchFilters}
        onSearch={(term, newFilters) => {
          setSearchTerm(term || '');
          setFilters(newFilters || {});
        }}
        initialFilters={filters}
        searchTestId="job-search-input"
        placeholder="Search jobs by number or customer..."
      />

      {selectedJobs.size > 0 && (
        <BulkActionsBar
          selectedCount={selectedJobs.size}
          totalCount={filteredJobs.length}
          onSelectAll={() => {
            if (selectedJobs.size === filteredJobs.length) {
              setSelectedJobs(new Set());
            } else {
              setSelectedJobs(new Set(filteredJobs.map(j => j.id)));
            }
          }}
          onDeselectAll={() => setSelectedJobs(new Set())}
          onBulkDelete={handleBulkDelete}
          onBulkExport={handleBulkExport}
          isAllSelected={selectedJobs.size === filteredJobs.length}
          isIndeterminate={selectedJobs.size > 0 && selectedJobs.size < filteredJobs.length}
        />
      )}

      {filteredJobs.length === 0 ? (
        <EmptyState
          icon="🔧"
          title="No jobs found"
          message={searchTerm || Object.keys(filters).length > 0 
            ? "Try adjusting your search or filters" 
            : "Get started by creating your first job"}
          actionLabel="+ Add Job"
          onAction={handleAdd}
        />
      ) : (
        <div className="jobs-table-container glass-card">
          <table className="jobs-table">
            <thead>
              <tr>
                <th style={{ width: '40px' }}>
                  <input
                    type="checkbox"
                    checked={selectedJobs.size === filteredJobs.length && filteredJobs.length > 0}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedJobs(new Set(filteredJobs.map(j => j.id)));
                      } else {
                        setSelectedJobs(new Set());
                      }
                    }}
                  />
                </th>
                <th>Job #</th>
                <th>Customer</th>
                <th>Status</th>
                <th>Type</th>
                <th>Scheduled</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredJobs.map((job) => (
                <tr key={job.id}>
                  <td>
                    <input
                      type="checkbox"
                      checked={selectedJobs.has(job.id)}
                      onChange={() => handleSelectJob(job.id)}
                    />
                  </td>
                  <td>{job.jobNumber}</td>
                  <td>{job.customer?.name || 'N/A'}</td>
                  <td>
                    <span className={`status-badge status-${job.status?.toLowerCase().replace(' ', '-')}`}>
                      {job.status}
                    </span>
                  </td>
                  <td>{job.jobType || 'N/A'}</td>
                  <td>{job.scheduledDate ? new Date(job.scheduledDate).toLocaleDateString() : 'Not Scheduled'}</td>
                  <td>{new Date(job.createdAt).toLocaleDateString()}</td>
                  <td>
                    <div className="table-actions">
                      <button onClick={() => handleEdit(job)} className="icon-button" title="Edit">
                        ✏️
                      </button>
                      <button onClick={() => handleSchedule(job)} className="icon-button" title="Schedule">
                        📅
                      </button>
                      {job.validNextStatuses && job.validNextStatuses.length > 0 && (
                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value) {
                              handleStatusChange(job, e.target.value);
                              e.target.value = '';
                            }
                          }}
                          className="status-select"
                          title="Change Status"
                        >
                          <option value="">Status...</option>
                          {job.validNextStatuses.map(status => (
                            <option key={status} value={status}>{status}</option>
                          ))}
                      </select>
                    )}
                    <button onClick={() => handleDelete(job)} className="icon-button" title="Delete">
                      🗑️
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}

      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setEditingJob(null);
        }}
        title={editingJob ? 'Edit Job' : 'Add New Job'}
        size="large"
      >
        <JobForm
          job={editingJob}
          customers={customers}
          onSave={handleSave}
          onCancel={() => {
            setShowModal(false);
            setEditingJob(null);
          }}
          loading={saving}
        />
      </Modal>

      <Modal
        isOpen={showScheduleModal}
        onClose={() => {
          setShowScheduleModal(false);
          setSchedulingJob(null);
        }}
        title={`Schedule Job ${schedulingJob?.jobNumber}`}
        size="medium"
      >
        <ScheduleForm
          job={schedulingJob}
          onSave={handleScheduleSave}
          onCancel={() => {
            setShowScheduleModal(false);
            setSchedulingJob(null);
          }}
          loading={saving}
        />
      </Modal>
    </div>
  );
}

function JobForm({ job, customers, onSave, onCancel, loading }) {
  const [formData, setFormData] = useState({
    customerId: '',
    contactName: '',
    contactPhone: '',
    contactEmail: '',
    jobSiteAddressLine1: '',
    jobSiteAddressLine2: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'USA',
    notes: '',
    laborRate: '',
    laborRateOverride: '',
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (job) {
      setFormData({
        customerId: job.customerId || '',
        contactName: job.contactName || '',
        contactPhone: job.contactPhone || '',
        contactEmail: job.contactEmail || '',
        jobSiteAddressLine1: job.jobSiteAddressLine1 || '',
        jobSiteAddressLine2: job.jobSiteAddressLine2 || '',
        city: job.city || '',
        state: job.state || '',
        postalCode: job.postalCode || '',
        country: job.country || 'USA',
        notes: job.notes || '',
        laborRate: job.laborRate ? parseFloat(job.laborRate).toFixed(2) : '',
        laborRateOverride: job.laborRateOverride ? parseFloat(job.laborRateOverride).toFixed(2) : '',
      });
    }
  }, [job]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: null }));
    }
  };

  const validate = () => {
    const schema = {
      customerId: [(v) => validateRequired(v, 'Customer')],
      jobSiteAddressLine1: [(v) => validateRequired(v, 'Job Site Address')],
      contactEmail: [
        (v) => !v || validateEmail(v).valid ? { valid: true } : validateEmail(v),
      ],
      contactPhone: [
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
    <form onSubmit={handleSubmit} className="job-form">
      <div className="form-row">
        <div className="form-group">
          <label>Customer *</label>
          <select
            name="customerId"
            value={formData.customerId}
            onChange={handleChange}
            required
            disabled={!!job}
            className={errors.customerId ? 'error' : ''}
          >
            <option value="">Select Customer</option>
            {customers.map(customer => (
              <option key={customer.id} value={customer.id}>{customer.name}</option>
            ))}
          </select>
          {errors.customerId && <span className="error-message">{errors.customerId}</span>}
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Contact Name</label>
          <input
            type="text"
            name="contactName"
            value={formData.contactName}
            onChange={handleChange}
          />
        </div>
        <div className="form-group">
          <label>Contact Phone</label>
          <input
            type="tel"
            name="contactPhone"
            value={formData.contactPhone}
            onChange={handleChange}
            className={errors.contactPhone ? 'error' : ''}
          />
          {errors.contactPhone && <span className="error-message">{errors.contactPhone}</span>}
        </div>
        <div className="form-group">
          <label>Contact Email</label>
          <input
            type="email"
            name="contactEmail"
            value={formData.contactEmail}
            onChange={handleChange}
            className={errors.contactEmail ? 'error' : ''}
          />
          {errors.contactEmail && <span className="error-message">{errors.contactEmail}</span>}
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Job Site Address Line 1 *</label>
          <input
            type="text"
            name="jobSiteAddressLine1"
            value={formData.jobSiteAddressLine1}
            onChange={handleChange}
            required
            className={errors.jobSiteAddressLine1 ? 'error' : ''}
          />
          {errors.jobSiteAddressLine1 && <span className="error-message">{errors.jobSiteAddressLine1}</span>}
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Job Site Address Line 2</label>
          <input
            type="text"
            name="jobSiteAddressLine2"
            value={formData.jobSiteAddressLine2}
            onChange={handleChange}
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>City *</label>
          <input
            type="text"
            name="city"
            value={formData.city}
            onChange={handleChange}
            required
          />
        </div>
        <div className="form-group">
          <label>State *</label>
          <input
            type="text"
            name="state"
            value={formData.state}
            onChange={handleChange}
            maxLength={2}
            placeholder="CA"
            required
          />
        </div>
        <div className="form-group">
          <label>Postal Code *</label>
          <input
            type="text"
            name="postalCode"
            value={formData.postalCode}
            onChange={handleChange}
            required
          />
        </div>
        <div className="form-group">
          <label>Country</label>
          <input
            type="text"
            name="country"
            value={formData.country}
            onChange={handleChange}
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Labor Rate (per hour)</label>
          <input
            type="number"
            name="laborRate"
            value={formData.laborRate}
            onChange={handleChange}
            step="0.01"
            min="0"
            placeholder="Default labor rate for this job"
          />
          <small className="form-hint">Override default hourly rate for payroll calculations</small>
        </div>
        <div className="form-group">
          <label>Labor Rate Override (per hour)</label>
          <input
            type="number"
            name="laborRateOverride"
            value={formData.laborRateOverride}
            onChange={handleChange}
            step="0.01"
            min="0"
            placeholder="Special rate override"
          />
          <small className="form-hint">Temporary rate override (takes precedence over labor rate)</small>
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
          {loading ? 'Saving...' : job ? 'Update Job' : 'Create Job'}
        </button>
      </div>
    </form>
  );
}

function ScheduleForm({ job, onSave, onCancel, loading }) {
  const [formData, setFormData] = useState({
    scheduledFor: '',
    scheduledDuration: '',
    estimatedTravelTime: '',
  });

  useEffect(() => {
    if (job) {
      const scheduledDate = job.scheduledFor || job.scheduledDate;
      setFormData({
        scheduledFor: scheduledDate ? new Date(scheduledDate).toISOString().slice(0, 16) : '',
        scheduledDuration: job.scheduledDuration?.toString() || '60',
        estimatedTravelTime: job.estimatedTravelTime?.toString() || '30',
      });
    }
  }, [job]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({
      scheduledFor: new Date(formData.scheduledFor),
      scheduledDuration: parseInt(formData.scheduledDuration),
      estimatedTravelTime: parseInt(formData.estimatedTravelTime),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="schedule-form">
      <div className="form-row">
        <div className="form-group">
          <label>Scheduled Date & Time *</label>
          <input
            type="datetime-local"
            name="scheduledFor"
            value={formData.scheduledFor}
            onChange={handleChange}
            required
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Duration (minutes) *</label>
          <input
            type="number"
            name="scheduledDuration"
            value={formData.scheduledDuration}
            onChange={handleChange}
            min="15"
            step="15"
            required
          />
        </div>
        <div className="form-group">
          <label>Estimated Travel Time (minutes)</label>
          <input
            type="number"
            name="estimatedTravelTime"
            value={formData.estimatedTravelTime}
            onChange={handleChange}
            min="0"
            step="5"
          />
        </div>
      </div>

      <div className="form-actions">
        <button type="button" onClick={onCancel} className="glass-button glass-button-secondary" disabled={loading}>
          Cancel
        </button>
        <button type="submit" className="glass-button glass-button-primary" disabled={loading}>
          {loading ? 'Saving...' : 'Schedule Job'}
        </button>
      </div>
    </form>
  );
}

export default JobsPage;
