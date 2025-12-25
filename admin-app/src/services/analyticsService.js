/**
 * Analytics Service
 * Provides key metrics, trend analysis, and predictive analytics
 */

import apiService from './apiService';
import logger from './logger';

const log = logger.withContext('AnalyticsService');

/**
 * Get key metrics for dashboard
 */
export async function getKeyMetrics(timeframe = '30d') {
  try {
    const endDate = new Date();
    const startDate = new Date();
    
    // Calculate date range based on timeframe
    switch (timeframe) {
      case '24h':
        startDate.setHours(startDate.getHours() - 24);
        break;
      case '7d':
        startDate.setDate(startDate.getDate() - 7);
        break;
      case '30d':
        startDate.setDate(startDate.getDate() - 30);
        break;
      case '90d':
        startDate.setDate(startDate.getDate() - 90);
        break;
      case '1y':
        startDate.setFullYear(startDate.getFullYear() - 1);
        break;
      default:
        startDate.setDate(startDate.getDate() - 30);
    }

    const dateStr = (date) => date.toISOString().split('T')[0];

    // Fetch data in parallel
    const [revenueReport, expenseReport, jobsData, customersData, invoicesData] = await Promise.all([
      apiService.getRevenueReport({ startDate: dateStr(startDate), endDate: dateStr(endDate) }).catch(() => null),
      apiService.getExpenseReport({ startDate: dateStr(startDate), endDate: dateStr(endDate) }).catch(() => null),
      apiService.getJobs().catch(() => []),
      apiService.getCustomers().catch(() => []),
      apiService.getInvoices().catch(() => []),
    ]);

    // Calculate key metrics
    const totalRevenue = revenueReport?.totalRevenue || 0;
    const totalExpenses = expenseReport?.totalExpenses || 0;
    const netProfit = totalRevenue - totalExpenses;
    const profitMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

    const totalJobs = jobsData?.length || 0;
    const completedJobs = jobsData?.filter(j => j.status === 'complete').length || 0;
    const completionRate = totalJobs > 0 ? (completedJobs / totalJobs) * 100 : 0;

    const totalCustomers = customersData?.length || 0;
    const activeCustomers = customersData?.filter(c => {
      // Active if they have jobs in the last 90 days
      return true; // Simplified - would check job dates
    }).length || totalCustomers;

    const totalInvoices = invoicesData?.length || 0;
    const paidInvoices = invoicesData?.filter(i => i.status === 'paid').length || 0;
    const unpaidInvoices = totalInvoices - paidInvoices;
    const paymentRate = totalInvoices > 0 ? (paidInvoices / totalInvoices) * 100 : 0;

    // Calculate average values
    const avgInvoiceAmount = totalInvoices > 0 ? totalRevenue / totalInvoices : 0;
    const avgJobValue = completedJobs > 0 ? totalRevenue / completedJobs : 0;

    return {
      revenue: {
        total: totalRevenue,
        growth: 0, // Will be calculated with trend analysis
        averageInvoice: avgInvoiceAmount,
      },
      expenses: {
        total: totalExpenses,
        growth: 0,
      },
      profit: {
        net: netProfit,
        margin: profitMargin,
      },
      jobs: {
        total: totalJobs,
        completed: completedJobs,
        completionRate,
        averageValue: avgJobValue,
      },
      customers: {
        total: totalCustomers,
        active: activeCustomers,
        growth: 0,
      },
      invoices: {
        total: totalInvoices,
        paid: paidInvoices,
        unpaid: unpaidInvoices,
        paymentRate,
      },
      timeframe,
      period: {
        start: startDate,
        end: endDate,
      },
    };
  } catch (error) {
    log.error('Error getting key metrics', error);
    throw error;
  }
}

/**
 * Get trend analysis for metrics
 */
