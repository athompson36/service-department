/**
 * Advanced Search Component
 * Provides advanced filtering and search capabilities with expandable filter options
 * 
 * @component
 * @param {Function} onSearch - Callback when search term or filters change
 * @param {Function} [onFilterChange] - Callback when filters change independently
 * @param {Array<Object>} [filters=[]] - Array of filter field definitions
 * @param {string} [placeholder='Search...'] - Placeholder text for search input
 * @param {boolean} [showAdvanced=true] - Whether to show advanced filter toggle
 * @returns {React.ReactElement} Advanced search component
 * 
 * @example
 * <AdvancedSearch
 *   onSearch={(term, filters) => handleSearch(term, filters)}
 *   filters={[
 *     { key: 'status', label: 'Status', type: 'select', options: [...] }
 *   ]}
 *   placeholder="Search customers..."
 * />
 */

import React, { useState } from 'react';
import './AdvancedSearch.css';

function AdvancedSearch({ 
  onSearch, 
  onFilterChange, 
  filters = [],
  placeholder = 'Search...',
  showAdvanced = true 
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilters, setActiveFilters] = useState({});
  const [showFilters, setShowFilters] = useState(false);

  const handleSearch = (value) => {
    setSearchTerm(value);
    if (onSearch) {
      onSearch(value, activeFilters);
    }
  };

  const handleFilterChange = (filterKey, filterValue) => {
    const newFilters = {
      ...activeFilters,
      [filterKey]: filterValue,
    };
    // Remove filter if value is empty
    if (!filterValue || filterValue === '') {
      delete newFilters[filterKey];
    }
    setActiveFilters(newFilters);
    if (onFilterChange) {
      onFilterChange(newFilters);
    }
    if (onSearch) {
      onSearch(searchTerm, newFilters);
    }
  };

  const clearFilters = () => {
    setActiveFilters({});
    setSearchTerm('');
    if (onFilterChange) {
      onFilterChange({});
    }
    if (onSearch) {
      onSearch('', {});
    }
  };

  const activeFilterCount = Object.keys(activeFilters).length;

  return (
    <div className="advanced-search">
      <div className="search-input-container">
        <input
          type="text"
          className="search-input"
          placeholder={placeholder}
          value={searchTerm}
          onChange={(e) => handleSearch(e.target.value)}
        />
        {showAdvanced && filters.length > 0 && (
          <button
            className={`filter-toggle ${showFilters ? 'active' : ''}`}
            onClick={() => setShowFilters(!showFilters)}
            title="Advanced filters"
          >
            🔍 {activeFilterCount > 0 && <span className="filter-badge">{activeFilterCount}</span>}
          </button>
        )}
        {(searchTerm || activeFilterCount > 0) && (
          <button
            className="clear-search"
            onClick={clearFilters}
            title="Clear search"
          >
            ✕
          </button>
        )}
      </div>

      {showFilters && filters.length > 0 && (
        <div className="filter-panel">
          {filters.map((filter) => (
            <div key={filter.key} className="filter-group">
              <label>{filter.label}</label>
              {filter.type === 'select' ? (
                <select
                  value={activeFilters[filter.key] || ''}
                  onChange={(e) => handleFilterChange(filter.key, e.target.value)}
                >
                  <option value="">All</option>
                  {filter.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : filter.type === 'date' ? (
                <input
                  type="date"
                  value={activeFilters[filter.key] || ''}
                  onChange={(e) => handleFilterChange(filter.key, e.target.value)}
                />
              ) : filter.type === 'date-range' ? (
                <div className="date-range">
                  <input
                    type="date"
                    placeholder="Start"
                    value={activeFilters[`${filter.key}_start`] || ''}
                    onChange={(e) => handleFilterChange(`${filter.key}_start`, e.target.value)}
                  />
                  <span>to</span>
                  <input
                    type="date"
                    placeholder="End"
                    value={activeFilters[`${filter.key}_end`] || ''}
                    onChange={(e) => handleFilterChange(`${filter.key}_end`, e.target.value)}
                  />
                </div>
              ) : (
                <input
                  type="text"
                  placeholder={filter.placeholder}
                  value={activeFilters[filter.key] || ''}
                  onChange={(e) => handleFilterChange(filter.key, e.target.value)}
                />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default AdvancedSearch;






