/**
 * SMS Service
 * API functions for sending SMS messages
 */

import apiClient from '../config/api';
import { ApiResponse } from '../types';
import { Linking, Platform } from 'react-native';

export interface SendSMSData {
  phoneNumber: string;
  message: string;
  customerId?: string;
}

export interface SendSMSResult {
  messageSid?: string;
  phoneNumber: string;
  customerId?: string | null;
}

export const smsService = {
  /**
   * Send SMS via backend API (Twilio)
   */
  async sendSMS(data: SendSMSData): Promise<SendSMSResult> {
    const response = await apiClient.post<ApiResponse<SendSMSResult>>(
      '/intake/send-sms',
      data
    );
    return response.data.data;
  },

  /**
   * Open native SMS app with pre-filled message
   * This is a fallback when backend SMS is not configured
   */
  async openNativeSMS(phoneNumber: string, message: string): Promise<boolean> {
    try {
      // Format phone number (remove non-digits)
      const cleanPhone = phoneNumber.replace(/\D/g, '');
      
      // Use sms: protocol to open native SMS app
      const smsUrl = `sms:${cleanPhone}${Platform.OS === 'ios' ? '&' : '?'}body=${encodeURIComponent(message)}`;
      
      const canOpen = await Linking.canOpenURL(smsUrl);
      if (canOpen) {
        await Linking.openURL(smsUrl);
        return true;
      } else {
        // Fallback to tel: if sms: not supported
        const telUrl = `tel:${cleanPhone}`;
        await Linking.openURL(telUrl);
        return false;
      }
    } catch (error) {
      console.error('Error opening native SMS:', error);
      return false;
    }
  },

  /**
   * Check if SMS service is configured on backend
   */
  async checkSMSStatus(): Promise<{ configured: boolean }> {
    try {
      // Try to send a test request to see if SMS is configured
      // We'll use a simple endpoint check
      const response = await apiClient.get<ApiResponse<{ configured: boolean }>>(
        '/intake/sms-status'
      );
      return response.data.data;
    } catch (error) {
      // If endpoint doesn't exist, assume not configured
      return { configured: false };
    }
  },
};









