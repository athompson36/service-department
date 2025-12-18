/**
 * Emails Page
 * View, send, reply to, and manage emails
 */

import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import { exportService } from '../services/exportService';
import { notificationService } from '../services/notificationService';
import { handleApiError } from '../services/errorHandler';
import logger from '../services/logger';
import Modal from '../components/Modal';
import AdvancedSearch from '../components/AdvancedSearch';
import './EmailsPage.css';

const log = logger.withContext('EmailsPage');

function EmailsPage({ apiKey }) {
  const [emails, setEmails] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showReplyModal, setShowReplyModal] = useState(false);
  const [selectedEmail, setSelectedEmail] = useState(null);
  const [sending, setSending] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({ folder: 'inbox' });

  useEffect(() => {
    apiService.setApiKey(apiKey);
    loadEmails();
  }, [apiKey, filters.folder]);

  const loadEmails = async () => {
    try {
      const data = await apiService.getEmails(filters.folder, 100);
      setEmails(data || []);
      setLoading(false);
    } catch (error) {
      handleApiError(error, 'Loading emails');
      setLoading(false);
    }
  };

  const handleSend = () => {
    setSelectedEmail(null);
    setShowModal(true);
  };

  const handleReply = (email) => {
    setSelectedEmail(email);
    setShowReplyModal(true);
  };

  const handleView = async (email) => {
    try {
      const fullEmail = await apiService.getEmail(email.id);
      setSelectedEmail(fullEmail);
      setShowModal(true);
    } catch (error) {
      handleApiError(error, 'Loading email');
    }
  };

  const handleApprove = async (email) => {
    if (!window.confirm(`Approve email "${email.subject}" for sending?`)) {
      return;
    }

    try {
      // Get current user ID from localStorage or API key
      const userId = localStorage.getItem('admin_user_id') || 'admin';
      await apiService.approveEmail(email.id, userId);
      notificationService.showNotification('Email approved successfully', 'success');
      loadEmails();
    } catch (error) {
      handleApiError(error, 'Approving email');
    }
  };

  const handleSendEmail = async (formData) => {
    setSending(true);
    try {
      await apiService.sendEmail(formData);
      notificationService.showNotification('Email sent successfully', 'success');
      setShowModal(false);
      setSelectedEmail(null);
      loadEmails();
    } catch (error) {
      handleApiError(error, 'Sending email');
    } finally {
      setSending(false);
    }
  };

  const handleReplyEmail = async (formData) => {
    setSending(true);
    try {
      await apiService.replyToEmail(selectedEmail.id, formData);
      notificationService.showNotification('Reply sent successfully', 'success');
      setShowReplyModal(false);
      setSelectedEmail(null);
      loadEmails();
    } catch (error) {
      handleApiError(error, 'Replying to email');
    } finally {
      setSending(false);
    }
  };

  const filteredEmails = emails.filter(email => {
    const matchesSearch = !searchTerm ||
      email.subject?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      email.from?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      email.to?.toLowerCase().includes(searchTerm.toLowerCase());
    
    return matchesSearch;
  });

  const handleExport = (format) => {
    if (filteredEmails.length === 0) {
      notificationService.showNotification('No emails to export', 'warning');
      return;
    }

    const exportData = filteredEmails.map(email => ({
      'From': email.from || 'N/A',
      'To': email.to || 'N/A',
      'Subject': email.subject || 'N/A',
      'Date': email.date ? new Date(email.date).toLocaleString() : 'N/A',
      'Folder': email.folder || 'N/A',
    }));

    if (format === 'csv') {
      exportService.exportToCsv(exportData, `emails-${Date.now()}.csv`);
    } else if (format === 'json') {
      exportService.exportToJson(exportData, `emails-${Date.now()}.json`);
    }
  };

  if (loading) {
    return <div className="page-loading">Loading emails...</div>;
  }

  return (
    <div className="emails-page">
      <div className="page-header">
        <h1>Emails</h1>
        <div className="header-actions">
          <button onClick={handleSend} className="glass-button glass-button-primary">
            + Send Email
          </button>
          <div className="folder-selector">
            <select
              value={filters.folder}
              onChange={(e) => setFilters(prev => ({ ...prev, folder: e.target.value }))}
              className="glass-input"
            >
              <option value="inbox">Inbox</option>
              <option value="sent">Sent</option>
              <option value="drafts">Drafts</option>
            </select>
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

      <div className="emails-table-container glass-card">
        <table className="emails-table">
          <thead>
            <tr>
              <th>From</th>
              <th>To</th>
              <th>Subject</th>
              <th>Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredEmails.map((email) => (
              <tr key={email.id}>
                <td>{email.from || 'N/A'}</td>
                <td>{email.to || 'N/A'}</td>
                <td>{email.subject || 'No Subject'}</td>
                <td>{email.date ? new Date(email.date).toLocaleString() : 'N/A'}</td>
                <td>
                  <div className="table-actions">
                    <button onClick={() => handleView(email)} className="icon-button" title="View">
                      👁️
                    </button>
                    {filters.folder === 'inbox' && (
                      <button onClick={() => handleReply(email)} className="icon-button" title="Reply">
                        ↩️
                      </button>
                    )}
                    {email.status === 'pending' || email.status === 'draft' ? (
                      <button onClick={() => handleApprove(email)} className="icon-button" title="Approve">
                        ✅
                      </button>
                    ) : null}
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
          setSelectedEmail(null);
        }}
        title={selectedEmail ? `Email: ${selectedEmail.subject}` : 'Send New Email'}
        size="large"
      >
        {selectedEmail ? (
          <EmailDetail email={selectedEmail} />
        ) : (
          <EmailForm
            onSave={handleSendEmail}
            onCancel={() => {
              setShowModal(false);
            }}
            loading={sending}
          />
        )}
      </Modal>

      <Modal
        isOpen={showReplyModal}
        onClose={() => {
          setShowReplyModal(false);
          setSelectedEmail(null);
        }}
        title={`Reply to: ${selectedEmail?.subject}`}
        size="large"
      >
        <EmailForm
          email={selectedEmail}
          isReply={true}
          onSave={handleReplyEmail}
          onCancel={() => {
            setShowReplyModal(false);
            setSelectedEmail(null);
          }}
          loading={sending}
        />
      </Modal>
    </div>
  );
}

