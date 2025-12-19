/**
 * Offline Service
 * Manages offline state detection and offline mode functionality
 * Uses connection service to check server availability
 */

import { EventEmitter } from 'events';
import { syncService } from './syncService';

export interface OfflineState {
  isOffline: boolean;
  isConnected: boolean;
  type: string | null;
  isInternetReachable: boolean | null;
}

class OfflineService extends EventEmitter {
  private currentState: OfflineState = {
    isOffline: false,
    isConnected: false,
    type: null,
    isInternetReachable: null,
  };

  private unsubscribe: (() => void) | null = null;

  private checkInterval: NodeJS.Timeout | null = null;

  /**
   * Initialize offline detection
   */
  async init(): Promise<void> {
    // Get initial state
    await this.checkNetworkState();

    // Poll network state every 5 seconds
    this.checkInterval = setInterval(() => {
      this.checkNetworkState();
    }, 5000);
  }

  /**
   * Check network state by checking server availability
   */
  private async checkNetworkState(): Promise<void> {
    try {
      const serverAvailable = await syncService.isServerAvailable();
      const newState: OfflineState = {
        isOffline: !serverAvailable,
        isConnected: serverAvailable,
        type: null, // Connection type not available via this method
        isInternetReachable: serverAvailable,
      };

      const wasOffline = this.currentState.isOffline;
      this.currentState = newState;

      // Emit event if state changed
      if (wasOffline !== newState.isOffline) {
        this.emit('stateChanged', newState);
        if (newState.isOffline) {
          this.emit('wentOffline', newState);
        } else {
          this.emit('wentOnline', newState);
        }
      }
    } catch (error) {
      console.error('Error checking network state:', error);
      // Assume offline on error
      const newState: OfflineState = {
        isOffline: true,
        isConnected: false,
        type: null,
        isInternetReachable: false,
      };
      this.currentState = newState;
    }
  }

  /**
   * Get current offline state
   */
  getState(): OfflineState {
    return { ...this.currentState };
  }

  /**
   * Check if currently offline
   */
  isOffline(): boolean {
    return this.currentState.isOffline;
  }

  /**
   * Check if currently online
   */
  isOnline(): boolean {
    return !this.currentState.isOffline;
  }

  /**
   * Wait for connection
   */
  async waitForConnection(timeout: number = 30000): Promise<boolean> {
    if (this.isOnline()) {
      return true;
    }

    return new Promise((resolve) => {
      const timeoutId = setTimeout(() => {
        this.removeListener('wentOnline', onOnline);
        resolve(false);
      }, timeout);

      const onOnline = () => {
        clearTimeout(timeoutId);
        this.removeListener('wentOnline', onOnline);
        resolve(true);
      };

      this.once('wentOnline', onOnline);
    });
  }

  /**
   * Cleanup
   */
  cleanup(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
    this.removeAllListeners();
  }
}

// Export singleton instance
export const offlineService = new OfflineService();
export default offlineService;

