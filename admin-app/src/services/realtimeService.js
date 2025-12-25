/**
 * Real-time Updates Service
 * Provides polling and WebSocket/SSE support for real-time data updates
 */

// EventEmitter polyfill for browser environment
class EventEmitter {
  constructor() {
    this.listeners = {};
  }
  on(event, listener) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(listener);
  }
  emit(event, ...args) {
    if (this.listeners[event]) {
      this.listeners[event].forEach(listener => listener(...args));
    }
  }
  off(event, listener) {
    if (this.listeners[event]) {
      this.listeners[event] = this.listeners[event].filter(l => l !== listener);
    }
  }
}
import apiService from './apiService';
import logger from './logger';

const log = logger.withContext('RealtimeService');

class RealtimeService extends EventEmitter {
  constructor() {
    super();
    this.pollingIntervals = new Map();
    this.sseConnections = new Map();
    this.wsConnections = new Map();
  }

  /**
   * Start polling a data source
   * @param {string} key - Unique key for this poller
   * @param {Function} fetchFn - Function that returns a Promise with data
   * @param {Object} options - Polling options
   * @param {number} options.interval - Polling interval in milliseconds (default: 30000)
   * @param {boolean} options.immediate - Run immediately on start (default: true)
   * @param {Function} options.onUpdate - Callback when data updates
   * @param {Function} options.onError - Callback on error
   */
  startPolling(key, fetchFn, options = {}) {
    const {
      interval = 30000,
      immediate = true,
      onUpdate,
      onError,
    } = options;

    // Stop existing poller if any
    this.stopPolling(key);

    log.debug(`Starting polling for key: ${key}, interval: ${interval}ms`);

    const poll = async () => {
      try {
        const data = await fetchFn();
        this.emit(`${key}:update`, data);
        if (onUpdate) {
          onUpdate(data);
        }
      } catch (error) {
        log.error(`Polling error for ${key}`, error);
        this.emit(`${key}:error`, error);
        if (onError) {
          onError(error);
        }
      }
    };

    // Run immediately if requested
    if (immediate) {
      poll();
    }

    // Set up interval
    const intervalId = setInterval(poll, interval);
    this.pollingIntervals.set(key, intervalId);

    return () => this.stopPolling(key);
  }

  /**
   * Stop polling
   * @param {string} key - Unique key for the poller
   */
  stopPolling(key) {
    const intervalId = this.pollingIntervals.get(key);
    if (intervalId) {
      clearInterval(intervalId);
      this.pollingIntervals.delete(key);
      log.debug(`Stopped polling for key: ${key}`);
    }
  }

  /**
   * Stop all polling
   */
  stopAllPolling() {
    this.pollingIntervals.forEach((intervalId, key) => {
      clearInterval(intervalId);
    });
    this.pollingIntervals.clear();
    log.debug('Stopped all polling');
  }

  /**
   * Connect to Server-Sent Events (SSE) stream
   * @param {string} key - Unique key for this connection
   * @param {string} url - SSE endpoint URL
   * @param {Object} options - Connection options
   * @param {Object} options.headers - Additional headers
   * @param {Function} options.onMessage - Callback for messages
   * @param {Function} options.onError - Callback for errors
   * @param {Function} options.onOpen - Callback when connection opens
   * @param {Function} options.onClose - Callback when connection closes
   */
  connectSSE(key, url, options = {}) {
    const {
      headers = {},
      onMessage,
      onError,
      onOpen,
      onClose,
    } = options;

    // Close existing connection if any
    this.disconnectSSE(key);

    log.debug(`Connecting to SSE: ${url}`);

    try {
      const eventSource = new EventSource(url, {
        withCredentials: true,
      });

      eventSource.onopen = () => {
        log.debug(`SSE connection opened: ${key}`);
        this.emit(`${key}:open`);
        if (onOpen) {
          onOpen();
        }
      };

      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.emit(`${key}:message`, data);
          if (onMessage) {
            onMessage(data);
          }
        } catch (error) {
          log.error(`Error parsing SSE message for ${key}`, error);
        }
      };

