/**
 * Error Boundary Component
 * Catches React errors in child components and displays a fallback UI
 * 
 * @component
 * @class
 * @extends {React.Component}
 * 
 * @property {React.ReactNode} children - Child components to wrap
 * 
 * @example
 * <ErrorBoundary>
 *   <App />
 * </ErrorBoundary>
 */

import React from 'react';
import logger from '../services/logger';

const log = logger.withContext('ErrorBoundary');

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    log.error('Error caught by boundary', error, errorInfo);
    this.setState({
      error,
      errorInfo,
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100vh',
          padding: '40px',
          backgroundColor: '#0a0a0a',
          color: '#fff',
          fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif',
        }}>
          <h1 style={{ fontSize: '24px', marginBottom: '16px' }}>⚠️ Something went wrong</h1>
          <p style={{ marginBottom: '24px', color: '#888' }}>
            The application encountered an error. Please check the console for details.
          </p>
          <button
            onClick={() => {
              this.setState({ hasError: false, error: null, errorInfo: null });
              window.location.reload();
            }}
            style={{
              padding: '12px 24px',
              backgroundColor: '#007AFF',
              color: '#fff',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
              fontSize: '14px',
            }}
          >
            Reload App
          </button>
          {process.env.NODE_ENV === 'development' && this.state.error && (
            <details style={{ marginTop: '24px', maxWidth: '800px' }}>
              <summary style={{ cursor: 'pointer', color: '#007AFF' }}>Error Details</summary>
              <pre style={{
                marginTop: '16px',
                padding: '16px',
                backgroundColor: '#1a1a1a',
                borderRadius: '8px',
                overflow: 'auto',
                fontSize: '12px',
              }}>
                {this.state.error.toString()}
                {this.state.errorInfo?.componentStack}
              </pre>
            </details>
          )}
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;






