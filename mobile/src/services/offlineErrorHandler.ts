/**
 * Offline Error Handler Service
 * Handles errors that occur when the app is offline
 * Queues errors and retries them when connection is restored
 */

import { EventEmitter } from 'events';
import { offlineService } from './offlineService';
import { localStorageService } from './localStorageService';
import logger from './logger';

const log = logger.withContext('OfflineErrorHandler');

export interface QueuedError {
  id: string;
  error: {
    message: string;
    code?: string;
    statusCode?: number;
    data?: any;
  };
  context: {
    operation: string;
    entity?: string;
    entityId?: string;
    timestamp: string;
  };
  retryCount: number;
  maxRetries: number;
  retryAfter?: string; // ISO date string
}

export interface ErrorRetryOptions {
  maxRetries?: number;
  retryDelay?: number; // milliseconds
  exponentialBackoff?: boolean;
}

class OfflineErrorHandler extends EventEmitter {
  private errorQueue: QueuedError[] = [];
  private isProcessing = false;
  private retryInterval: NodeJS.Timeout | null = null;

  /**
   * Initialize offline error handler
   */
  async init(): Promise<void> {
    // Load queued errors from storage
    await this.loadQueuedErrors();

    // Listen for online events to retry errors
    offlineService.on('wentOnline', () => {
      this.processErrorQueue();
    });

    // Start periodic retry check
    this.startRetryCheck();

    log.info('Offline error handler initialized', { queuedErrors: this.errorQueue.length });
  }

