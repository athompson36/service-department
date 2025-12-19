/**
 * FormField Component Tests
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import FormField from '../../components/FormField';

describe('FormField', () => {
  it('renders label', () => {
    render(<FormField label="Test Label" name="test" />);
    expect(screen.getByText('Test Label')).toBeInTheDocument();
  });

  it('renders input field', () => {
    render(<FormField label="Test" name="test" />);
    expect(screen.getByLabelText('Test')).toBeInTheDocument();
  });

  it('renders error message when error is provided', () => {
    render(<FormField label="Test" name="test" error="Error message" />);
    expect(screen.getByText('Error message')).toBeInTheDocument();
  });

  it('does not render error when error is not provided', () => {
    render(<FormField label="Test" name="test" />);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('calls onChange when input value changes', () => {
    const onChange = jest.fn();
    render(<FormField label="Test" name="test" onChange={onChange} />);
    const input = screen.getByLabelText('Test');
    fireEvent.change(input, { target: { value: 'new value' } });
    expect(onChange).toHaveBeenCalled();
  });

  it('renders required indicator when required', () => {
    render(<FormField label="Test" name="test" required />);
    const input = screen.getByLabelText(/test/i);
    expect(input).toHaveAttribute('required');
  });

  it('renders textarea when type is textarea', () => {
    render(<FormField label="Test" name="test" type="textarea" />);
    expect(screen.getByLabelText('Test').tagName).toBe('TEXTAREA');
  });

  it('renders select when type is select', () => {
    render(
      <FormField label="Test" name="test" type="select">
        <option value="1">Option 1</option>
        <option value="2">Option 2</option>
      </FormField>
    );
    expect(screen.getByLabelText('Test').tagName).toBe('SELECT');
  });

  it('renders help text when provided', () => {
    render(<FormField label="Test" name="test" helpText="Help text" />);
    expect(screen.getByText('Help text')).toBeInTheDocument();
  });
});

