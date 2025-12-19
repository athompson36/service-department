/**
 * Reports Routes
 * API endpoints for generating various reports
 */

import { Router, Response } from 'express';
import { authenticateApiKey } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorization';
import { asyncHandler, ValidationError } from '../utils/errors';
import { logger } from '../utils/logger';
import {
  generateRevenueReport,
  generateExpenseReport,
  generateProfitLossReport,
  generateJobCompletionReport,
  generateEmployeePerformanceReport,
  generateMaterialUsageReport,
  generateCashFlowReport,
  generateTaxReport,
  generateCustomerReport,
  generateScheduleReport,
  ReportFilters,
} from '../services/reportingService';
import { customReportBuilder, CustomReportDefinition } from '../services/customReportBuilder';
import { advancedAnalytics } from '../services/advancedAnalytics';
import { validateDate, validateId } from '../utils/validation';

const reportsRouter = Router();
const routeLogger = logger.withContext('ReportsRoutes');

// All routes require authentication and admin access
reportsRouter.use(authenticateApiKey);
reportsRouter.use(requireAdmin);

/**
 * GET /api/reports/revenue
 * Generate revenue report
 */
reportsRouter.get('/revenue', asyncHandler(async (req, res: Response) => {
  const { startDate, endDate, customerId } = req.query;

  const filters: ReportFilters = {};

  if (startDate) {
    const date = new Date(startDate as string);
    if (isNaN(date.getTime())) {
      throw new ValidationError('Invalid startDate format');
    }
    filters.startDate = date;
  }

  if (endDate) {
    const date = new Date(endDate as string);
    if (isNaN(date.getTime())) {
      throw new ValidationError('Invalid endDate format');
    }
    filters.endDate = date;
  }

  if (customerId) {
    if (!validateId(customerId as string)) {
      throw new ValidationError('Invalid customerId format');
    }
    filters.customerId = customerId as string;
  }

  routeLogger.debug('Generating revenue report', { filters });

  const report = await generateRevenueReport(filters);

  routeLogger.info('Revenue report generated successfully');
  res.json({
    success: true,
    data: report,
  });
}));

/**
 * GET /api/reports/expenses
 * Generate expense report
 */
reportsRouter.get('/expenses', asyncHandler(async (req, res: Response) => {
  const { startDate, endDate, category } = req.query;

  const filters: ReportFilters = {};

  if (startDate) {
    const date = new Date(startDate as string);
    if (isNaN(date.getTime())) {
      throw new ValidationError('Invalid startDate format');
    }
    filters.startDate = date;
  }

  if (endDate) {
    const date = new Date(endDate as string);
    if (isNaN(date.getTime())) {
      throw new ValidationError('Invalid endDate format');
    }
    filters.endDate = date;
  }

  if (category) {
    filters.category = category as string;
  }

  routeLogger.debug('Generating expense report', { filters });

  const report = await generateExpenseReport(filters);

  routeLogger.info('Expense report generated successfully');
  res.json({
    success: true,
    data: report,
  });
}));

/**
 * GET /api/reports/profit-loss
 * Generate profit/loss report
 */
reportsRouter.get('/profit-loss', asyncHandler(async (req, res: Response) => {
  const { startDate, endDate } = req.query;

  const filters: ReportFilters = {};

  if (startDate) {
    const date = new Date(startDate as string);
    if (isNaN(date.getTime())) {
      throw new ValidationError('Invalid startDate format');
    }
    filters.startDate = date;
  }

  if (endDate) {
    const date = new Date(endDate as string);
    if (isNaN(date.getTime())) {
      throw new ValidationError('Invalid endDate format');
    }
    filters.endDate = date;
  }

  routeLogger.debug('Generating profit/loss report', { filters });

  const report = await generateProfitLossReport(filters);

  routeLogger.info('Profit/loss report generated successfully');
  res.json({
    success: true,
    data: report,
  });
}));

/**
 * GET /api/reports/jobs
 * Generate job completion report
 */
