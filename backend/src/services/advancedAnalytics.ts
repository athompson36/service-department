/**
 * Advanced Analytics Service
 * Provides sophisticated analytics including ML-based predictions, anomaly detection, and insights
 */

import { PrismaClient } from '@prisma/client';
import prisma from '../lib/prisma';
import { logger } from '../utils/logger';

const log = logger.withContext('AdvancedAnalytics');

/**
 * Time series data point
 */
export interface TimeSeriesPoint {
  date: Date;
  value: number;
  label?: string;
}

/**
 * Forecast result
 */
export interface ForecastResult {
  historical: TimeSeriesPoint[];
  forecast: TimeSeriesPoint[];
  confidence: {
    lower: TimeSeriesPoint[];
    upper: TimeSeriesPoint[];
  };
  accuracy?: number; // R² or similar metric
}

/**
 * Anomaly detection result
 */
export interface AnomalyResult {
  dataPoint: TimeSeriesPoint;
  score: number; // 0-1, higher = more anomalous
  reason?: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

/**
 * Trend analysis result
 */
export interface TrendAnalysis {
  direction: 'increasing' | 'decreasing' | 'stable';
  rate: number; // Percentage change per period
  significance: number; // 0-1, statistical significance
  period: string;
  dataPoints: TimeSeriesPoint[];
}

/**
 * Correlation analysis
 */
export interface CorrelationResult {
  metric1: string;
  metric2: string;
  correlation: number; // -1 to 1
  significance: number; // 0-1
  interpretation: string;
}

/**
 * Advanced Analytics Service
 */
export class AdvancedAnalyticsService {
  /**
   * Generate time series data for a metric
   */
  async generateTimeSeries(
    metric: 'revenue' | 'expenses' | 'jobs' | 'customers' | 'invoices',
    startDate: Date,
    endDate: Date,
    interval: 'day' | 'week' | 'month' = 'day'
  ): Promise<TimeSeriesPoint[]> {
    try {
      const points: TimeSeriesPoint[] = [];
      const current = new Date(startDate);

      while (current <= endDate) {
        let value = 0;

        switch (metric) {
          case 'revenue':
            value = await this.getRevenueForDate(current);
            break;
          case 'expenses':
            value = await this.getExpensesForDate(current);
            break;
          case 'jobs':
            value = await this.getJobsCountForDate(current);
            break;
          case 'customers':
            value = await this.getCustomersCountForDate(current);
            break;
          case 'invoices':
            value = await this.getInvoicesCountForDate(current);
            break;
        }

        points.push({
          date: new Date(current),
          value,
        });

        // Increment date
        if (interval === 'day') {
          current.setDate(current.getDate() + 1);
        } else if (interval === 'week') {
          current.setDate(current.getDate() + 7);
        } else if (interval === 'month') {
          current.setMonth(current.getMonth() + 1);
        }
      }

      return points;
    } catch (error) {
      log.error('Error generating time series', error instanceof Error ? error : new Error(String(error)));
      throw error;
    }
  }