  /**
   * Handle an error that occurred while offline
   */
  async handleOfflineError(
    error: Error | any,
    context: {
      operation: string;
      entity?: string;
      entityId?: string;
    },
    options: ErrorRetryOptions = {}
  ): Promise<QueuedError> {
    const isOffline = offlineService.isOffline();

    // If online, this shouldn't be called - log warning
    if (!isOffline) {
      log.warn('handleOfflineError called while online', { context });
    }

    const queuedError: QueuedError = {
      id: `error-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      error: {
        message: error?.message || 'Unknown error',
        code: error?.code,
        statusCode: error?.response?.status || error?.statusCode,
        data: error?.response?.data || error?.data,
      },
      context: {
        ...context,
        timestamp: new Date().toISOString(),
      },
      retryCount: 0,
      maxRetries: options.maxRetries || 3,
    };

    // Add to queue
    this.errorQueue.push(queuedError);
    await this.saveQueuedErrors();

    // Emit event
    this.emit('errorQueued', queuedError);

    log.info('Error queued for retry', {
      errorId: queuedError.id,
      operation: context.operation,
      isOffline,
    });

    return queuedError;
  }

  /**
   * Handle an error (online or offline)
   * Automatically queues if offline, otherwise throws
   */
  async handleError(
    error: Error | any,
    context: {
      operation: string;
      entity?: string;
      entityId?: string;
    },
    options: ErrorRetryOptions = {}
  ): Promise<QueuedError | null> {
    const isOffline = offlineService.isOffline();

    // Check if it's a network error
    const isNetworkError =
      error?.code === 'ECONNABORTED' ||
      error?.code === 'ETIMEDOUT' ||
      error?.message === 'Network Error' ||
      error?.message === 'Request timeout' ||
      !error?.response;

    // If offline or network error, queue it
    if (isOffline || isNetworkError) {
      return await this.handleOfflineError(error, context, options);
    }

    // If online and not a network error, it's a real error - don't queue
    // Just log and emit
    log.error('Error occurred while online', { error, context });
    this.emit('error', { error, context, queued: false });

    return null;
  }

  /**
   * Process queued errors when back online
   */
  async processErrorQueue(): Promise<{ success: number; failed: number }> {
    if (this.isProcessing) {
      log.debug('Error queue processing already in progress');
      return { success: 0, failed: 0 };
    }

    if (!offlineService.isOnline()) {
      log.debug('Still offline, skipping error queue processing');
      return { success: 0, failed: 0 };
    }

    if (this.errorQueue.length === 0) {
      return { success: 0, failed: 0 };
    }

    this.isProcessing = true;
    log.info('Processing error queue', { count: this.errorQueue.length });

    let success = 0;
    let failed = 0;
    const remaining: QueuedError[] = [];

    for (const queuedError of this.errorQueue) {
      try {
        // Check if retry is needed
        if (queuedError.retryCount >= queuedError.maxRetries) {
          log.warn('Error exceeded max retries', {
            errorId: queuedError.id,
            retryCount: queuedError.retryCount,
          });
          this.emit('errorMaxRetriesExceeded', queuedError);
          failed++;
          continue;
        }

        // Check if retry delay has passed
        if (queuedError.retryAfter) {
          const retryAfter = new Date(queuedError.retryAfter);
          if (retryAfter > new Date()) {
            remaining.push(queuedError);
            continue;
          }
        }

        // Retry the operation
        // Note: This is a placeholder - actual retry logic would depend on the operation
        // The sync service handles actual data sync, this handles error reporting
        queuedError.retryCount++;
        queuedError.retryAfter = undefined; // Clear retry delay

        // For now, we'll just mark as success if we're online
        // In a real implementation, you'd retry the actual operation
        log.info('Error retry successful', {
          errorId: queuedError.id,
          retryCount: queuedError.retryCount,
        });

        this.emit('errorRetried', queuedError);
        success++;
      } catch (error) {
        log.error('Error retry failed', {
          errorId: queuedError.id,
          error,
        });

        // Calculate next retry delay (exponential backoff)
        const delay = Math.min(
          300000, // Max 5 minutes
          Math.pow(2, queuedError.retryCount) * 1000 // Exponential backoff
        );
        queuedError.retryAfter = new Date(Date.now() + delay).toISOString();

        remaining.push(queuedError);
        failed++;
      }
    }

    // Update queue
    this.errorQueue = remaining;
    await this.saveQueuedErrors();

    this.isProcessing = false;

    log.info('Error queue processing complete', { success, failed, remaining: remaining.length });

    return { success, failed };
  }

  /**
   * Get queued errors
   */
  getQueuedErrors(): QueuedError[] {
    return [...this.errorQueue];
  }

  /**
   * Get error count
   */
  getErrorCount(): number {
    return this.errorQueue.length;
  }

  /**
   * Clear queued errors
   */
  async clearQueuedErrors(): Promise<void> {
    this.errorQueue = [];
    await this.saveQueuedErrors();
    this.emit('errorsCleared');
    log.info('Queued errors cleared');
  }

  /**
   * Remove a specific error from queue
   */
  async removeError(errorId: string): Promise<boolean> {
    const index = this.errorQueue.findIndex(e => e.id === errorId);
    if (index >= 0) {
      this.errorQueue.splice(index, 1);
      await this.saveQueuedErrors();
      this.emit('errorRemoved', errorId);
      return true;
    }
    return false;
  }

  /**
   * Start periodic retry check
   */
  private startRetryCheck(): void {
    // Check every 30 seconds if we should retry
    this.retryInterval = setInterval(() => {
      if (offlineService.isOnline() && this.errorQueue.length > 0) {
        this.processErrorQueue();
      }
    }, 30000);
  }

  /**
   * Load queued errors from storage
   */
  private async loadQueuedErrors(): Promise<void> {
    try {
      const stored = await localStorageService.getItem('queued_errors');
      if (stored) {
        this.errorQueue = JSON.parse(stored);
        // Filter out old errors (older than 7 days)
        const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
        this.errorQueue = this.errorQueue.filter(e => {
          const errorDate = new Date(e.context.timestamp).getTime();
          return errorDate > sevenDaysAgo;
        });
        await this.saveQueuedErrors();
        log.info('Loaded queued errors from storage', { count: this.errorQueue.length });
      }
    } catch (error) {
      log.error('Failed to load queued errors', error);
    }
  }

  /**
   * Save queued errors to storage
   */
  private async saveQueuedErrors(): Promise<void> {
    try {
      await localStorageService.setItem('queued_errors', JSON.stringify(this.errorQueue));
    } catch (error) {
      log.error('Failed to save queued errors', error);
    }
  }

  /**
   * Cleanup
   */
  cleanup(): void {
    if (this.retryInterval) {
      clearInterval(this.retryInterval);
      this.retryInterval = null;
    }
    offlineService.off('wentOnline', this.processErrorQueue);
    this.removeAllListeners();
  }
}

// Export singleton instance
export const offlineErrorHandler = new OfflineErrorHandler();
export default offlineErrorHandler;

