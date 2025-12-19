/**
 * Local Storage Service
 * Handles local caching and sync of app data
 * All data is stored locally first, then synced to server
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Job, Customer, Quote, Invoice } from '../types';

const STORAGE_KEYS = {
  JOBS: '@service_department:jobs',
  CUSTOMERS: '@service_department:customers',
  QUOTES: '@service_department:quotes',
  INVOICES: '@service_department:invoices',
  LAST_SYNC: '@service_department:last_sync',
  SYNC_QUEUE: '@service_department:sync_queue',
};

export interface SyncQueueItem {
  type: 'create' | 'update' | 'delete';
  entity: 'job' | 'customer' | 'quote' | 'invoice';
  id: string;
  data: any;
  timestamp: string;
}

export const localStorageService = {
  /**
   * Save jobs locally
   */
  async saveJobs(jobs: Job[]): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.JOBS, JSON.stringify(jobs));
      await AsyncStorage.setItem(`${STORAGE_KEYS.LAST_SYNC}:jobs`, new Date().toISOString());
    } catch (error) {
      console.error('Error saving jobs locally:', error);
    }
  },

  /**
   * Get jobs from local storage
   */
  async getJobs(): Promise<Job[]> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.JOBS);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.error('Error reading jobs from local storage:', error);
      return [];
    }
  },

  /**
   * Save customers locally
   */
  async saveCustomers(customers: Customer[]): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(customers));
      await AsyncStorage.setItem(`${STORAGE_KEYS.LAST_SYNC}:customers`, new Date().toISOString());
    } catch (error) {
      console.error('Error saving customers locally:', error);
    }
  },

  /**
   * Get customers from local storage
   */
  async getCustomers(): Promise<Customer[]> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.CUSTOMERS);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.error('Error reading customers from local storage:', error);
      return [];
    }
  },

  /**
   * Save quotes locally
   */
  async saveQuotes(quotes: Quote[]): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.QUOTES, JSON.stringify(quotes));
      await AsyncStorage.setItem(`${STORAGE_KEYS.LAST_SYNC}:quotes`, new Date().toISOString());
    } catch (error) {
      console.error('Error saving quotes locally:', error);
    }
  },

  /**
   * Get quotes from local storage
   */
  async getQuotes(): Promise<Quote[]> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.QUOTES);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.error('Error reading quotes from local storage:', error);
      return [];
    }
  },

  /**
   * Save invoices locally
   */
  async saveInvoices(invoices: Invoice[]): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.INVOICES, JSON.stringify(invoices));
      await AsyncStorage.setItem(`${STORAGE_KEYS.LAST_SYNC}:invoices`, new Date().toISOString());
    } catch (error) {
      console.error('Error saving invoices locally:', error);
    }
  },

  /**
   * Get invoices from local storage
   */
  async getInvoices(): Promise<Invoice[]> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.INVOICES);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.error('Error reading invoices from local storage:', error);
      return [];
    }
  },

  /**
   * Add item to sync queue (for offline changes)
   */
  async addToSyncQueue(item: SyncQueueItem): Promise<void> {
    try {
      const queue = await this.getSyncQueue();
      queue.push(item);
      await AsyncStorage.setItem(STORAGE_KEYS.SYNC_QUEUE, JSON.stringify(queue));
    } catch (error) {
      console.error('Error adding to sync queue:', error);
    }
  },

  /**
   * Get sync queue
   */
  async getSyncQueue(): Promise<SyncQueueItem[]> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.SYNC_QUEUE);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.error('Error reading sync queue:', error);
      return [];
    }
  },

  /**
   * Clear sync queue
   */
  async clearSyncQueue(): Promise<void> {
    try {
      await AsyncStorage.removeItem(STORAGE_KEYS.SYNC_QUEUE);
    } catch (error) {
      console.error('Error clearing sync queue:', error);
    }
  },

  /**
   * Get last sync time for an entity
   */
  async getLastSync(entity: 'jobs' | 'customers' | 'quotes' | 'invoices'): Promise<Date | null> {
    try {
      const timestamp = await AsyncStorage.getItem(`${STORAGE_KEYS.LAST_SYNC}:${entity}`);
      return timestamp ? new Date(timestamp) : null;
    } catch (error) {
      console.error('Error reading last sync time:', error);
      return null;
    }
  },

  /**
   * Clear all local data (use with caution)
   */
  async clearAll(): Promise<void> {
    try {
      await AsyncStorage.multiRemove([
        STORAGE_KEYS.JOBS,
        STORAGE_KEYS.CUSTOMERS,
        STORAGE_KEYS.QUOTES,
        STORAGE_KEYS.INVOICES,
        STORAGE_KEYS.SYNC_QUEUE,
      ]);
    } catch (error) {
      console.error('Error clearing local storage:', error);
    }
  },

  /**
   * Generic get item (for use by other services)
   */
  async getItem(key: string): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(key);
    } catch (error) {
      console.error(`Error getting item ${key}:`, error);
      return null;
    }
  },

  /**
   * Generic set item (for use by other services)
   */
  async setItem(key: string, value: string): Promise<void> {
    try {
      await AsyncStorage.setItem(key, value);
    } catch (error) {
      console.error(`Error setting item ${key}:`, error);
    }
  },

  /**
   * Generic remove item (for use by other services)
   */
  async removeItem(key: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(key);
    } catch (error) {
      console.error(`Error removing item ${key}:`, error);
    }
  },
};









