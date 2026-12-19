/**
 * Sync Service
 * Handles syncing local changes to the server when connection is restored
 */

import { localStorageService, SyncQueueItem } from './localStorageService';
import { jobService } from './jobService';
import { customerService } from './customerService';
import { quoteService } from './quoteService';
import { invoiceService } from './invoiceService';
import apiClient from '../config/api';

export const syncService = {
  /**
   * Sync all pending changes to the server
   */
  async syncAll(): Promise<{ success: number; failed: number }> {
    const queue = await localStorageService.getSyncQueue();
    if (queue.length === 0) {
      return { success: 0, failed: 0 };
    }

    let success = 0;
    let failed = 0;
    const remaining: SyncQueueItem[] = [];

    for (const item of queue) {
      try {
        await this.syncItem(item);
        success++;
      } catch (error) {
        console.error(`Failed to sync ${item.entity} ${item.id}:`, error);
        remaining.push(item);
        failed++;
      }
    }

    // Update sync queue with remaining items
    await localStorageService.clearSyncQueue();
    for (const item of remaining) {
      await localStorageService.addToSyncQueue(item);
    }

    return { success, failed };
  },

  /**
   * Sync a single item from the queue
   */
  async syncItem(item: SyncQueueItem): Promise<void> {
    switch (item.entity) {
      case 'job':
        if (item.type === 'create') {
          // Create job on server
          const job = await jobService.createJob(item.data);
          // Update local storage with server ID
          const jobs = await localStorageService.getJobs();
          const localIndex = jobs.findIndex(j => j.id === item.id);
          if (localIndex >= 0) {
            jobs[localIndex] = job;
            await localStorageService.saveJobs(jobs);
          }
        } else if (item.type === 'update') {
          await jobService.updateJob(item.id, item.data);
        } else if (item.type === 'delete') {
          await jobService.deleteJob(item.id);
        }
        break;

      case 'customer':
        if (item.type === 'create') {
          // Create customer on server
          const customer = await customerService.createCustomer(item.data);
          // Update local storage with server ID
          const customers = await localStorageService.getCustomers();
          const localIndex = customers.findIndex(c => c.id === item.id);
          if (localIndex >= 0) {
            customers[localIndex] = customer;
            await localStorageService.saveCustomers(customers);
          }
        } else if (item.type === 'update') {
          await customerService.updateCustomer(item.id, item.data);
        } else if (item.type === 'delete') {
          await customerService.deleteCustomer(item.id);
        }
        break;

      case 'quote':
        if (item.type === 'create') {
          // Quotes are typically created from jobs, so this might not be needed
          // But we'll handle it for completeness
          console.warn('Quote creation sync not fully implemented');
        } else if (item.type === 'update') {
          await quoteService.updateQuote(item.id, item.data);
        }
        break;

      case 'invoice':
        if (item.type === 'update') {
          await invoiceService.updateInvoice(item.id, item.data);
        }
        break;
    }
  },

  /**
   * Check if server is available
   */
  async isServerAvailable(): Promise<boolean> {
    try {
      await apiClient.get('/health');
      return true;
    } catch {
      return false;
    }
  },

  /**
   * Sync all data from server (full refresh)
   */
  async syncFromServer(): Promise<void> {
    try {
      // Fetch all data from server
      const [jobs, customers] = await Promise.all([
        jobService.getJobs(),
        customerService.getCustomers(),
      ]);

      // Save to local storage
      await Promise.all([
        localStorageService.saveJobs(jobs),
        localStorageService.saveCustomers(customers),
      ]);

      // Try to fetch quotes and invoices if available
      try {
        const quotes = await quoteService.getQuotes();
        await localStorageService.saveQuotes(quotes);
      } catch (error) {
        console.warn('Failed to sync quotes:', error);
      }

      try {
        const invoices = await invoiceService.getInvoices();
        await localStorageService.saveInvoices(invoices);
      } catch (error) {
        console.warn('Failed to sync invoices:', error);
      }
    } catch (error) {
      console.error('Failed to sync from server:', error);
      throw error;
    }
  },

  /**
   * Background sync - attempts to sync when app comes to foreground
   */
  async backgroundSync(): Promise<void> {
    try {
      // Check if online
      const { checkServerStatus } = await import('./connectionService');
      const status = await checkServerStatus();
      if (!status?.isOnline) {
        return;
      }

      // Sync pending changes first
      await this.syncAll();

      // Then sync from server
      await this.syncFromServer();
    } catch (error) {
      console.warn('Background sync failed:', error);
      // Don't throw - background sync failures shouldn't break the app
    }
  },

  /**
   * Start periodic background sync
   */
  startPeriodicSync(intervalMs: number = 5 * 60 * 1000): () => void {
    let intervalId: NodeJS.Timeout | null = null;

    const sync = async () => {
      try {
        await this.backgroundSync();
      } catch (error) {
        console.warn('Periodic sync failed:', error);
      }
    };

    // Initial sync
    sync();

    // Set up interval
    intervalId = setInterval(sync, intervalMs);

    // Return cleanup function
    return () => {
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };
  },
};

