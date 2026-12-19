/**
 * Lightweight structured logger for React Native mobile client
 */

const isDev = typeof __DEV__ !== 'undefined' ? __DEV__ : process.env.NODE_ENV !== 'production';

function createScopedLogger(context?: string) {
  const prefix = context ? `[${context}]` : '[Mobile]';
  return {
    debug: (...args: unknown[]) => {
      if (isDev) console.debug(prefix, ...args);
    },
    info: (...args: unknown[]) => {
      console.info(prefix, ...args);
    },
    warn: (...args: unknown[]) => {
      console.warn(prefix, ...args);
    },
    error: (...args: unknown[]) => {
      console.error(prefix, ...args);
    },
    withContext: (child: string) => createScopedLogger(child),
  };
}

export const logger = createScopedLogger();
export default logger;