function EmailForm({ email, isReply = false, onSave, onCancel, loading }) {
  const [formData, setFormData] = useState({
    to: '',
    subject: '',
    body: '',
  });

  useEffect(() => {
    if (email && isReply) {
      setFormData({
        to: email.from || '',
        subject: `Re: ${email.subject || ''}`,
        body: `\n\n--- Original Message ---\n${email.body || ''}`,
      });
    }
  }, [email, isReply]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="email-form">
      <div className="form-row">
        <div className="form-group">
          <label>To *</label>
          <input
            type="email"
            name="to"
            value={formData.to}
            onChange={handleChange}
            required
            multiple
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Subject *</label>
          <input
            type="text"
            name="subject"
            value={formData.subject}
            onChange={handleChange}
            required
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Body *</label>
          <textarea
            name="body"
            value={formData.body}
            onChange={handleChange}
            rows={10}
            required
          />
        </div>
      </div>

      <div className="form-actions">
        <button type="button" onClick={onCancel} className="glass-button glass-button-secondary" disabled={loading}>
          Cancel
        </button>
        <button type="submit" className="glass-button glass-button-primary" disabled={loading}>
          {loading ? 'Sending...' : isReply ? 'Send Reply' : 'Send Email'}
        </button>
      </div>
    </form>
  );
}

function EmailDetail({ email }) {
  return (
    <div className="email-detail">
      <div className="email-header">
        <div className="email-meta">
          <p><strong>From:</strong> {email.from || 'N/A'}</p>
          <p><strong>To:</strong> {email.to || 'N/A'}</p>
          <p><strong>Date:</strong> {email.date ? new Date(email.date).toLocaleString() : 'N/A'}</p>
          {email.cc && <p><strong>CC:</strong> {email.cc}</p>}
        </div>
      </div>
      <div className="email-body">
        <h3>{email.subject || 'No Subject'}</h3>
        <div className="email-content">
          {email.body || email.text || 'No content'}
        </div>
      </div>
    </div>
  );
}

