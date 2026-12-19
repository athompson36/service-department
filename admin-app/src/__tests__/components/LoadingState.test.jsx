/**
 * LoadingState Component Tests
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import LoadingState from '../../components/LoadingState';

describe('LoadingState', () => {
  it('renders loading message', () => {
    render(<LoadingState message="Loading data..." />);
    expect(screen.getByText('Loading data...')).toBeInTheDocument();
  });

  it('renders default message when no message provided', () => {
    render(<LoadingState />);
    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });

  it('renders spinner element', () => {
    const { container } = render(<LoadingState />);
    const spinner = container.querySelector('.loading-spinner');
    expect(spinner).toBeInTheDocument();
  });
});
