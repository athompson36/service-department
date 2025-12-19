/**
 * LoadingState Component Tests
 */

import React from 'react';
import { render, screen } from '@testing-library/react-native';
import LoadingState from '../../components/LoadingState';

describe('LoadingState', () => {
  it('renders loading message', () => {
    render(<LoadingState message="Loading data..." />);
    expect(screen.getByText('Loading data...')).toBeTruthy();
  });

  it('renders default message when no message provided', () => {
    render(<LoadingState />);
    expect(screen.getByText(/loading/i)).toBeTruthy();
  });

  it('renders activity indicator', () => {
    const { getByTestId } = render(<LoadingState />);
    expect(getByTestId('activity-indicator')).toBeTruthy();
  });
});