      eventSource.onerror = (error) => {
        log.error(`SSE error for ${key}`, error);
        this.emit(`${key}:error`, error);
        if (onError) {
          onError(error);
        }
      };

      eventSource.addEventListener('close', () => {
        log.debug(`SSE connection closed: ${key}`);
        this.emit(`${key}:close`);
        if (onClose) {
          onClose();
        }
      });

      this.sseConnections.set(key, eventSource);
      return () => this.disconnectSSE(key);
    } catch (error) {
      log.error(`Failed to create SSE connection for ${key}`, error);
      if (onError) {
        onError(error);
      }
      throw error;
    }
  }

  /**
   * Disconnect SSE connection
   * @param {string} key - Unique key for the connection
   */
  disconnectSSE(key) {
    const eventSource = this.sseConnections.get(key);
    if (eventSource) {
      eventSource.close();
      this.sseConnections.delete(key);
      log.debug(`Disconnected SSE: ${key}`);
    }
  }

  /**
   * Connect to WebSocket
   * @param {string} key - Unique key for this connection
   * @param {string} url - WebSocket URL
   * @param {Object} options - Connection options
   * @param {Function} options.onMessage - Callback for messages
   * @param {Function} options.onError - Callback for errors
   * @param {Function} options.onOpen - Callback when connection opens
   * @param {Function} options.onClose - Callback when connection closes
   */
  connectWebSocket(key, url, options = {}) {
    const {
      onMessage,
      onError,
      onOpen,
      onClose,
    } = options;

    // Close existing connection if any
    this.disconnectWebSocket(key);

    log.debug(`Connecting to WebSocket: ${url}`);

    try {
      const ws = new WebSocket(url);

      ws.onopen = () => {
        log.debug(`WebSocket connection opened: ${key}`);
        this.emit(`${key}:open`);
        if (onOpen) {
          onOpen();
        }
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.emit(`${key}:message`, data);
          if (onMessage) {
            onMessage(data);
          }
        } catch (error) {
          log.error(`Error parsing WebSocket message for ${key}`, error);
        }
      };

      ws.onerror = (error) => {
        log.error(`WebSocket error for ${key}`, error);
        this.emit(`${key}:error`, error);
        if (onError) {
          onError(error);
        }
      };

      ws.onclose = () => {
        log.debug(`WebSocket connection closed: ${key}`);
        this.emit(`${key}:close`);
        if (onClose) {
          onClose();
        }
      };

      this.wsConnections.set(key, ws);
      return () => this.disconnectWebSocket(key);
    } catch (error) {
      log.error(`Failed to create WebSocket connection for ${key}`, error);
      if (onError) {
        onError(error);
      }
      throw error;
    }
  }

  /**
   * Disconnect WebSocket
   * @param {string} key - Unique key for the connection
   */
  disconnectWebSocket(key) {
    const ws = this.wsConnections.get(key);
    if (ws) {
      ws.close();
      this.wsConnections.delete(key);
      log.debug(`Disconnected WebSocket: ${key}`);
    }
  }

  /**
   * Disconnect all connections
   */
  disconnectAll() {
    this.stopAllPolling();
    
    this.sseConnections.forEach((eventSource, key) => {
      eventSource.close();
    });
    this.sseConnections.clear();

    this.wsConnections.forEach((ws, key) => {
      ws.close();
    });
    this.wsConnections.clear();

    log.debug('Disconnected all real-time connections');
  }

  /**
   * Get connection status
   * @param {string} key - Connection key
   * @returns {Object} Status object
   */
  getStatus(key) {
    return {
      polling: this.pollingIntervals.has(key),
      sse: this.sseConnections.has(key),
      websocket: this.wsConnections.has(key),
    };
  }
}

export const realtimeService = new RealtimeService();

