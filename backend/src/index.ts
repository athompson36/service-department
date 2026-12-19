import "dotenv/config";
import fs from "fs";
import path from "path";
import express from "express";
import cors from "cors";
import { isBetaAccessEnabled, requireBetaAccess } from "./middleware/betaAccess";
import { betaAccessRouter } from "./routes/beta-access";
import { jobsRouter } from "./routes/jobs";
import { customersRouter } from "./routes/customers";
import { billingProfilesRouter } from "./routes/billing-profiles";
import { intakeRouter } from "./routes/intake";
import { partsRouter } from "./routes/parts";
import { suppliersRouter } from "./routes/suppliers";
import { supplierPartsRouter } from "./routes/supplier-parts";
import { quotesRouter } from "./routes/quotes";
import { invoicesRouter } from "./routes/invoices";
import { purchaseOrdersRouter } from "./routes/purchase-orders";
import { supplierInvoicesRouter } from "./routes/supplier-invoices";
import { paymentsRouter } from "./routes/payments";
import { schedulingRouter } from "./routes/scheduling";
import { schedulesRouter } from "./routes/schedules";
import employeeSchedulingRouter from "./routes/employee-scheduling";
import { complianceRouter } from "./routes/compliance";
import { bankAccountsRouter } from "./routes/bank-accounts";
import { quickbooksRouter } from "./routes/quickbooks";
import { emailsRouter } from "./routes/emails";
import { transcriptionRouter } from "./routes/transcription";
import { apiKeysRouter } from "./routes/api-keys";
import { usersRouter } from "./routes/users";
import { authRouter } from "./routes/auth";
import { employeesRouter } from "./routes/employees";
import { aiAgentsRouter } from "./routes/ai-agents";
import { masterAIRouter } from "./routes/master-ai";
import { googleRouter } from "./routes/google";
import { calendarRouter } from "./routes/calendar";
import { filesRouter } from "./routes/files";
// Rate limiting removed project-wide
import { optionalAuthenticateApiKey } from "./middleware/auth";
import { mobileOptimization, optimizeResponse } from "./middleware/mobileOptimization";
import swaggerUi from "swagger-ui-express";
import { swaggerSpec } from "./config/swagger";
import { requestLogger, errorLogger } from "./middleware/logging";
import { healthMonitoringMiddleware } from "./middleware/healthMonitoring";
import { healthRouter } from "./routes/health";
import metricsRouter from "./routes/metrics";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import compression from "compression";
import { requestSizeLimit, xssProtection, sanitizeRequest } from "./middleware/security";
import { csrfProtection, addCSRFToken, getCSRFToken } from "./middleware/csrf";
import { bookkeepingRouter } from "./routes/bookkeeping";
import { taxRouter } from "./routes/tax";
import { complianceScannerRouter } from "./routes/compliance-scanner";
import { legalAidRouter } from "./routes/legal-aid";
import { legalRouter } from "./routes/legal";
import { syncRouter } from "./routes/sync";
import { receiptsRouter } from "./routes/receipts";
import { costSavingsRouter } from "./routes/cost-savings";
import { serviceControlRouter } from "./routes/service-control";
import { databaseUtilitiesRouter } from "./routes/database-utilities";
import reportsRouter from "./routes/reports";
import workflowsRouter from "./routes/workflows";
import notificationsRouter from "./routes/notifications";
import cacheRouter from "./routes/cache";
import validationRouter from "./routes/data-validation";
import configRouter from "./routes/system-config";
import emailTemplatesRouter from "./routes/email-templates";
import { smsRouter } from "./routes/sms";
import { passwordResetRouter } from "./routes/password-reset";
import aiAgentMonitoringRouter from "./routes/ai-agent-monitoring";
import contextOptimizationRouter from "./routes/context-optimization";
import alertsRouter from "./routes/alerts";
import conflictsRouter from "./routes/scheduling-conflicts";
import automationRouter from "./routes/job-automation";
import completionRouter from "./routes/job-completion";
import notesRouter from "./routes/job-notes";
import communicationsRouter from "./routes/customer-communications";
import paymentHistoryRouter from "./routes/payment-history";
import jobCostsRouter from "./routes/job-costs";
import complianceEnhancedRouter from "./routes/compliance-enhanced";
import partsAnalyticsRouter from "./routes/parts-analytics";
import financialReportsRouter from "./routes/financial-reports";
import performanceRouter from "./routes/employee-performance";
import jobPhotosRouter from "./routes/job-photos";
import satisfactionRouter from "./routes/customer-satisfaction";
import partsImportRouter from "./routes/parts-import";
import { vendorMaterialImportRouter } from "./routes/vendor-material-import";
import inventoryRouter from "./routes/inventory";
import timeTrackingRouter from "./routes/time-tracking";
import { timeCardsRouter } from "./routes/time-cards";
import customerSearchRouter from "./routes/customer-search";
import paymentProcessingRouter from "./routes/payment-processing";
import payrollRouter from "./routes/payroll";
import employeeBankAccountsRouter from "./routes/employee-bank-accounts";
import employeePortalRouter from "./routes/employee-portal";
import customerPortalRouter from "./routes/customer-portal";
import webhooksRouter from "./routes/webhooks";
import apiVersioningRouter from "./routes/api-versioning";
import { apiVersioningMiddleware } from "./middleware/apiVersioning";
// GraphQL router - optional, only load if express-graphql is available
let graphqlRouter: any = null;
try {
  graphqlRouter = require("./routes/graphql").default;
} catch (error) {
  console.warn('[Index] GraphQL router not available. GraphQL features will be unavailable.');
}
import multiTenancyRouter from "./routes/multi-tenancy";
import { initializeErrorTracking } from "./utils/errorTracking";
import { initializeLogRotation } from "./utils/logRotation";
import { initializeCache } from "./services/cacheService";
import { performanceMiddleware } from "./utils/performanceMonitor";
import { validateConfigOrExit, getConfigSummary } from "./utils/configValidator";
import { startApiKeyRotationJob } from "./services/apiKeyRotationService";

