/**
 * Scheduling Page
 * View, create, edit, and manage job schedules
 */

import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import { exportService } from '../services/exportService';
import { notificationService } from '../services/notificationService';
import Modal from '../components/Modal';
import AdvancedSearch from '../components/AdvancedSearch';
import './SchedulingPage.css';

function SchedulingPage({ apiKey }) {
  const [scheduleItems, setScheduleItems] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateRange, setDateRange] = useState({
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
  });

  useEffect(() => {
    apiService.setApiKey(apiKey);
    loadData();
  }, [apiKey, dateRange]);

  const loadData = async () => {
    try {
      const [scheduleData, jobsData] = await Promise.all([
        apiService.getSchedule(dateRange.startDate, dateRange.endDate).catch(() => []),
        apiService.getJobs().catch(() => []),
      ]);
      setScheduleItems(scheduleData || []);
      setJobs(jobsData || []);
      setLoading(false);
    } catch (error) {
      console.error('Error loading data:', error);
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingItem(null);
    setShowModal(true);
  };

  const handleEdit = (item) => {
    setEditingItem(item);
    setShowModal(true);
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Are you sure you want to delete this schedule item?`)) {
      return;
    }

    try {
      await apiService.deleteScheduleItem(item.id);
      notificationService.showNotification('Schedule item deleted successfully', 'success');
      loadData();
    } catch (error) {
      console.error('Error deleting schedule item:', error);
      notificationService.showNotification(
        `Failed to delete schedule item: ${error.response?.data?.error?.message || error.message}`,
        'error'
      );
    }
  };

  const handleSave = async (formData) => {
    setSaving(true);
    try {
      if (editingItem) {
        await apiService.updateScheduleItem(editingItem.id, formData);
        notificationService.showNotification('Schedule item updated successfully', 'success');
      } else {
        await apiService.createScheduleItem(formData);
        notificationService.showNotification('Schedule item created successfully', 'success');
      }
      setShowModal(false);
      setEditingItem(null);
      loadData();
    } catch (error) {
      console.error('Error saving schedule item:', error);
      notificationService.showNotification(
        `Failed to save schedule item: ${error.response?.data?.error?.message || error.message}`,
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const filteredItems = scheduleItems.filter(item => {
    const matchesSearch = !searchTerm ||
      item.job?.jobNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.job?.customer?.name?.toLowerCase().includes(searchTerm.toLowerCase());
    
    return matchesSearch;
  });

  const handleExport = (format) => {
    if (filteredItems.length === 0) {
      notificationService.showNotification('No schedule items to export', 'warning');
      return;
    }

    const exportData = filteredItems.map(item => ({
      'Job': item.job?.jobNumber || 'N/A',
      'Customer': item.job?.customer?.name || 'N/A',
      'Scheduled Date': item.scheduledFor ? new Date(item.scheduledFor).toLocaleString() : 'N/A',
      'Duration': item.duration ? `${item.duration} minutes` : 'N/A',
      'Status': item.status || 'N/A',
    }));

    if (format === 'csv') {
      exportService.exportToCsv(exportData, `schedule-${Date.now()}.csv`);
    } else if (format === 'json') {
      exportService.exportToJson(exportData, `schedule-${Date.now()}.json`);
    }
  };

  if (loading) {
    return <div className="page-loading">Loading schedule...</div>;
  }

  return (
    <div className="scheduling-page">
      <div className="page-header">
        <h1>Schedule</h1>
        <div className="header-actions">
          <button onClick={handleAdd} className="glass-button glass-button-primary">
            + Add Schedule Item
          </button>
          <div className="date-range-selector">
            <label>Start Date:</label>
            <input
              type="date"
              value={dateRange.startDate}
              onChange={(e) => setDateRange(prev => ({ ...prev, startDate: e.target.value }))}
              className="glass-input"
            />
            <label>End Date:</label>
            <input
              type="date"
              value={dateRange.endDate}
              onChange={(e) => setDateRange(prev => ({ ...prev, endDate: e.target.value }))}
              className="glass-input"
            />
          </div>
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
        fields={[]}
        onSearch={({ searchTerm: term }) => {
          setSearchTerm(term);
        }}
        initialFilters={{}}
      />

      <div className="schedule-table-container glass-card">
        <table className="schedule-table">
          <thead>
            <tr>
              <th>Job</th>
              <th>Customer</th>
              <th>Scheduled Date</th>
              <th>Duration</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredItems.map((item) => (
              <tr key={item.id}>
                <td>{item.job?.jobNumber || 'N/A'}</td>
                <td>{item.job?.customer?.name || 'N/A'}</td>
                <td>{item.scheduledFor ? new Date(item.scheduledFor).toLocaleString() : 'N/A'}</td>
                <td>{item.duration ? `${item.duration} min` : 'N/A'}</td>
                <td>
                  <span className={`status-badge status-${item.status?.toLowerCase()}`}>
                    {item.status || 'Scheduled'}
                  </span>
                </td>
                <td>
                  <div className="table-actions">
                    <button onClick={() => handleEdit(item)} className="icon-button" title="Edit">
                      ✏️
                    </button>
                    <button onClick={() => handleDelete(item)} className="icon-button" title="Delete">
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
          setEditingItem(null);
        }}
        title={editingItem ? 'Edit Schedule Item' : 'Add Schedule Item'}
        size="medium"
      >
        <ScheduleForm
          item={editingItem}
          jobs={jobs}
          onSave={handleSave}
          onCancel={() => {
            setShowModal(false);
            setEditingItem(null);
          }}
          loading={saving}
        />
      </Modal>
    </div>
  );
}

function ScheduleForm({ item, jobs, onSave, onCancel, loading }) {
  const [formData, setFormData] = useState({
    jobId: '',
    scheduledFor: '',
    duration: '60',
  });

  useEffect(() => {
    if (item) {
      const scheduledDate = item.scheduledFor ? new Date(item.scheduledFor) : null;
      setFormData({
        jobId: item.jobId || '',
        scheduledFor: scheduledDate ? scheduledDate.toISOString().slice(0, 16) : '',
        duration: item.duration?.toString() || '60',
      });
    }
  }, [item]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({
      jobId: formData.jobId,
      scheduledFor: new Date(formData.scheduledFor),
      duration: parseInt(formData.duration),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="schedule-form">
      <div className="form-row">
        <div className="form-group">
          <label>Job *</label>
          <select
            name="jobId"
            value={formData.jobId}
            onChange={handleChange}
            required
            disabled={!!item}
          >
            <option value="">Select Job</option>
            {jobs.map(job => (
              <option key={job.id} value={job.id}>
                {job.jobNumber} - {job.customer?.name}
              </option>
            ))}
          </select>
        </div>
      </div>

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
        <div className="form-group">
          <label>Duration (minutes) *</label>
          <input
            type="number"
            name="duration"
            value={formData.duration}
            onChange={handleChange}
            min="15"
            step="15"
            required
          />
        </div>
      </div>

      <div className="form-actions">
        <button type="button" onClick={onCancel} className="glass-button glass-button-secondary" disabled={loading}>
          Cancel
        </button>
        <button type="submit" className="glass-button glass-button-primary" disabled={loading}>
          {loading ? 'Saving...' : item ? 'Update Schedule' : 'Create Schedule'}
        </button>
      </div>
    </form>
  );
}

export default SchedulingPage;




