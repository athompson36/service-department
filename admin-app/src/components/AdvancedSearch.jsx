/**
 * Advanced Search Component
 * Provides accessible filtering and search capabilities with expandable filter options.
 * Supports both `filters` and `fields` props for backward compatibility.
 */

import React, { useState } from 'react';
import './AdvancedSearch.css';

function AdvancedSearch({
  onSearch,
  onFilterChange,
  filters = [],
  fields = [],
  initialFilters = {},
  placeholder = 'Search...',
  showAdvanced = true,
  searchTestId = 'advanced-search-input',
}) {
  const filterDefs = Array.isArray(filters) && filters.length > 0
    ? filters
    : (Array.isArray(fields) ? fields : []);

  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilters, setActiveFilters] = useState(initialFilters || {});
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
          type="search"
          className="search-input"
          data-testid={searchTestId}
          aria-label={placeholder}
          placeholder={placeholder}
          value={searchTerm}
          onChange={(e) => handleSearch(e.target.value)}
        />
        {showAdvanced && filterDefs.length > 0 && (
          <button
            type="button"
            className={`filter-toggle ${showFilters ? 'active' : ''}`}
            onClick={() => setShowFilters(!showFilters)}
            aria-label="Toggle advanced filters"
            aria-expanded={showFilters}
            title="Advanced filters"
          >
            🔍 {activeFilterCount > 0 && <span className="filter-badge">{activeFilterCount}</span>}
          </button>
        )}
        {(searchTerm || activeFilterCount > 0) && (
          <button
            type="button"
            className="clear-search"
            onClick={clearFilters}
            aria-label="Clear search"
            title="Clear search"
          >
            ✕
          </button>
        )}
      </div>

      {showFilters && filterDefs.length > 0 && (
        <div className="filter-panel">
          {filterDefs.map((filter) => (
            <div key={filter.key} className="filter-group">
              <label htmlFor={`filter-${filter.key}`}>{filter.label}</label>
              {filter.type === 'select' ? (
                <select
                  id={`filter-${filter.key}`}
                  value={activeFilters[filter.key] || ''}
                  onChange={(e) => handleFilterChange(filter.key, e.target.value)}
                >
                  <option value="">All</option>
                  {(filter.options || []).map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : filter.type === 'date' ? (
                <input
                  id={`filter-${filter.key}`}
                  type="date"
                  value={activeFilters[filter.key] || ''}
                  onChange={(e) => handleFilterChange(filter.key, e.target.value)}
                />
              ) : filter.type === 'date-range' ? (
                <div className="date-range">
                  <input
                    id={`filter-${filter.key}-start`}
                    type="date"
                    aria-label={`${filter.label} start`}
                    value={activeFilters[`${filter.key}_start`] || ''}
                    onChange={(e) => handleFilterChange(`${filter.key}_start`, e.target.value)}
                  />
                  <span>to</span>
                  <input
                    id={`filter-${filter.key}-end`}
                    type="date"
                    aria-label={`${filter.label} end`}
                    value={activeFilters[`${filter.key}_end`] || ''}
                    onChange={(e) => handleFilterChange(`${filter.key}_end`, e.target.value)}
                  />
                </div>
              ) : (
                <input
                  id={`filter-${filter.key}`}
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
