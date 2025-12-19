/**
 * Log Rotation Utility
 * 
 * Manages log file rotation and retention policies
 */

import * as fs from 'fs';
import * as path from 'path';
import { logger } from './logger';

const rotationLogger = logger.withContext('LogRotation');

interface RotationConfig {
  logDir: string;
  maxFileSize: number; // bytes
  maxFiles: number; // number of rotated files to keep
  retentionDays: number; // days to keep old log files
}

const DEFAULT_CONFIG: RotationConfig = {
  logDir: process.env.LOG_DIR || path.join(process.cwd(), 'logs'),
  maxFileSize: 10 * 1024 * 1024, // 10MB
  maxFiles: 10, // Keep 10 rotated files
  retentionDays: 30, // Keep logs for 30 days
};

/**
 * Rotate a log file if it exceeds the maximum size
 */
export function rotateLogFile(filePath: string, config: Partial<RotationConfig> = {}): void {
  const opts = { ...DEFAULT_CONFIG, ...config };

  try {
    if (!fs.existsSync(filePath)) {
      return;
    }

    const stats = fs.statSync(filePath);
    if (stats.size < opts.maxFileSize) {
      return; // File is not large enough to rotate
    }

    // Generate rotated filename with timestamp
    const dir = path.dirname(filePath);
    const ext = path.extname(filePath);
    const baseName = path.basename(filePath, ext);
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const rotatedPath = path.join(dir, `${baseName}-${timestamp}${ext}`);

    // Rename current file to rotated filename
    fs.renameSync(filePath, rotatedPath);
    rotationLogger.debug(`Rotated log file: ${filePath} -> ${rotatedPath}`);

    // Clean up old rotated files
    cleanupOldLogs(dir, opts);
  } catch (error) {
    rotationLogger.error('Failed to rotate log file', error as Error, { filePath });
  }
}

/**
 * Clean up old log files based on retention policy
 */
export function cleanupOldLogs(logDir: string, config: Partial<RotationConfig> = {}): void {
  const opts = { ...DEFAULT_CONFIG, ...config };

  try {
    if (!fs.existsSync(logDir)) {
      return;
    }

    const files = fs.readdirSync(logDir);
    const now = Date.now();
    const retentionMs = opts.retentionDays * 24 * 60 * 60 * 1000;

    // Get all log files with their stats
    const logFiles = files
      .filter(file => file.endsWith('.log'))
      .map(file => ({
        name: file,
        path: path.join(logDir, file),
        stats: fs.statSync(path.join(logDir, file)),
      }))
      .sort((a, b) => b.stats.mtime.getTime() - a.stats.mtime.getTime()); // Newest first

    // Remove files older than retention period
    let removedCount = 0;
    for (const file of logFiles) {
      const age = now - file.stats.mtime.getTime();
      if (age > retentionMs) {
        fs.unlinkSync(file.path);
        removedCount++;
        rotationLogger.debug(`Removed old log file: ${file.name} (age: ${Math.round(age / (24 * 60 * 60 * 1000))} days)`);
      }
    }

    // Keep only the most recent N files (beyond retention)
    const filesToKeep = logFiles.filter(f => {
      const age = now - f.stats.mtime.getTime();
      return age <= retentionMs;
    });

    if (filesToKeep.length > opts.maxFiles) {
      const filesToRemove = filesToKeep.slice(opts.maxFiles);
      for (const file of filesToRemove) {
        fs.unlinkSync(file.path);
        removedCount++;
        rotationLogger.debug(`Removed excess log file: ${file.name}`);
      }
    }

    if (removedCount > 0) {
      rotationLogger.info(`Cleaned up ${removedCount} old log files`);
    }
  } catch (error) {
    rotationLogger.error('Failed to cleanup old log files', error as Error, { logDir });
  }
}

/**
 * Initialize log rotation (should be called on app startup)
 */
export function initializeLogRotation(config: Partial<RotationConfig> = {}): void {
  const opts = { ...DEFAULT_CONFIG, ...config };

  // Clean up old logs on startup
  cleanupOldLogs(opts.logDir, opts);

  // Set up periodic cleanup (daily)
  const cleanupInterval = 24 * 60 * 60 * 1000; // 24 hours
  setInterval(() => {
    cleanupOldLogs(opts.logDir, opts);
  }, cleanupInterval);

  rotationLogger.info('Log rotation initialized', {
    logDir: opts.logDir,
    maxFileSize: `${opts.maxFileSize / 1024 / 1024}MB`,
    maxFiles: opts.maxFiles,
    retentionDays: opts.retentionDays,
  });
}