reportsRouter.get('/jobs', asyncHandler(async (req, res: Response) => {
  const { startDate, endDate, employeeId } = req.query;

  const filters: ReportFilters = {};

  if (startDate) {
    const date = new Date(startDate as string);
    if (isNaN(date.getTime())) {
      throw new ValidationError('Invalid startDate format');
    }
    filters.startDate = date;
  }

  if (endDate) {
    const date = new Date(endDate as string);
    if (isNaN(date.getTime())) {
      throw new ValidationError('Invalid endDate format');
    }
    filters.endDate = date;
  }

  if (employeeId) {
    if (!validateId(employeeId as string)) {
      throw new ValidationError('Invalid employeeId format');
    }
    filters.employeeId = employeeId as string;
  }

  routeLogger.debug('Generating job completion report', { filters });

  const report = await generateJobCompletionReport(filters);

  routeLogger.info('Job completion report generated successfully');
  res.json({
    success: true,
    data: report,
  });
}));

/**
 * GET /api/reports/employees/:employeeId
 * Generate employee performance report
 */
reportsRouter.get('/employees/:employeeId', asyncHandler(async (req, res: Response) => {
  const { employeeId } = req.params;
  const { startDate, endDate } = req.query;

  if (!validateId(employeeId)) {
    throw new ValidationError('Invalid employeeId format');
  }

  const filters: ReportFilters = {};

  if (startDate) {
    const date = new Date(startDate as string);
    if (isNaN(date.getTime())) {
      throw new ValidationError('Invalid startDate format');
    }
    filters.startDate = date;
  }

  if (endDate) {
    const date = new Date(endDate as string);
    if (isNaN(date.getTime())) {
      throw new ValidationError('Invalid endDate format');
    }
    filters.endDate = date;
  }

  routeLogger.debug('Generating employee performance report', { employeeId, filters });

  const report = await generateEmployeePerformanceReport(employeeId, filters);

  routeLogger.info('Employee performance report generated successfully');
  res.json({
    success: true,
    data: report,
  });
}));

/**
 * GET /api/reports/materials
 * Generate material usage report
 */
reportsRouter.get('/materials', asyncHandler(async (req, res: Response) => {
  const { startDate, endDate, jobId } = req.query;

  const filters: ReportFilters = {};

  if (startDate) {
    const date = new Date(startDate as string);
    if (isNaN(date.getTime())) {
      throw new ValidationError('Invalid startDate format');
    }
    filters.startDate = date;
  }

  if (endDate) {
    const date = new Date(endDate as string);
    if (isNaN(date.getTime())) {
      throw new ValidationError('Invalid endDate format');
    }
    filters.endDate = date;
  }

  if (jobId) {
    if (!validateId(jobId as string)) {
      throw new ValidationError('Invalid jobId format');
    }
    filters.jobId = jobId as string;
  }

  routeLogger.debug('Generating material usage report', { filters });

  const report = await generateMaterialUsageReport(filters);

  routeLogger.info('Material usage report generated successfully');
  res.json({
    success: true,
    data: report,
  });
}));

/**
 * GET /api/reports/cash-flow
 * Generate cash flow report
 */
reportsRouter.get('/cash-flow', asyncHandler(async (req, res: Response) => {
  const { startDate, endDate } = req.query;

  const filters: ReportFilters = {};

  if (startDate) {
    const date = new Date(startDate as string);
    if (isNaN(date.getTime())) {
      throw new ValidationError('Invalid startDate format');
    }
    filters.startDate = date;
  }

  if (endDate) {
    const date = new Date(endDate as string);
    if (isNaN(date.getTime())) {
      throw new ValidationError('Invalid endDate format');
    }
    filters.endDate = date;
  }

  routeLogger.debug('Generating cash flow report', { filters });

  const report = await generateCashFlowReport(filters);

  routeLogger.info('Cash flow report generated successfully');
  res.json({
    success: true,
    data: report,
  });
}));

/**
 * GET /api/reports/tax
 * Generate tax report
 */
reportsRouter.get('/tax', asyncHandler(async (req, res: Response) => {
  const { startDate, endDate } = req.query;

  const filters: ReportFilters = {};

  if (startDate) {
    const date = new Date(startDate as string);
    if (isNaN(date.getTime())) {
      throw new ValidationError('Invalid startDate format');
    }
    filters.startDate = date;
  }

  if (endDate) {
    const date = new Date(endDate as string);
    if (isNaN(date.getTime())) {
      throw new ValidationError('Invalid endDate format');
    }
    filters.endDate = date;
  }

  routeLogger.debug('Generating tax report', { filters });

  const report = await generateTaxReport(filters);

  routeLogger.info('Tax report generated successfully');
  res.json({
    success: true,
    data: report,
  });
}));

/**
 * GET /api/reports/customers
 * Generate customer report
 */