  /**
   * Forecast future values using linear regression
   */
  async forecast(
    timeSeries: TimeSeriesPoint[],
    periods: number,
    method: 'linear' | 'exponential' | 'moving_average' = 'linear'
  ): Promise<ForecastResult> {
    if (timeSeries.length < 2) {
      throw new Error('Insufficient data for forecasting');
    }

    const historical = [...timeSeries];
    const forecast: TimeSeriesPoint[] = [];
    const confidenceLower: TimeSeriesPoint[] = [];
    const confidenceUpper: TimeSeriesPoint[] = [];

    // Simple linear regression
    const n = historical.length;
    const x = historical.map((_, i) => i);
    const y = historical.map(p => p.value);

    const sumX = x.reduce((a, b) => a + b, 0);
    const sumY = y.reduce((a, b) => a + b, 0);
    const sumXY = x.reduce((sum, xi, i) => sum + xi * y[i], 0);
    const sumXX = x.reduce((sum, xi) => sum + xi * xi, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    // Calculate R² for accuracy
    const yMean = sumY / n;
    const ssRes = y.reduce((sum, yi, i) => {
      const predicted = slope * x[i] + intercept;
      return sum + Math.pow(yi - predicted, 2);
    }, 0);
    const ssTot = y.reduce((sum, yi) => sum + Math.pow(yi - yMean, 2), 0);
    const rSquared = 1 - (ssRes / ssTot);

    // Generate forecast
    const lastDate = new Date(historical[historical.length - 1].date);
    const interval = this.detectInterval(historical);

    for (let i = 1; i <= periods; i++) {
      const xValue = n + i - 1;
      const predicted = slope * xValue + intercept;
      
      // Calculate confidence interval (simplified)
      const stdError = Math.sqrt(ssRes / (n - 2));
      const margin = stdError * 1.96; // 95% confidence

      const forecastDate = new Date(lastDate);
      if (interval === 'day') {
        forecastDate.setDate(forecastDate.getDate() + i);
      } else if (interval === 'week') {
        forecastDate.setDate(forecastDate.getDate() + i * 7);
      } else if (interval === 'month') {
        forecastDate.setMonth(forecastDate.getMonth() + i);
      }

      forecast.push({
        date: forecastDate,
        value: Math.max(0, predicted), // Don't allow negative values
      });

      confidenceLower.push({
        date: forecastDate,
        value: Math.max(0, predicted - margin),
      });

      confidenceUpper.push({
        date: forecastDate,
        value: predicted + margin,
      });
    }

    return {
      historical,
      forecast,
      confidence: {
        lower: confidenceLower,
        upper: confidenceUpper,
      },
      accuracy: rSquared,
    };
  }

  /**
   * Detect anomalies in time series data
   */
  detectAnomalies(
    timeSeries: TimeSeriesPoint[],
    sensitivity: 'low' | 'medium' | 'high' = 'medium'
  ): AnomalyResult[] {
    if (timeSeries.length < 3) {
      return [];
    }

    const values = timeSeries.map(p => p.value);
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
    const stdDev = Math.sqrt(variance);

    // Z-score thresholds based on sensitivity
    const thresholds = {
      low: 3.0,
      medium: 2.5,
      high: 2.0,
    };
    const threshold = thresholds[sensitivity];

    const anomalies: AnomalyResult[] = [];

    timeSeries.forEach((point, index) => {
      const zScore = Math.abs((point.value - mean) / stdDev);
      
      if (zScore > threshold) {
        const score = Math.min(1, zScore / 4); // Normalize to 0-1
        
        let severity: 'low' | 'medium' | 'high' | 'critical';
        if (score < 0.5) {
          severity = 'low';
        } else if (score < 0.7) {
          severity = 'medium';
        } else if (score < 0.9) {
          severity = 'high';
        } else {
          severity = 'critical';
        }

        anomalies.push({
          dataPoint: point,
          score,
          reason: point.value > mean 
            ? `Value ${point.value.toFixed(2)} is ${zScore.toFixed(2)} standard deviations above mean`
            : `Value ${point.value.toFixed(2)} is ${zScore.toFixed(2)} standard deviations below mean`,
          severity,
        });
      }
    });

    return anomalies;
  }

  /**
   * Analyze trends
   */
  analyzeTrend(timeSeries: TimeSeriesPoint[]): TrendAnalysis {
    if (timeSeries.length < 2) {
      throw new Error('Insufficient data for trend analysis');
    }

    const values = timeSeries.map(p => p.value);
    const firstValue = values[0];
    const lastValue = values[values.length - 1];
    const change = lastValue - firstValue;
    const percentChange = firstValue !== 0 ? (change / firstValue) * 100 : 0;

    // Calculate linear regression for significance
    const n = timeSeries.length;
    const x = timeSeries.map((_, i) => i);
    const y = values;

    const sumX = x.reduce((a, b) => a + b, 0);
    const sumY = y.reduce((a, b) => a + b, 0);
    const sumXY = x.reduce((sum, xi, i) => sum + xi * y[i], 0);
    const sumXX = x.reduce((sum, xi) => sum + xi * xi, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    
    // Calculate significance (simplified)
    const yMean = sumY / n;
    const ssRes = y.reduce((sum, yi, i) => {
      const predicted = slope * x[i] + (sumY - slope * sumX) / n;
      return sum + Math.pow(yi - predicted, 2);
    }, 0);
    const ssTot = y.reduce((sum, yi) => sum + Math.pow(yi - yMean, 2), 0);
    const rSquared = 1 - (ssRes / ssTot);

    return {
      direction: slope > 0 ? 'increasing' : slope < 0 ? 'decreasing' : 'stable',
      rate: percentChange / n, // Average percent change per period
      significance: rSquared,
      period: `${timeSeries.length} periods`,
      dataPoints: timeSeries,
    };
  }

  /**
   * Find correlations between metrics
   */
  async findCorrelations(
    metric1: 'revenue' | 'expenses' | 'jobs' | 'customers',
    metric2: 'revenue' | 'expenses' | 'jobs' | 'customers',
    startDate: Date,
    endDate: Date
  ): Promise<CorrelationResult> {
    const series1 = await this.generateTimeSeries(metric1, startDate, endDate, 'day');
    const series2 = await this.generateTimeSeries(metric2, startDate, endDate, 'day');

    if (series1.length !== series2.length) {
      throw new Error('Time series must have the same length');
    }

    const values1 = series1.map(p => p.value);
    const values2 = series2.map(p => p.value);

    const mean1 = values1.reduce((a, b) => a + b, 0) / values1.length;
    const mean2 = values2.reduce((a, b) => a + b, 0) / values2.length;

    const numerator = values1.reduce((sum, val1, i) => {
      return sum + (val1 - mean1) * (values2[i] - mean2);
    }, 0);

    const denom1 = Math.sqrt(values1.reduce((sum, val) => sum + Math.pow(val - mean1, 2), 0));
    const denom2 = Math.sqrt(values2.reduce((sum, val) => sum + Math.pow(val - mean2, 2), 0));

    const correlation = numerator / (denom1 * denom2);

    // Calculate significance (simplified)
    const n = values1.length;
    const tStat = correlation * Math.sqrt((n - 2) / (1 - correlation * correlation));
    const significance = Math.min(1, Math.abs(tStat) / 3); // Simplified significance

    let interpretation = '';
    if (Math.abs(correlation) < 0.3) {
      interpretation = 'Weak correlation';
    } else if (Math.abs(correlation) < 0.7) {
      interpretation = 'Moderate correlation';
    } else {
      interpretation = 'Strong correlation';
    }

    if (correlation > 0) {
      interpretation += ' (positive)';
    } else {
      interpretation += ' (negative)';
    }

    return {
      metric1,
      metric2,
      correlation,
      significance,
      interpretation,
    };
  }

  /**
   * Helper: Get revenue for a specific date
   */
  private async getRevenueForDate(date: Date): Promise<number> {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);

    const invoices = await prisma.invoice.findMany({
      where: {
        createdAt: {
          gte: start,
          lte: end,
        },
      },
    });

    return invoices.reduce((sum: any, inv: any) => sum + parseFloat(inv.total.toString()), 0);
  }

  /**
   * Helper: Get expenses for a specific date
   */
  private async getExpensesForDate(date: Date): Promise<number> {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);

    const supplierInvoices = await prisma.supplierInvoice.findMany({
      where: {
        createdAt: {
          gte: start,
          lte: end,
        },
      },
    });

    return supplierInvoices.reduce((sum: any, inv: any) => sum + parseFloat(inv.total.toString()), 0);
  }