// Validate configuration and start background services outside test mode
if (process.env.NODE_ENV !== 'test') {
  validateConfigOrExit();
  // Initialize error tracking (Sentry) if configured
  initializeErrorTracking();
  // Initialize log rotation
  initializeLogRotation();
  // Initialize cache service (Redis or in-memory)
  initializeCache(process.env.REDIS_URL);
  // Start API key rotation background job
  startApiKeyRotationJob();
}

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
app.use(
  cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : true,
    credentials: true,
  })
);

// Security middleware (before body parsing)
app.use(xssProtection);
app.use(requestSizeLimit(10 * 1024 * 1024)); // 10MB limit

// Body parsing with size limit
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request sanitization
app.use(sanitizeRequest);

// CSRF protection (skip for API key authenticated requests)
app.get("/api/csrf-token", getCSRFToken);
app.use(addCSRFToken); // Add token to all responses
app.use(csrfProtection); // Verify token on state-changing requests

// Response compression (gzip/deflate)
app.use(compression({
  filter: (req: express.Request, res: express.Response) => {
    // Don't compress if client doesn't support it
    if (req.headers['x-no-compression']) {
      return false;
    }
    // Use compression for all other requests
    return compression.filter(req, res);
  },
  level: 6, // Compression level (1-9, 6 is a good balance)
  threshold: 1024, // Only compress responses larger than 1KB
}));

// Apply logging middleware
app.use(requestLogger);

// Apply performance monitoring middleware
app.use(performanceMiddleware);

// Apply health monitoring middleware (after logging, before routes)
app.use(healthMonitoringMiddleware);

// Apply mobile optimization middleware globally
app.use(mobileOptimization);
app.use(optimizeResponse);

// Health check endpoints (no auth required)
const adminWebDist = process.env.ADMIN_WEB_DIST
  ? path.resolve(process.env.ADMIN_WEB_DIST)
  : path.resolve(__dirname, "../../web");
const hasAdminWebDist = fs.existsSync(path.join(adminWebDist, "index.html"));

app.get("/health", (_req: express.Request, res: express.Response) => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    version: "1.0.0",
    betaAccessEnabled: isBetaAccessEnabled(),
  });
});

app.get("/robots.txt", (_req: express.Request, res: express.Response) => {
  res.type("text/plain");
  res.send("User-agent: *\nDisallow: /\n");
});

