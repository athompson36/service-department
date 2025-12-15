/**
 * Employees Page
 * View and manage all employees
 */

import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import './EmployeesPage.css';

function EmployeesPage({ apiKey }) {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    apiService.setApiKey(apiKey);
    loadEmployees();
  }, [apiKey]);

  const loadEmployees = async () => {
    try {
      const data = await apiService.getEmployees();
      setEmployees(data || []);
      setLoading(false);
    } catch (error) {
      console.error('Error loading employees:', error);
      setLoading(false);
    }
  };

  const filteredEmployees = employees.filter(employee =>
    employee.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    employee.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return <div className="page-loading">Loading employees...</div>;
  }

  return (
    <div className="employees-page">
      <div className="page-header">
        <h1>Employees</h1>
        <div className="search-box">
          <input
            type="text"
            placeholder="Search employees..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="employees-grid">
        {filteredEmployees.map((employee) => (
          <div key={employee.id} className="employee-card">
            <h3>{employee.name}</h3>
            <div className="employee-info">
              <p><strong>Email:</strong> {employee.email}</p>
              <p><strong>Role:</strong> <span className={`role-badge role-${employee.role}`}>{employee.role}</span></p>
              <p><strong>Phone:</strong> {employee.phone || 'N/A'}</p>
              {employee.hourlyRate && (
                <p><strong>Hourly Rate:</strong> ${employee.hourlyRate}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default EmployeesPage;

