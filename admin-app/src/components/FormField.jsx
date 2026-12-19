/**
 * Form Field Component
 * Enhanced form field with real-time validation and error display
 */

import React, { useState, useEffect } from 'react';
import './FormField.css';

function FormField({
  label,
  name,
  type = 'text',
  value,
  onChange,
  onBlur,
  placeholder,
  required = false,
  error,
  validationRules = [],
  helpText,
  disabled = false,
  options = [],
  ...props
}) {
  const [touched, setTouched] = useState(false);
  const [localError, setLocalError] = useState(null);

  useEffect(() => {
    if (touched && validationRules.length > 0) {
      // Run validation on value change
      for (const rule of validationRules) {
        const result = rule(value, name);
        if (!result.valid) {
          setLocalError(result.error);
          return;
        }
      }
      setLocalError(null);
    }
  }, [value, touched, validationRules, name]);

  const handleBlur = (e) => {
    setTouched(true);
    if (onBlur) {
      onBlur(e);
    }
  };

  const displayError = error || (touched ? localError : null);
  const showError = Boolean(displayError);

  const controlledProps =
    value !== undefined
      ? { value, onChange: onChange || (() => {}) }
      : { onChange };

  return (
    <div className={`form-field ${showError ? 'has-error' : ''} ${disabled ? 'disabled' : ''}`}>
      <label htmlFor={name}>
        {label}
        {required && <span className="required-indicator">*</span>}
      </label>
      
      {type === 'textarea' ? (
        <textarea
          id={name}
          name={name}
          {...controlledProps}
          onBlur={handleBlur}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          className={showError ? 'error' : ''}
          aria-invalid={showError ? 'true' : 'false'}
          aria-describedby={showError ? `${name}-error` : helpText ? `${name}-help` : undefined}
          {...props}
        />
      ) : type === 'select' ? (
        <select
          id={name}
          name={name}
          {...controlledProps}
          onBlur={handleBlur}
          required={required}
          disabled={disabled}
          className={showError ? 'error' : ''}
          aria-invalid={showError ? 'true' : 'false'}
          aria-describedby={showError ? `${name}-error` : helpText ? `${name}-help` : undefined}
          {...props}
        >
          {placeholder && <option value="">{placeholder}</option>}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={name}
          name={name}
          type={type}
          {...controlledProps}
          onBlur={handleBlur}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          className={showError ? 'error' : ''}
          aria-invalid={showError ? 'true' : 'false'}
          aria-describedby={showError ? `${name}-error` : helpText ? `${name}-help` : undefined}
          {...props}
        />
      )}
      
      {showError && (
        <span id={`${name}-error`} className="error-message" role="alert">
          {displayError}
        </span>
      )}
      
      {!showError && helpText && (
        <span id={`${name}-help`} className="help-text">
          {helpText}
        </span>
      )}
    </div>
  );
}

export default FormField;

