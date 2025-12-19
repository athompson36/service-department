/**
 * OfflineIndicator Component Tests
 */

import React from 'react';
import { render, screen } from '@testing-library/react-native';
import OfflineIndicator from '../../components/OfflineIndicator';

describe('OfflineIndicator', () => {
  it('renders when offline', () => {
    render(<OfflineIndicator isOffline={true} />);
    expect(screen.getByText(/offline/i)).toBeTruthy();
  });

  it('does not render when online', () => {
    const { queryByText } = render(<OfflineIndicator isOffline={false} />);
    expect(queryByText(/offline/i)).toBeNull();
  });

  it('renders reconnecting message when reconnecting', () => {
    render(<OfflineIndicator isOffline={true} isReconnecting={true} />);
    expect(screen.getByText(/reconnecting/i)).toBeTruthy();
  });
});

