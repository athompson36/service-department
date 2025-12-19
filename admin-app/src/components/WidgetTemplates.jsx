/**
 * Widget Templates Component
 * Displays available widget templates for quick widget creation
 */

import React, { useState } from 'react';
import { widgetTemplates, getTemplatesByCategory, getCategories, searchTemplates } from '../services/widgetTemplates';
import './WidgetTemplates.css';

function WidgetTemplates({ onSelectTemplate, onClose }) {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const categories = ['All', ...getCategories()];

  const filteredTemplates = React.useMemo(() => {
    let templates = widgetTemplates;
    
    if (selectedCategory !== 'All') {
      templates = getTemplatesByCategory(selectedCategory);
    }
    
    if (searchQuery.trim()) {
      templates = searchTemplates(searchQuery);
    }
    
    return templates;
  }, [selectedCategory, searchQuery]);

  const handleSelectTemplate = (template) => {
    onSelectTemplate(template.widget);
    if (onClose) onClose();
  };

  return (
    <div className="widget-templates">
      <div className="widget-templates-header">
        <h3>Widget Templates</h3>
        <button className="close-button" onClick={onClose}>✕</button>
      </div>

      <div className="widget-templates-search">
        <input
          type="text"
          placeholder="Search templates..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="search-input"
        />
      </div>

      <div className="widget-templates-categories">
        {categories.map(category => (
          <button
            key={category}
            className={`category-button ${selectedCategory === category ? 'active' : ''}`}
            onClick={() => setSelectedCategory(category)}
          >
            {category}
          </button>
        ))}
      </div>

      <div className="widget-templates-grid">
        {filteredTemplates.length === 0 ? (
          <div className="no-templates">
            <p>No templates found matching your search.</p>
          </div>
        ) : (
          filteredTemplates.map(template => (
            <div
              key={template.id}
              className="widget-template-card"
              onClick={() => handleSelectTemplate(template)}
            >
              <div className="template-icon" style={{ backgroundColor: `${template.widget.color}20`, color: template.widget.color }}>
                {template.widget.icon}
              </div>
              <div className="template-info">
                <h4>{template.name}</h4>
                <p className="template-description">{template.description}</p>
                <span className="template-category">{template.category}</span>
              </div>
              <div className="template-type-badge">
                {template.widget.type.replace('_', ' ')}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default WidgetTemplates;