// FS-Tech Beta Access login/session/device-code routes (accessible before gate)
app.use("/beta-access", betaAccessRouter);

// Fail-closed FS-Tech Beta Access Gate (active when BETA_ACCESS_ENABLED=true)
// Protects static SPA assets, /api-docs, /api/*, and /api/v1/* behind fs-tech.io Beta auth
app.use(requireBetaAccess);

if (!hasAdminWebDist) {
  app.get("/", (_req: express.Request, res: express.Response) => {
    res.json({
      status: "ok",
      message: "Service Department backend is running.",
      version: "1.0.0",
    });
  });
}

// Rate limiting removed - no longer applied globally

// API Documentation (Swagger/OpenAPI)
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: "The Service Department API Documentation",
}));

// OpenAPI JSON endpoint
app.get("/api-docs.json", (_req: express.Request, res: express.Response) => {
  res.setHeader("Content-Type", "application/json");
  res.send(swaggerSpec);
});

// API versioning - mount v1 routes
const v1Router = express.Router();

// Mount /auth route FIRST (public endpoints)
v1Router.use("/auth", authRouter);
// Mount /users route FIRST before optionalAuthenticateApiKey
// This ensures /users/me is accessible without optional auth interfering
v1Router.use("/users", usersRouter);
v1Router.use("/password-reset", passwordResetRouter);

// Apply optional authentication to all v1 routes (except /users and /password-reset which are already mounted)
v1Router.use(optionalAuthenticateApiKey);

// Mount v1 API routes
v1Router.use("/jobs", jobsRouter);
v1Router.use("/customers", customersRouter);
v1Router.use("/", billingProfilesRouter); // Mount at root to handle both /billing-profiles and /customers/:id/billing-profiles
v1Router.use("/intake", intakeRouter);
v1Router.use("/parts", partsRouter);
v1Router.use("/suppliers", suppliersRouter);
v1Router.use("/supplier-parts", supplierPartsRouter);
v1Router.use("/quotes", quotesRouter);
v1Router.use("/invoices", invoicesRouter);
v1Router.use("/purchase-orders", purchaseOrdersRouter);
v1Router.use("/supplier-invoices", supplierInvoicesRouter);
v1Router.use("/payments", paymentsRouter);
v1Router.use("/", schedulingRouter); // Mount at root to handle /jobs/:id/schedule and /scheduling/upcoming
v1Router.use("/calendar", calendarRouter);
v1Router.use("/files", filesRouter);
v1Router.use("/compliance", complianceRouter);
v1Router.use("/bank-accounts", bankAccountsRouter);
v1Router.use("/quickbooks", quickbooksRouter);
v1Router.use("/emails", emailsRouter);
v1Router.use("/transcription", transcriptionRouter);
v1Router.use("/api-keys", apiKeysRouter);
v1Router.use("/employees", employeesRouter);
v1Router.use("/ai-agents", aiAgentsRouter);
v1Router.use("/master-ai", masterAIRouter);
v1Router.use("/health", healthRouter);
v1Router.use("/bookkeeping", bookkeepingRouter);
v1Router.use("/tax", taxRouter);
v1Router.use("/compliance-scanner", complianceScannerRouter);
v1Router.use("/legal-aid", legalAidRouter);
v1Router.use("/legal", legalRouter);
v1Router.use("/sync", syncRouter);
v1Router.use("/receipts", receiptsRouter);
v1Router.use("/cost-savings", costSavingsRouter);
v1Router.use("/service", serviceControlRouter);
v1Router.use("/database-utilities", databaseUtilitiesRouter);
v1Router.use("/reports", reportsRouter);
v1Router.use("/workflows", workflowsRouter);
v1Router.use("/notifications", notificationsRouter);
v1Router.use("/cache", cacheRouter);
v1Router.use("/data-validation", validationRouter);
v1Router.use("/system-config", configRouter);
v1Router.use("/email-templates", emailTemplatesRouter);
v1Router.use("/ai-agent-monitoring", aiAgentMonitoringRouter);
v1Router.use("/context-optimization", contextOptimizationRouter);
v1Router.use("/alerts", alertsRouter);
v1Router.use("/scheduling-conflicts", conflictsRouter);
v1Router.use("/job-automation", automationRouter);
v1Router.use("/job-completion", completionRouter);
v1Router.use("/job-notes", notesRouter);
v1Router.use("/customer-communications", communicationsRouter);
v1Router.use("/payment-history", paymentHistoryRouter);
v1Router.use("/job-costs", jobCostsRouter);
v1Router.use("/compliance-enhanced", complianceEnhancedRouter);
v1Router.use("/parts-analytics", partsAnalyticsRouter);
v1Router.use("/financial-reports", financialReportsRouter);
v1Router.use("/employee-performance", performanceRouter);
v1Router.use("/job-photos", jobPhotosRouter);
v1Router.use("/customer-satisfaction", satisfactionRouter);
v1Router.use("/parts-import", partsImportRouter);
v1Router.use("/vendor-material-import", vendorMaterialImportRouter);
v1Router.use("/inventory", inventoryRouter);
v1Router.use("/employee-scheduling", employeeSchedulingRouter);
v1Router.use("/time-tracking", timeTrackingRouter);
v1Router.use("/customer-search", customerSearchRouter);
v1Router.use("/payment-processing", paymentProcessingRouter);
v1Router.use("/payroll", payrollRouter);
v1Router.use("/employee-bank-accounts", employeeBankAccountsRouter);
v1Router.use("/employee-portal", employeePortalRouter);
v1Router.use("/customer-portal", customerPortalRouter);
v1Router.use("/webhooks", webhooksRouter);
v1Router.use("/versioning", apiVersioningRouter);
v1Router.use("/time-cards", timeCardsRouter);
v1Router.use("/scheduling", schedulesRouter);
v1Router.use("/google", googleRouter);
v1Router.use("/metrics", metricsRouter);
v1Router.use("/sms", smsRouter);
if (graphqlRouter) {
  v1Router.use("/graphql", graphqlRouter);
}
v1Router.use("/", multiTenancyRouter);
// /users is already mounted above, before optionalAuthenticateApiKey

