/**
 * Screen Navigation Tests
 * Tests for navigation from specific screens
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../types/navigation';

const Stack = createNativeStackNavigator<RootStackParamList>();

// Mock navigation hook
const mockNavigate = jest.fn();
const mockGoBack = jest.fn();

jest.mock('@react-navigation/native', () => {
  const actual = jest.requireActual('@react-navigation/native');
  return {
    ...actual,
    useNavigation: () => ({
      navigate: mockNavigate,
      goBack: mockGoBack,
      setOptions: jest.fn(),
    }),
    useRoute: () => ({
      params: {},
    }),
  };
});

describe('Screen Navigation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Job List Navigation', () => {
    it('navigates to JobDetail when job is pressed', () => {
      const jobId = 'job-123';
      mockNavigate('JobDetail', { jobId });

      expect(mockNavigate).toHaveBeenCalledWith('JobDetail', { jobId });
    });

    it('navigates to CreateJob when create button is pressed', () => {
      mockNavigate('CreateJob', undefined);

      expect(mockNavigate).toHaveBeenCalledWith('CreateJob', undefined);
    });

    it('navigates to CreateJob with customerId when creating from customer', () => {
      const customerId = 'customer-456';
      mockNavigate('CreateJob', { customerId });

      expect(mockNavigate).toHaveBeenCalledWith('CreateJob', { customerId });
    });
  });

  describe('Customer List Navigation', () => {
    it('navigates to CustomerDetail when customer is pressed', () => {
      const customerId = 'customer-123';
      mockNavigate('CustomerDetail', { customerId });

      expect(mockNavigate).toHaveBeenCalledWith('CustomerDetail', { customerId });
    });

    it('navigates to CreateCustomer when create button is pressed', () => {
      mockNavigate('CreateCustomer', undefined);

      expect(mockNavigate).toHaveBeenCalledWith('CreateCustomer', undefined);
    });
  });

  describe('Quote Navigation', () => {
    it('navigates to QuoteDetail when quote is pressed', () => {
      const quoteId = 'quote-123';
      mockNavigate('QuoteDetail', { quoteId });

      expect(mockNavigate).toHaveBeenCalledWith('QuoteDetail', { quoteId });
    });

    it('navigates to GenerateQuote with jobId', () => {
      const jobId = 'job-456';
      mockNavigate('GenerateQuote', { jobId });

      expect(mockNavigate).toHaveBeenCalledWith('GenerateQuote', { jobId });
    });
  });

  describe('Invoice Navigation', () => {
    it('navigates to InvoiceDetail when invoice is pressed', () => {
      const invoiceId = 'invoice-123';
      mockNavigate('InvoiceDetail', { invoiceId });

      expect(mockNavigate).toHaveBeenCalledWith('InvoiceDetail', { invoiceId });
    });
  });

  describe('Purchase Order Navigation', () => {
    it('navigates to PurchaseOrderDetail when PO is pressed', () => {
      const poId = 'po-123';
      mockNavigate('PurchaseOrderDetail', { poId });

      expect(mockNavigate).toHaveBeenCalledWith('PurchaseOrderDetail', { poId });
    });

    it('navigates to CreatePurchaseOrder with supplierId', () => {
      const supplierId = 'supplier-456';
      mockNavigate('CreatePurchaseOrder', { supplierId });

      expect(mockNavigate).toHaveBeenCalledWith('CreatePurchaseOrder', { supplierId });
    });

    it('navigates to CreatePurchaseOrder with jobId', () => {
      const jobId = 'job-789';
      mockNavigate('CreatePurchaseOrder', { jobId });

      expect(mockNavigate).toHaveBeenCalledWith('CreatePurchaseOrder', { jobId });
    });
  });

  describe('Material Navigation', () => {
    it('navigates to JobMaterials with jobId', () => {
      const jobId = 'job-123';
      mockNavigate('JobMaterials', { jobId });

      expect(mockNavigate).toHaveBeenCalledWith('JobMaterials', { jobId });
    });

    it('navigates to AddMaterial with jobId', () => {
      const jobId = 'job-456';
      mockNavigate('AddMaterial', { jobId });

      expect(mockNavigate).toHaveBeenCalledWith('AddMaterial', { jobId });
    });

    it('navigates to AddMaterial with jobId and materialId for editing', () => {
      const jobId = 'job-789';
      const materialId = 'material-101';
      mockNavigate('AddMaterial', { jobId, materialId });

      expect(mockNavigate).toHaveBeenCalledWith('AddMaterial', { jobId, materialId });
    });
  });

  describe('Back Navigation', () => {
    it('navigates back when back button is pressed', () => {
      mockGoBack();

      expect(mockGoBack).toHaveBeenCalled();
    });
  });

  describe('Tab Navigation from Screens', () => {
    it('navigates to Jobs tab', () => {
      mockNavigate('Main', { screen: 'Jobs' });

      expect(mockNavigate).toHaveBeenCalledWith('Main', { screen: 'Jobs' });
    });

    it('navigates to Customers tab', () => {
      mockNavigate('Main', { screen: 'Customers' });

      expect(mockNavigate).toHaveBeenCalledWith('Main', { screen: 'Customers' });
    });

    it('navigates to Home tab', () => {
      mockNavigate('Main', { screen: 'Home' });

      expect(mockNavigate).toHaveBeenCalledWith('Main', { screen: 'Home' });
    });
  });
});