export default EmailsPage;


 * View, send, reply to, and manage emails
 */

import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import { exportService } from '../services/exportService';
import { notificationService } from '../services/notificationService';
import { handleApiError } from '../services/errorHandler';
import logger from '../services/logger';
import Modal from '../components/Modal';
import AdvancedSearch from '../components/AdvancedSearch';
import './EmailsPage.css';

const log = logger.withContext('EmailsPage');

function EmailsPage({ apiKey }) {
  const [emails, setEmails] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showReplyModal, setShowReplyModal] = useState(false);
  const [selectedEmail, setSelectedEmail] = useState(null);
  const [sending, setSending] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({ folder: 'inbox' });

  useEffect(() => {
    apiService.setApiKey(apiKey);
    loadEmails();
  }, [apiKey, filters.folder]);

  const loadEmails = async () => {
    try {
      const data = await apiService.getEmails(filters.folder, 100);
      setEmails(data || []);
      setLoading(false);
    } catch (error) {
      handleApiError(error, 'Loading emails');
      setLoading(false);
    }
  };

  const handleSend = () => {
    setSelectedEmail(null);
    setShowModal(true);
  };

  const handleReply = (email) => {
    setSelectedEmail(email);
    setShowReplyModal(true);
  };

  const handleView = async (email) => {
    try {
      const fullEmail = await apiService.getEmail(email.id);
      setSelectedEmail(fullEmail);
      setShowModal(true);
    } catch (error) {
      handleApiError(error, 'Loading email');
    }
  };

  const handleApprove = async (email) => {
    if (!window.confirm(`Approve email "${email.subject}" for sending?`)) {
      return;
    }

    try {
      // Get current user ID from localStorage or API key
      const userId = localStorage.getItem('admin_user_id') || 'admin';
      await apiService.approveEmail(email.id, userId);
      notificationService.showNotification('Email approved successfully', 'success');
      loadEmails();
    } catch (error) {
      handleApiError(error, 'Approving email');
    }
  };

  const handleSendEmail = async (formData) => {
    setSending(true);
    try {
      await apiService.sendEmail(formData);
      notificationService.showNotification('Email sent successfully', 'success');
      setShowModal(false);
      setSelectedEmail(null);
      loadEmails();
    } catch (error) {
      handleApiError(error, 'Sending email');
    } finally {
      setSending(false);
    }
  };

  const handleReplyEmail = async (formData) => {
    setSending(true);
    try {
      await apiService.replyToEmail(selectedEmail.id, formData);
      notificationService.showNotification('Reply sent successfully', 'success');
      setShowReplyModal(false);
      setSelectedEmail(null);
      loadEmails();
    } catch (error) {
      handleApiError(error, 'Replying to email');
    } finally {
      setSending(false);
    }
  };

  const filteredEmails = emails.filter(email => {
    const matchesSearch = !searchTerm ||
      email.subject?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      email.from?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      email.to?.toLowerCase().includes(searchTerm.toLowerCase());
    
    return matchesSearch;
  });

  const handleExport = (format) => {
    if (filteredEmails.length === 0) {
      notificationService.showNotification('No emails to export', 'warning');
      return;
    }

    const exportData = filteredEmails.map(email => ({
      'From': email.from || 'N/A',
      'To': email.to || 'N/A',
      'Subject': email.subject || 'N/A',
      'Date': email.date ? new Date(email.date).toLocaleString() : 'N/A',
      'Folder': email.folder || 'N/A',
    }));

    if (format === 'csv') {
      exportService.exportToCsv(exportData, `emails-${Date.now()}.csv`);
    } else if (format === 'json') {
      exportService.exportToJson(exportData, `emails-${Date.now()}.json`);
    }
  };

  if (loading) {
    return <div className="page-loading">Loading emails...</div>;
  }

  return (
    <div className="emails-page">
      <div className="page-header">
        <h1>Emails</h1>
        <div className="header-actions">
          <button onClick={handleSend} className="glass-button glass-button-primary">
            + Send Email
          </button>
          <div className="folder-selector">
            <select
              value={filters.folder}
              onChange={(e) => setFilters(prev => ({ ...prev, folder: e.target.value }))}
              className="glass-input"
            >
              <option value="inbox">Inbox</option>
              <option value="sent">Sent</option>
              <option value="drafts">Drafts</option>
            </select>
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

      <div className="emails-table-container glass-card">
        <table className="emails-table">
          <thead>
            <tr>
              <th>From</th>
              <th>To</th>
              <th>Subject</th>
              <th>Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredEmails.map((email) => (
              <tr key={email.id}>
                <td>{email.from || 'N/A'}</td>
                <td>{email.to || 'N/A'}</td>
                <td>{email.subject || 'No Subject'}</td>
                <td>{email.date ? new Date(email.date).toLocaleString() : 'N/A'}</td>
                <td>
                  <div className="table-actions">
                    <button onClick={() => handleView(email)} className="icon-button" title="View">
                      👁️
                    </button>
                    {filters.folder === 'inbox' && (
                      <button onClick={() => handleReply(email)} className="icon-button" title="Reply">
                        ↩️
                      </button>
                    )}
                    {email.status === 'pending' || email.status === 'draft' ? (
                      <button onClick={() => handleApprove(email)} className="icon-button" title="Approve">
                        ✅
                      </button>
                    ) : null}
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
          setSelectedEmail(null);
        }}
        title={selectedEmail ? `Email: ${selectedEmail.subject}` : 'Send New Email'}
        size="large"
      >
        {selectedEmail ? (
          <EmailDetail email={selectedEmail} />
        ) : (
          <EmailForm
            onSave={handleSendEmail}
            onCancel={() => {
              setShowModal(false);
            }}
            loading={sending}
          />
        )}
      </Modal>

      <Modal
        isOpen={showReplyModal}
        onClose={() => {
          setShowReplyModal(false);
          setSelectedEmail(null);
        }}
        title={`Reply to: ${selectedEmail?.subject}`}
        size="large"
      >
        <EmailForm
          email={selectedEmail}
          isReply={true}
          onSave={handleReplyEmail}
          onCancel={() => {
            setShowReplyModal(false);
            setSelectedEmail(null);
          }}
          loading={sending}
        />
      </Modal>
    </div>
  );
}