// Mount v1 router at /api/v1
app.use("/api/v1", v1Router);

// Backward compatibility: also mount at /api (without version)
// IMPORTANT: Mount specific routes BEFORE generic /api routes to prevent route interception
app.use("/api/master-ai", masterAIRouter);
app.use("/api/cost-savings", costSavingsRouter);
app.use("/api/ai-agents", aiAgentsRouter);
app.use("/api/health", healthRouter);
app.use("/api/metrics", metricsRouter);
app.use("/api/bookkeeping", bookkeepingRouter);
app.use("/api/tax", taxRouter);
app.use("/api/compliance-scanner", complianceScannerRouter);
app.use("/api/legal-aid", legalAidRouter);
app.use("/api/legal", legalRouter);
app.use("/api/sync", syncRouter);
app.use("/api/receipts", receiptsRouter);
app.use("/api/service", serviceControlRouter);
app.use("/api/database-utilities", databaseUtilitiesRouter);
app.use("/api/reports", reportsRouter);
app.use("/api/workflows", workflowsRouter);
app.use("/api/notifications", notificationsRouter);
app.use("/api/cache", cacheRouter);
app.use("/api/data-validation", validationRouter);
app.use("/api/system-config", configRouter);
app.use("/api/email-templates", emailTemplatesRouter);
app.use("/api/ai-agent-monitoring", aiAgentMonitoringRouter);
app.use("/api/context-optimization", contextOptimizationRouter);
app.use("/api/alerts", alertsRouter);
app.use("/api/scheduling-conflicts", conflictsRouter);
app.use("/api/job-automation", automationRouter);
app.use("/api/job-completion", completionRouter);
app.use("/api/job-notes", notesRouter);
app.use("/api/customer-communications", communicationsRouter);
app.use("/api/payment-history", paymentHistoryRouter);
app.use("/api/job-costs", jobCostsRouter);
app.use("/api/compliance-enhanced", complianceEnhancedRouter);
app.use("/api/parts-analytics", partsAnalyticsRouter);
app.use("/api/financial-reports", financialReportsRouter);
app.use("/api/employee-performance", performanceRouter);
app.use("/api/job-photos", jobPhotosRouter);
app.use("/api/customer-satisfaction", satisfactionRouter);
app.use("/api/parts-import", partsImportRouter);
app.use("/api/vendor-material-import", vendorMaterialImportRouter);
app.use("/api/inventory", inventoryRouter);
app.use("/api/employee-scheduling", employeeSchedulingRouter);
app.use("/api/time-tracking", timeTrackingRouter);
app.use("/api/time-cards", timeCardsRouter);
app.use("/api/payroll", payrollRouter);
app.use("/api/employee-bank-accounts", employeeBankAccountsRouter);
app.use("/api/sms", smsRouter);
app.use("/api/customer-search", customerSearchRouter);
app.use("/api/payment-processing", paymentProcessingRouter);
app.use("/api/employee-portal", employeePortalRouter);
app.use("/api/customer-portal", customerPortalRouter);
app.use("/api/webhooks", webhooksRouter);
app.use("/api/jobs", jobsRouter);
app.use("/api/customers", customersRouter);
app.use("/api/intake", intakeRouter);
app.use("/api/parts", partsRouter);
app.use("/api/suppliers", suppliersRouter);
app.use("/api/supplier-parts", supplierPartsRouter);
app.use("/api/quotes", quotesRouter);
app.use("/api/invoices", invoicesRouter);
app.use("/api/purchase-orders", purchaseOrdersRouter);
app.use("/api/supplier-invoices", supplierInvoicesRouter);
app.use("/api/payments", paymentsRouter);
app.use("/api/calendar", calendarRouter);
app.use("/api/scheduling", schedulesRouter); // Schedule entity CRUD routes
app.use("/api/files", filesRouter);
app.use("/api/compliance", complianceRouter);
app.use("/api/bank-accounts", bankAccountsRouter);
app.use("/api/quickbooks", quickbooksRouter);
app.use("/api/emails", emailsRouter);
app.use("/api/transcription", transcriptionRouter);
app.use("/api/api-keys", apiKeysRouter);
app.use("/api/auth", authRouter);
app.use("/api/users", usersRouter);
app.use("/api/password-reset", passwordResetRouter);
app.use("/api/employees", employeesRouter);
// Mount generic /api routes LAST (after all specific routes)
app.use("/api", billingProfilesRouter);
app.use("/api", schedulingRouter);

