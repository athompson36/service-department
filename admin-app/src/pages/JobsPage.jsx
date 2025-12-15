/**
 * Jobs Page
 * View and manage all jobs
 */

import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import './JobsPage.css';

function JobsPage({ apiKey }) {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    apiService.setApiKey(apiKey);
    loadJobs();
  }, [apiKey]);

  const loadJobs = async () => {
    try {
      const data = await apiService.getJobs();
      setJobs(data || []);
      setLoading(false);
    } catch (error) {
      console.error('Error loading jobs:', error);
      setLoading(false);
    }
  };

  const filteredJobs = jobs.filter(job =>
    job.jobNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    job.customer?.name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return <div className="page-loading">Loading jobs...</div>;
  }

  return (
    <div className="jobs-page">
      <div className="page-header">
        <h1>Jobs</h1>
        <div className="search-box">
          <input
            type="text"
            placeholder="Search jobs..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="jobs-table-container">
        <table className="jobs-table">
          <thead>
            <tr>
              <th>Job #</th>
              <th>Customer</th>
              <th>Status</th>
              <th>Type</th>
              <th>Scheduled</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {filteredJobs.map((job) => (
              <tr key={job.id}>
                <td>{job.jobNumber}</td>
                <td>{job.customer?.name || 'N/A'}</td>
                <td>
                  <span className={`status-badge status-${job.status?.toLowerCase()}`}>
                    {job.status}
                  </span>
                </td>
                <td>{job.jobType}</td>
                <td>{job.scheduledDate ? new Date(job.scheduledDate).toLocaleDateString() : 'N/A'}</td>
                <td>{new Date(job.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default JobsPage;

