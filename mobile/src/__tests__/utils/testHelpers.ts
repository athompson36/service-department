/**
 * Test Helpers for Mobile App
 * Reusable utilities for testing React Native components and services
 */

import React from 'react';
import { render, RenderOptions } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';

/**
 * Render component with navigation
 */
export function renderWithNavigation(
  ui: React.ReactElement,
  options?: RenderOptions
) {
  return render(ui, {
    wrapper: ({ children }) => (
      <NavigationContainer>{children}</NavigationContainer>
    ),
    ...options,
  });
}

/**
 * Mock API response
 */
export function mockApiResponse<T>(data: T, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    data: {
      success: true,
      data,
    },
    json: async () => ({ success: true, data }),
    text: async () => JSON.stringify({ success: true, data }),
  };
}

/**
 * Mock API error response
 */
export function mockApiError(message: string, status = 500) {
  return {
    ok: false,
    status,
    statusText: 'Error',
    data: {
      success: false,
      error: { message },
    },
    json: async () => ({ success: false, error: { message } }),
    text: async () => JSON.stringify({ success: false, error: { message } }),
  };
}

/**
 * Wait for async updates
 */
export function waitForAsync() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Create mock customer
 */
export function createMockCustomer(overrides = {}) {
  return {
    id: '1',
    name: 'Test Customer',
    primaryEmail: 'test@example.com',
    primaryPhone: '555-1234',
    ...overrides,
  };
}

/**
 * Create mock job
 */
export function createMockJob(overrides = {}) {
  return {
    id: '1',
    jobNumber: 'JOB-001',
    customerId: '1',
    status: 'scheduled',
    description: 'Test job',
    jobSiteAddressLine1: '123 Main St',
    city: 'Test City',
    state: 'TS',
    postalCode: '12345',
    ...overrides,
  };
}

/**
 * Create mock invoice
 */
export function createMockInvoice(overrides = {}) {
  return {
    id: '1',
    invoiceNumber: 'INV-001',
    customerId: '1',
    jobId: '1',
    amount: 1000,
    status: 'pending',
    ...overrides,
  };
}

/**
 * Create mock quote
 */
export function createMockQuote(overrides = {}) {
  return {
    id: '1',
    quoteNumber: 'QUO-001',
    customerId: '1',
    jobId: '1',
    amount: 1000,
    status: 'draft',
    ...overrides,
  };
}

/**
 * Create mock employee
 */
export function createMockEmployee(overrides = {}) {
  return {
    id: '1',
    name: 'Test Employee',
    email: 'employee@example.com',
    phone: '555-5678',
    role: 'technician',
    ...overrides,
  };
}

/**
 * Mock AsyncStorage
 */
export function mockAsyncStorage() {
  const store: Record<string, string> = {};
  return {
    getItem: jest.fn((key: string) => Promise.resolve(store[key] || null)),
    setItem: jest.fn((key: string, value: string) => {
      store[key] = value;
      return Promise.resolve();
    }),
    removeItem: jest.fn((key: string) => {
      delete store[key];
      return Promise.resolve();
    }),
    clear: jest.fn(() => {
      Object.keys(store).forEach((key) => delete store[key]);
      return Promise.resolve();
    }),
    getAllKeys: jest.fn(() => Promise.resolve(Object.keys(store))),
    multiGet: jest.fn((keys: string[]) =>
      Promise.resolve(keys.map((key) => [key, store[key] || null]))
    ),
    multiSet: jest.fn((pairs: [string, string][]) => {
      pairs.forEach(([key, value]) => {
        store[key] = value;
      });
      return Promise.resolve();
    }),
    multiRemove: jest.fn((keys: string[]) => {
      keys.forEach((key) => delete store[key]);
      return Promise.resolve();
    }),
  };
}

/**
 * Create mock navigation
 */
export function createMockNavigation() {
  return {
    navigate: jest.fn(),
    goBack: jest.fn(),
    setOptions: jest.fn(),
    setParams: jest.fn(),
    addListener: jest.fn(),
    removeListener: jest.fn(),
    canGoBack: jest.fn(() => true),
    dispatch: jest.fn(),
    reset: jest.fn(),
    isFocused: jest.fn(() => true),
  };
}

/**
 * Create mock route
 */
export function createMockRoute(params = {}) {
  return {
    key: 'test-route',
    name: 'TestScreen',
    params,
  };
}

/**
 * Wait for component to update
 */
export async function waitForUpdate(timeout = 1000) {
  return new Promise((resolve) => setTimeout(resolve, timeout));
}

/**
 * Mock timer functions
 */
export function useFakeTimers() {
  jest.useFakeTimers();
}

export function useRealTimers() {
  jest.useRealTimers();
}

export function advanceTimersByTime(ms: number) {
  jest.advanceTimersByTime(ms);
}