// Debug: Log route registration (using logger in production)
if (process.env.NODE_ENV === 'development') {
  console.log('[ROUTES] Master AI router registered at /api/master-ai');
  console.log('[ROUTES] Cost Savings router registered at /api/cost-savings');
}
// Mount Google router BEFORE optional auth to allow /callback route
app.use("/api/google", googleRouter);

// Serve built Admin Web UI when bundled alongside the backend (e.g., fs-dev Docker container)
// Protected by requireBetaAccess mounted above.
if (hasAdminWebDist) {
  app.use(express.static(adminWebDist, { index: "index.html" }));
  app.get("*", (req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (
      req.path.startsWith("/api/") ||
      req.path === "/api" ||
      req.path.startsWith("/api-docs") ||
      req.path.startsWith("/beta-access")
    ) {
      next();
      return;
    }
    res.sendFile(path.join(adminWebDist, "index.html"));
  });
}

// Note: Rate limiting for specific endpoints should be applied in the route files
// Global rate limiting is already applied above

// Error handling middleware (must be last)
app.use(errorLogger);

// 404 handler for unmatched routes (before error handler)
app.use(notFoundHandler);

// Global error handler (must be last)
app.use(errorHandler);

// Store app reference for route enumeration
let appInstance: express.Express | null = null;

// Function to get app instance (for route enumeration)
export function getAppInstance(): express.Express {
  return appInstance || app;
}

// Set app instance after creation
appInstance = app;

export { app };
export default app;

const port = process.env.PORT || 4000;
if (require.main === module) {
  app.listen(port, () => {
    const { logger } = require('./utils/logger');
    const appLogger = logger.withContext('Server');
    
    appLogger.info(`Service Department backend listening on port ${port}`);
    appLogger.info(`API Documentation available at http://localhost:${port}/api-docs`);
  });
}
