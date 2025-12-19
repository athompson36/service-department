/**
 * EmptyState Component Tests
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import EmptyState from '../../components/EmptyState';

describe('EmptyState', () => {
  it('renders default title', () => {
    render(<EmptyState />);
    expect(screen.getByText('No items found')).toBeInTheDocument();
  });

  it('renders custom title', () => {
    render(<EmptyState title="No customers found" />);
    expect(screen.getByText('No customers found')).toBeInTheDocument();
  });

  it('renders custom icon', () => {
    const { container } = render(<EmptyState icon="🔍" />);
    expect(container.querySelector('.empty-icon')).toHaveTextContent('🔍');
  });

  it('renders default icon when not provided', () => {
    const { container } = render(<EmptyState />);
    expect(container.querySelector('.empty-icon')).toHaveTextContent('📭');
  });

  it('renders message when provided', () => {
    render(<EmptyState message="Start by creating your first customer" />);
    expect(screen.getByText('Start by creating your first customer')).toBeInTheDocument();
  });

  it('does not render message when not provided', () => {
    const { container } = render(<EmptyState />);
    expect(container.querySelector('.empty-message')).not.toBeInTheDocument();
  });

  it('renders action button when onAction and actionLabel are provided', () => {
    const onAction = jest.fn();
    render(<EmptyState onAction={onAction} actionLabel="Create New" />);
    expect(screen.getByText('Create New')).toBeInTheDocument();
  });

  it('calls onAction when action button is clicked', () => {
    const onAction = jest.fn();
    render(<EmptyState onAction={onAction} actionLabel="Create New" />);
    const button = screen.getByText('Create New');
    fireEvent.click(button);
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('does not render action button when onAction is not provided', () => {
    render(<EmptyState actionLabel="Create New" />);
    expect(screen.queryByText('Create New')).not.toBeInTheDocument();
  });

  it('does not render action button when actionLabel is not provided', () => {
    const onAction = jest.fn();
    render(<EmptyState onAction={onAction} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('renders children when provided', () => {
    render(
      <EmptyState>
        <div>Custom content</div>
      </EmptyState>
    );
    expect(screen.getByText('Custom content')).toBeInTheDocument();
  });
});