export async function getTrendAnalysis(metric, timeframe = '30d', intervals = 7) {
  try {
    const endDate = new Date();
    const startDate = new Date();
    
    // Calculate date range
    switch (timeframe) {
      case '24h':
        startDate.setHours(startDate.getHours() - 24);
        break;
      case '7d':
        startDate.setDate(startDate.getDate() - 7);
        break;
      case '30d':
        startDate.setDate(startDate.getDate() - 30);
        break;
      case '90d':
        startDate.setDate(startDate.getDate() - 90);
        break;
      case '1y':
        startDate.setFullYear(startDate.getFullYear() - 1);
        break;
      default:
        startDate.setDate(startDate.getDate() - 30);
    }

    const dateStr = (date) => date.toISOString().split('T')[0];
    const intervalMs = (endDate.getTime() - startDate.getTime()) / intervals;
    
    const trends = [];
    
    for (let i = 0; i < intervals; i++) {
      const intervalStart = new Date(startDate.getTime() + (i * intervalMs));
      const intervalEnd = new Date(startDate.getTime() + ((i + 1) * intervalMs));
      
      let value = 0;
      let label = '';

      try {
        switch (metric) {
          case 'revenue': {
            const revenueReport = await apiService.getRevenueReport({
              startDate: dateStr(intervalStart),
              endDate: dateStr(intervalEnd),
            });
            value = revenueReport?.totalRevenue || 0;
            label = intervalStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            break;
          }
            
          case 'expenses': {
            const expenseReport = await apiService.getExpenseReport({
              startDate: dateStr(intervalStart),
              endDate: dateStr(intervalEnd),
            });
            value = expenseReport?.totalExpenses || 0;
            label = intervalStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            break;
          }
            
          case 'jobs': {
            const jobs = await apiService.getJobs();
            const jobsInInterval = jobs?.filter(j => {
              const jobDate = new Date(j.createdAt || j.scheduledFor);
              return jobDate >= intervalStart && jobDate < intervalEnd;
            }) || [];
            value = jobsInInterval.length;
            label = intervalStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            break;
          }
            
          case 'customers': {
            const customers = await apiService.getCustomers();
            const customersInInterval = customers?.filter(c => {
              const customerDate = new Date(c.createdAt);
              return customerDate >= intervalStart && customerDate < intervalEnd;
            }) || [];
            value = customersInInterval.length;
            label = intervalStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            break;
          }
            
          case 'invoices': {
            const invoices = await apiService.getInvoices();
            const invoicesInInterval = invoices?.filter(inv => {
              const invoiceDate = new Date(inv.createdAt);
              return invoiceDate >= intervalStart && invoiceDate < intervalEnd;
            }) || [];
            value = invoicesInInterval.length;
            label = intervalStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            break;
          }
            
          default:
            value = 0;
            label = intervalStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        }
      } catch (error) {
        log.warn(`Error fetching trend data for ${metric}`, error);
        value = 0;
      }
      
      trends.push({
        date: intervalStart,
        label,
        value,
      });
    }

    // Calculate growth rate
    const firstValue = trends[0]?.value || 0;
    const lastValue = trends[trends.length - 1]?.value || 0;
    const growthRate = firstValue > 0 ? ((lastValue - firstValue) / firstValue) * 100 : 0;

    // Calculate average
    const average = trends.reduce((sum, t) => sum + t.value, 0) / trends.length;

    return {
      metric,
      timeframe,
      trends,
      growthRate,
      average,
      current: lastValue,
      previous: firstValue,
    };
  } catch (error) {
    log.error('Error getting trend analysis', error);
    throw error;
  }
}

/**
 * Get predictive analytics (simple forecasting)
 */
export async function getPredictiveAnalytics(metric, timeframe = '30d') {
  try {
    // Get historical trend
    const trend = await getTrendAnalysis(metric, timeframe, 10);
    
    if (trend.trends.length < 2) {
      return {
        metric,
        forecast: [],
        confidence: 0,
        message: 'Insufficient data for forecasting',
      };
    }

    // Simple linear regression for forecasting
    const n = trend.trends.length;
    const sumX = trend.trends.reduce((sum, t, i) => sum + i, 0);
    const sumY = trend.trends.reduce((sum, t) => sum + t.value, 0);
    const sumXY = trend.trends.reduce((sum, t, i) => sum + (i * t.value), 0);
    const sumX2 = trend.trends.reduce((sum, t, i) => sum + (i * i), 0);
    
    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;
    
    // Generate forecast for next 5 periods
    const forecast = [];
    const lastDate = trend.trends[trend.trends.length - 1].date;
    const intervalMs = (trend.trends[1].date.getTime() - trend.trends[0].date.getTime());
    
    for (let i = 1; i <= 5; i++) {
      const forecastDate = new Date(lastDate.getTime() + (i * intervalMs));
      const forecastValue = intercept + slope * (n + i - 1);
      
      forecast.push({
        date: forecastDate,
        label: forecastDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        value: Math.max(0, forecastValue), // Ensure non-negative
        isForecast: true,
      });
    }

    // Calculate confidence based on trend consistency
    const values = trend.trends.map(t => t.value);
    const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
    const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
    const stdDev = Math.sqrt(variance);
    const coefficientOfVariation = mean > 0 ? stdDev / mean : 1;
    const confidence = Math.max(0, Math.min(100, 100 - (coefficientOfVariation * 100)));

    return {
      metric,
      forecast,
      confidence: Math.round(confidence),
      historical: trend.trends,
      message: confidence > 70 ? 'High confidence forecast' : confidence > 40 ? 'Medium confidence forecast' : 'Low confidence forecast',
    };
  } catch (error) {
    log.error('Error getting predictive analytics', error);
    throw error;
  }
}

/**
 * Get comprehensive analytics dashboard data
 */
export async function getAnalyticsDashboard(timeframe = '30d') {
  try {
    const [keyMetrics, revenueTrend, expensesTrend, jobsTrend, customersTrend] = await Promise.all([
      getKeyMetrics(timeframe),
      getTrendAnalysis('revenue', timeframe, 7),
      getTrendAnalysis('expenses', timeframe, 7),
      getTrendAnalysis('jobs', timeframe, 7),
      getTrendAnalysis('customers', timeframe, 7),
    ]);

    return {
      keyMetrics,
      trends: {
        revenue: revenueTrend,
        expenses: expensesTrend,
        jobs: jobsTrend,
        customers: customersTrend,
      },
      timeframe,
    };
  } catch (error) {
    log.error('Error getting analytics dashboard', error);
    throw error;
  }
}

export default {
  getKeyMetrics,
  getTrendAnalysis,
  getPredictiveAnalytics,
  getAnalyticsDashboard,
};