reportsRouter.get('/customers', asyncHandler(async (req, res: Response) => {
  const { startDate, endDate } = req.query;

  const filters: ReportFilters = {};

  if (startDate) {
    const date = new Date(startDate as string);
    if (isNaN(date.getTime())) {
      throw new ValidationError('Invalid startDate format');
    }
    filters.startDate = date;
  }

  if (endDate) {
    const date = new Date(endDate as string);
    if (isNaN(date.getTime())) {
      throw new ValidationError('Invalid endDate format');
    }
    filters.endDate = date;
  }

  routeLogger.debug('Generating customer report', { filters });

  const report = await generateCustomerReport(filters);

  routeLogger.info('Customer report generated successfully');
  res.json({
    success: true,
    data: report,
  });
}));

/**
 * GET /api/reports/schedule
 * Generate schedule report
 */
reportsRouter.get('/schedule', asyncHandler(async (req, res: Response) => {
  const { startDate, endDate, employeeId } = req.query;

  const filters: ReportFilters = {};

  if (startDate) {
    const date = new Date(startDate as string);
    if (isNaN(date.getTime())) {
      throw new ValidationError('Invalid startDate format');
    }
    filters.startDate = date;
  }

  if (endDate) {
    const date = new Date(endDate as string);
    if (isNaN(date.getTime())) {
      throw new ValidationError('Invalid endDate format');
    }
    filters.endDate = date;
  }

  if (employeeId) {
    if (!validateId(employeeId as string)) {
      throw new ValidationError('Invalid employeeId format');
    }
    filters.employeeId = employeeId as string;
  }

  routeLogger.debug('Generating schedule report', { filters });

  const report = await generateScheduleReport(filters);

  routeLogger.info('Schedule report generated successfully');
  res.json({
    success: true,
    data: report,
  });
}));

/**
 * GET /api/reports/custom/fields
 * Get available fields for custom report builder
 */
reportsRouter.get('/custom/fields', asyncHandler(async (req, res: Response) => {
  const { dataSource } = req.query;
  
  routeLogger.debug('Getting available fields for custom report builder', { dataSource });
  
  const fields = customReportBuilder.getAvailableFields(dataSource as string);
  
  res.json({
    success: true,
    data: fields,
  });
}));

/**
 * GET /api/reports/custom/data-sources
 * Get available data sources
 */
reportsRouter.get('/custom/data-sources', asyncHandler(async (req, res: Response) => {
  routeLogger.debug('Getting available data sources');
  
  const dataSources = customReportBuilder.getAvailableDataSources();
  
  res.json({
    success: true,
    data: dataSources,
  });
}));

/**
 * POST /api/reports/custom/execute
 * Execute a custom report
 */
reportsRouter.post('/custom/execute', asyncHandler(async (req, res: Response) => {
  const definition: CustomReportDefinition = req.body;
  
  routeLogger.debug('Executing custom report', { name: definition.name, dataSource: definition.dataSource });
  
  // Validate report definition
  const validation = customReportBuilder.validateReportDefinition(definition);
  if (!validation.valid) {
    throw new ValidationError(`Invalid report definition: ${validation.errors.join(', ')}`);
  }
  
  const result = await customReportBuilder.executeReport(definition);
  
  routeLogger.info('Custom report executed successfully', { 
    name: definition.name,
    recordCount: result.data.length,
  });
  
  res.json({
    success: true,
    data: result.data,
    summary: result.summary,
  });
}));

/**
 * POST /api/reports/custom/validate
 * Validate a custom report definition
 */
reportsRouter.post('/custom/validate', asyncHandler(async (req, res: Response) => {
  const definition: CustomReportDefinition = req.body;
  
  routeLogger.debug('Validating custom report definition', { name: definition.name });
  
  const validation = customReportBuilder.validateReportDefinition(definition);
  
  res.json({
    success: validation.valid,
    valid: validation.valid,
    errors: validation.errors,
  });
}));

/**
 * POST /api/reports/analytics/forecast
 * Generate forecast for a metric
 */