function EmailForm({ email, isReply = false, onSave, onCancel, loading }) {
  const [formData, setFormData] = useState({
    to: '',
    subject: '',
    body: '',
  });

  useEffect(() => {
    if (email && isReply) {
      setFormData({
        to: email.from || '',
        subject: `Re: ${email.subject || ''}`,
        body: `\n\n--- Original Message ---\n${email.body || ''}`,
      });
    }
  }, [email, isReply]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="email-form">
      <div className="form-row">
        <div className="form-group">
          <label>To *</label>
          <input
            type="email"
            name="to"
            value={formData.to}
            onChange={handleChange}
            required
            multiple
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Subject *</label>
          <input
            type="text"
            name="subject"
            value={formData.subject}
            onChange={handleChange}
            required
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Body *</label>
          <textarea
            name="body"
            value={formData.body}
            onChange={handleChange}
            rows={10}
            required
          />
        </div>
      </div>

      <div className="form-actions">
        <button type="button" onClick={onCancel} className="glass-button glass-button-secondary" disabled={loading}>
          Cancel
        </button>
        <button type="submit" className="glass-button glass-button-primary" disabled={loading}>
          {loading ? 'Sending...' : isReply ? 'Send Reply' : 'Send Email'}
        </button>
      </div>
    </form>
  );
}

function EmailDetail({ email }) {
  return (
    <div className="email-detail">
      <div className="email-header">
        <div className="email-meta">
          <p><strong>From:</strong> {email.from || 'N/A'}</p>
          <p><strong>To:</strong> {email.to || 'N/A'}</p>
          <p><strong>Date:</strong> {email.date ? new Date(email.date).toLocaleString() : 'N/A'}</p>
          {email.cc && <p><strong>CC:</strong> {email.cc}</p>}
        </div>
      </div>
      <div className="email-body">
        <h3>{email.subject || 'No Subject'}</h3>
        <div className="email-content">
          {email.body || email.text || 'No content'}
        </div>
      </div>
    </div>
  );
}

export default EmailsPage;
