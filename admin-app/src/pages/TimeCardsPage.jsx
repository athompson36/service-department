/**
 * Time Cards Page
 * View, edit, and approve employee time cards
 */

import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import { exportService } from '../services/exportService';
import { notificationService } from '../services/notificationService';
import { handleApiError } from '../services/errorHandler';
import { validateRequired, validateDate, validateForm } from '../utils/validation';
import logger from '../services/logger';
import Modal from '../components/Modal';
import AdvancedSearch from '../components/AdvancedSearch';
import './TimeCardsPage.css';

const log = logger.withContext('TimeCardsPage');

function TimeCardsPage({ apiKey }) {
  const [timeCards, setTimeCards] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingTimeCard, setEditingTimeCard] = useState(null);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({});
  const [dateRange, setDateRange] = useState({
    startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
  });

  useEffect(() => {
    apiService.setApiKey(apiKey);
    loadData();
  }, [apiKey]);

  const loadData = async () => {
    try {
      const [employeesData] = await Promise.all([
        apiService.getEmployees().catch(() => []),
      ]);
      setEmployees(employeesData || []);
      loadTimeCards();
    } catch (error) {
      log.error('Error loading data', error);
      handleApiError(error, 'Loading time cards data');
      setLoading(false);
    }
  };

  const loadTimeCards = async () => {
    try {
      setLoading(true);
      const allTimeCards = [];
      for (const employee of employees) {
        try {
          const cards = await apiService.getTimeCards(
            employee.id,
            dateRange.startDate,
            dateRange.endDate
          );
          allTimeCards.push(...cards.map(card => ({ ...card, employeeName: employee.name })));
        } catch (error) {
          log.error(`Error loading time cards for ${employee.name}`, error);
        }
      }
      setTimeCards(allTimeCards);
      setLoading(false);
    } catch (error) {
      log.error('Error loading time cards', error);
      handleApiError(error, 'Loading time cards');
      setLoading(false);
    }
  };

  useEffect(() => {
    if (employees.length > 0) {
      loadTimeCards();
    }
  }, [dateRange, employees.length]);

  const handleEdit = (timeCard) => {
    setEditingTimeCard(timeCard);
    setShowModal(true);
  };

  const handleApprove = async (timeCard) => {
    if (!window.confirm(`Approve time card for ${timeCard.employeeName}?`)) {
      return;
    }

    try {
      await apiService.approveTimeCard(timeCard.userId, timeCard.id);
      notificationService.showNotification('Time card approved successfully', 'success');
      loadTimeCards();
    } catch (error) {
      log.error('Error approving time card', error);
      handleApiError(error, 'Approving time card');
    }
  };

  const handleSave = async (formData) => {
    setSaving(true);
    try {
      await apiService.updateTimeCard(editingTimeCard.userId, editingTimeCard.id, formData);
      notificationService.showNotification('Time card updated successfully', 'success');
      setShowModal(false);
      setEditingTimeCard(null);
      loadTimeCards();
    } catch (error) {
      log.error('Error saving time card', error);
      handleApiError(error, 'Saving time card');
    } finally {
      setSaving(false);
    }
  };

  const filteredTimeCards = timeCards.filter(card => {
    const matchesSearch = !searchTerm ||
      card.employeeName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      card.job?.jobNumber?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = !filters.status || card.status === filters.status;
    
    return matchesSearch && matchesStatus;
  });

  const handleExport = (format) => {
    if (filteredTimeCards.length === 0) {
      notificationService.showNotification('No time cards to export', 'warning');
      return;
    }

    const exportData = filteredTimeCards.map(card => {
      const clockIn = card.clockInAt ? new Date(card.clockInAt) : null;
      const clockOut = card.clockOutAt ? new Date(card.clockOutAt) : null;
      const hours = card.totalHours || (clockIn && clockOut ? (clockOut - clockIn) / (1000 * 60 * 60) : 0);

      return {
        'Employee': card.employeeName || 'N/A',
        'Job': card.job?.jobNumber || 'N/A',
        'Clock In': clockIn ? clockIn.toLocaleString() : 'N/A',
        'Clock Out': clockOut ? clockOut.toLocaleString() : 'N/A',
        'Hours': hours.toFixed(2),
        'Status': card.status || 'N/A',
      };
    });

    if (format === 'csv') {
      exportService.exportToCsv(exportData, `time-cards-${Date.now()}.csv`);
    } else if (format === 'json') {
      exportService.exportToJson(exportData, `time-cards-${Date.now()}.json`);
    }
  };

  const searchFilters = [
    {
      key: 'status',
      label: 'Status',
      type: 'select',
      options: [
        { value: 'pending', label: 'Pending' },
        { value: 'approved', label: 'Approved' },
        { value: 'rejected', label: 'Rejected' },
      ],
    },
  ];

  if (loading && timeCards.length === 0) {
    return <div className="page-loading">Loading time cards...</div>;
  }

  return (
    <div className="time-cards-page">
      <div className="page-header">
        <h1>Time Cards</h1>
        <div className="header-actions">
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
        filters={searchFilters}
        onSearch={(term, newFilters) => {
          setSearchTerm(term || '');
          setFilters(newFilters || {});
        }}
        initialFilters={filters}
        placeholder="Search time cards..."
      />

      <div className="time-cards-table-container glass-card">
        <table className="time-cards-table">
          <thead>
            <tr>
              <th>Employee</th>
              <th>Job</th>
              <th>Clock In</th>
              <th>Clock Out</th>
              <th>Hours</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredTimeCards.map((card) => {
              const clockIn = card.clockInAt ? new Date(card.clockInAt) : null;
              const clockOut = card.clockOutAt ? new Date(card.clockOutAt) : null;
              const hours = card.totalHours || (clockIn && clockOut ? (clockOut - clockIn) / (1000 * 60 * 60) : 0);

              return (
                <tr key={card.id}>
                  <td>{card.employeeName || 'N/A'}</td>
                  <td>{card.job?.jobNumber || 'N/A'}</td>
                  <td>{clockIn ? clockIn.toLocaleString() : 'N/A'}</td>
                  <td>{clockOut ? clockOut.toLocaleString() : 'N/A'}</td>
                  <td>{hours.toFixed(2)}</td>
                  <td>
                    <span className={`status-badge status-${card.status?.toLowerCase()}`}>
                      {card.status || 'Pending'}
                    </span>
                  </td>
                  <td>
                    <div className="table-actions">
                      <button onClick={() => handleEdit(card)} className="icon-button" title="Edit">
                        ✏️
                      </button>
                      {card.status !== 'approved' && (
                        <button onClick={() => handleApprove(card)} className="icon-button" title="Approve">
                          ✅
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setEditingTimeCard(null);
        }}
        title="Edit Time Card"
        size="medium"
      >
        <TimeCardForm
          timeCard={editingTimeCard}
          onSave={handleSave}
          onCancel={() => {
            setShowModal(false);
            setEditingTimeCard(null);
          }}
          loading={saving}
        />
      </Modal>
    </div>
  );
}

function TimeCardForm({ timeCard, onSave, onCancel, loading }) {
  const [formData, setFormData] = useState({
    clockInAt: '',
    clockOutAt: '',
    notes: '',
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (timeCard) {
      const clockIn = timeCard.clockInAt ? new Date(timeCard.clockInAt) : null;
      const clockOut = timeCard.clockOutAt ? new Date(timeCard.clockOutAt) : null;
      
      setFormData({
        clockInAt: clockIn ? clockIn.toISOString().slice(0, 16) : '',
        clockOutAt: clockOut ? clockOut.toISOString().slice(0, 16) : '',
        notes: timeCard.notes || '',
      });
    }
  }, [timeCard]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: null }));
    }
  };

  const validate = () => {
    const schema = {
      clockInAt: [
        (v) => validateRequired(v, 'Clock In Time'),
        (v) => validateDate(v, { required: true }).valid 
          ? { valid: true } 
          : validateDate(v, { required: true }),
      ],
      clockOutAt: [
        (v) => {
          if (!v) return { valid: true }; // Optional
          const clockIn = formData.clockInAt ? new Date(formData.clockInAt) : null;
          const clockOut = v ? new Date(v) : null;
          if (clockIn && clockOut && clockOut <= clockIn) {
            return { valid: false, error: 'Clock out must be after clock in' };
          }
          return validateDate(v, { required: false });
        },
      ],
    };
    
    const result = validateForm(formData, schema);
    setErrors(result.errors);
    return result.valid;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validate()) {
      onSave({
        clockInAt: formData.clockInAt ? new Date(formData.clockInAt) : null,
        clockOutAt: formData.clockOutAt ? new Date(formData.clockOutAt) : null,
        notes: formData.notes,
      });
    }
  };

  return (
    <form onSubmit={handleSubmit} className="time-card-form">
      <div className="form-row">
        <div className="form-group">
          <label>Clock In *</label>
          <input
            type="datetime-local"
            name="clockInAt"
            value={formData.clockInAt}
            onChange={handleChange}
            required
            className={errors.clockInAt ? 'error' : ''}
          />
          {errors.clockInAt && <span className="error-message">{errors.clockInAt}</span>}
        </div>
        <div className="form-group">
          <label>Clock Out</label>
          <input
            type="datetime-local"
            name="clockOutAt"
            value={formData.clockOutAt}
            onChange={handleChange}
            className={errors.clockOutAt ? 'error' : ''}
          />
          {errors.clockOutAt && <span className="error-message">{errors.clockOutAt}</span>}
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
          {loading ? 'Saving...' : 'Update Time Card'}
        </button>
      </div>
    </form>
  );
}

export default TimeCardsPage;