reportsRouter.post('/analytics/forecast', asyncHandler(async (req, res: Response) => {
  const { metric, startDate, endDate, periods, method } = req.body;
  
  if (!metric || !['revenue', 'expenses', 'jobs', 'customers', 'invoices'].includes(metric)) {
    throw new ValidationError('Valid metric is required (revenue, expenses, jobs, customers, invoices)');
  }
  
  if (!startDate || !endDate) {
    throw new ValidationError('startDate and endDate are required');
  }
  
  const start = new Date(startDate);
  const end = new Date(endDate);
  
  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    throw new ValidationError('Invalid date format');
  }
  
  routeLogger.debug('Generating forecast', { metric, startDate, endDate, periods });
  
  const timeSeries = await advancedAnalytics.generateTimeSeries(metric, start, end, 'day');
  const forecast = await advancedAnalytics.forecast(
    timeSeries,
    periods || 30,
    method || 'linear'
  );
  
  routeLogger.info('Forecast generated successfully', { metric, periods: forecast.forecast.length });
  
  res.json({
    success: true,
    data: forecast,
  });
}));

/**
 * POST /api/reports/analytics/anomalies
 * Detect anomalies in time series data
 */
reportsRouter.post('/analytics/anomalies', asyncHandler(async (req, res: Response) => {
  const { metric, startDate, endDate, sensitivity } = req.body;
  
  if (!metric || !['revenue', 'expenses', 'jobs', 'customers', 'invoices'].includes(metric)) {
    throw new ValidationError('Valid metric is required');
  }
  
  if (!startDate || !endDate) {
    throw new ValidationError('startDate and endDate are required');
  }
  
  const start = new Date(startDate);
  const end = new Date(endDate);
  
  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    throw new ValidationError('Invalid date format');
  }
  
  routeLogger.debug('Detecting anomalies', { metric, startDate, endDate, sensitivity });
  
  const timeSeries = await advancedAnalytics.generateTimeSeries(metric, start, end, 'day');
  const anomalies = advancedAnalytics.detectAnomalies(timeSeries, sensitivity || 'medium');
  
  routeLogger.info('Anomalies detected', { metric, count: anomalies.length });
  
  res.json({
    success: true,
    data: {
      anomalies,
      totalDataPoints: timeSeries.length,
      anomalyCount: anomalies.length,
    },
  });
}));

/**
 * POST /api/reports/analytics/trend
 * Analyze trends in time series data
 */
reportsRouter.post('/analytics/trend', asyncHandler(async (req, res: Response) => {
  const { metric, startDate, endDate } = req.body;
  
  if (!metric || !['revenue', 'expenses', 'jobs', 'customers', 'invoices'].includes(metric)) {
    throw new ValidationError('Valid metric is required');
  }
  
  if (!startDate || !endDate) {
    throw new ValidationError('startDate and endDate are required');
  }
  
  const start = new Date(startDate);
  const end = new Date(endDate);
  
  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    throw new ValidationError('Invalid date format');
  }
  
  routeLogger.debug('Analyzing trend', { metric, startDate, endDate });
  
  const timeSeries = await advancedAnalytics.generateTimeSeries(metric, start, end, 'day');
  const trend = advancedAnalytics.analyzeTrend(timeSeries);
  
  routeLogger.info('Trend analysis completed', { metric, direction: trend.direction, rate: trend.rate });
  
  res.json({
    success: true,
    data: trend,
  });
}));

/**
 * POST /api/reports/analytics/correlation
 * Find correlation between two metrics
 */
reportsRouter.post('/analytics/correlation', asyncHandler(async (req, res: Response) => {
  const { metric1, metric2, startDate, endDate } = req.body;
  
  if (!metric1 || !metric2) {
    throw new ValidationError('metric1 and metric2 are required');
  }
  
  const validMetrics = ['revenue', 'expenses', 'jobs', 'customers'];
  if (!validMetrics.includes(metric1) || !validMetrics.includes(metric2)) {
    throw new ValidationError('Valid metrics are required (revenue, expenses, jobs, customers)');
  }
  
  if (!startDate || !endDate) {
    throw new ValidationError('startDate and endDate are required');
  }
  
  const start = new Date(startDate);
  const end = new Date(endDate);
  
  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    throw new ValidationError('Invalid date format');
  }
  
  routeLogger.debug('Finding correlation', { metric1, metric2, startDate, endDate });
  
  const correlation = await advancedAnalytics.findCorrelations(metric1, metric2, start, end);
  
  routeLogger.info('Correlation analysis completed', { 
    metric1, 
    metric2, 
    correlation: correlation.correlation,
  });
  
  res.json({
    success: true,
    data: correlation,
  });
}));

export default reportsRouter;