  /**
   * Helper: Get jobs count for a specific date
   */
  private async getJobsCountForDate(date: Date): Promise<number> {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);

    return await prisma.job.count({
      where: {
        createdAt: {
          gte: start,
          lte: end,
        },
      },
    });
  }

  /**
   * Helper: Get customers count for a specific date
   */
  private async getCustomersCountForDate(date: Date): Promise<number> {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);

    return await prisma.customer.count({
      where: {
        createdAt: {
          gte: start,
          lte: end,
        },
      },
    });
  }

  /**
   * Helper: Get invoices count for a specific date
   */
  private async getInvoicesCountForDate(date: Date): Promise<number> {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);

    return await prisma.invoice.count({
      where: {
        createdAt: {
          gte: start,
          lte: end,
        },
      },
    });
  }

  /**
   * Helper: Detect interval from time series
   */
  private detectInterval(timeSeries: TimeSeriesPoint[]): 'day' | 'week' | 'month' {
    if (timeSeries.length < 2) return 'day';

    const diff = timeSeries[1].date.getTime() - timeSeries[0].date.getTime();
    const days = diff / (1000 * 60 * 60 * 24);

    if (days <= 1.5) return 'day';
    if (days <= 10) return 'week';
    return 'month';
  }
}

// Export singleton instance
export const advancedAnalytics = new AdvancedAnalyticsService();
export default advancedAnalytics;

