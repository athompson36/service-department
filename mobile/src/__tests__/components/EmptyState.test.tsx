/**
 * EmptyState Component Tests
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { EmptyState } from '../../components/EmptyState';

describe('EmptyState', () => {
  it('renders default title and message', () => {
    render(<EmptyState />);
    expect(screen.getByText('No items found')).toBeTruthy();
    expect(screen.getByText('There are no items to display.')).toBeTruthy();
  });

  it('renders custom title', () => {
    render(<EmptyState title="No customers found" />);
    expect(screen.getByText('No customers found')).toBeTruthy();
  });

  it('renders custom message', () => {
    render(<EmptyState message="Start by creating your first customer" />);
    expect(screen.getByText('Start by creating your first customer')).toBeTruthy();
  });

  it('renders custom icon', () => {
    const { getByText } = render(<EmptyState icon="🔍" />);
    expect(getByText('🔍')).toBeTruthy();
  });

  it('renders default icon when not provided', () => {
    const { getByText } = render(<EmptyState />);
    expect(getByText('📭')).toBeTruthy();
  });

  it('renders action button when onAction and actionLabel are provided', () => {
    const onAction = jest.fn();
    render(<EmptyState onAction={onAction} actionLabel="Create New" />);
    expect(screen.getByText('Create New')).toBeTruthy();
  });

  it('calls onAction when action button is pressed', () => {
    const onAction = jest.fn();
    render(<EmptyState onAction={onAction} actionLabel="Create New" />);
    const button = screen.getByText('Create New');
    fireEvent.press(button);
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('does not render action button when onAction is not provided', () => {
    render(<EmptyState actionLabel="Create New" />);
    expect(screen.queryByText('Create New')).toBeNull();
  });

  it('does not render action button when actionLabel is not provided', () => {
    const onAction = jest.fn();
    render(<EmptyState onAction={onAction} />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});

