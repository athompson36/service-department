import express from "express";
import cors from "cors";
import dotenv from "dotenv";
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
import { complianceRouter } from "./routes/compliance";
import { bankAccountsRouter } from "./routes/bank-accounts";
import { quickbooksRouter } from "./routes/quickbooks";
import { emailsRouter } from "./routes/emails";
import { transcriptionRouter } from "./routes/transcription";
import { apiKeysRouter } from "./routes/api-keys";
import { usersRouter } from "./routes/users";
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
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import compression from "compression";
import { bookkeepingRouter } from "./routes/bookkeeping";
import { taxRouter } from "./routes/tax";
import { complianceScannerRouter } from "./routes/compliance-scanner";
import { legalAidRouter } from "./routes/legal-aid";
import { receiptsRouter } from "./routes/receipts";
import { costSavingsRouter } from "./routes/cost-savings";
import { serviceControlRouter } from "./routes/service-control";
import { databaseUtilitiesRouter } from "./routes/database-utilities";
import { initializeErrorTracking } from "./utils/errorTracking";

dotenv.config();

// Initialize error tracking (Sentry) if configured
initializeErrorTracking();

const app = express();
app.use(cors());
app.use(express.json());

// Response compression (gzip/deflate)
app.use(compression({
  filter: (req, res) => {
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

// Apply health monitoring middleware (after logging, before routes)
app.use(healthMonitoringMiddleware);

// Apply mobile optimization middleware globally
app.use(mobileOptimization);
app.use(optimizeResponse);

// Health check endpoint (no auth required) - BEFORE rate limiting
app.get("/", (_req, res) => {
  res.json({
    status: "ok",
    message: "Service Department backend is running.",
    version: "1.0.0",
  });
});

// Rate limiting removed - no longer applied globally

// API Documentation (Swagger/OpenAPI)
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: "The Service Department API Documentation",
}));

// OpenAPI JSON endpoint
app.get("/api-docs.json", (_req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.send(swaggerSpec);
});

// API versioning - mount v1 routes
const v1Router = express.Router();

// Mount /users route FIRST before optionalAuthenticateApiKey
// This ensures /users/me is accessible without optional auth interfering
v1Router.use("/users", usersRouter);

// Apply optional authentication to all v1 routes (except /users which is already mounted)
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
v1Router.use("/receipts", receiptsRouter);
v1Router.use("/cost-savings", costSavingsRouter);
v1Router.use("/service", serviceControlRouter);
v1Router.use("/database-utilities", databaseUtilitiesRouter);
// /users is already mounted above, before optionalAuthenticateApiKey

// Mount v1 router at /api/v1
app.use("/api/v1", v1Router);

// Backward compatibility: also mount at /api (without version)
// IMPORTANT: Mount specific routes BEFORE generic /api routes to prevent route interception
app.use("/api/master-ai", masterAIRouter);
app.use("/api/cost-savings", costSavingsRouter);
app.use("/api/ai-agents", aiAgentsRouter);
app.use("/api/health", healthRouter);
app.use("/api/bookkeeping", bookkeepingRouter);
app.use("/api/tax", taxRouter);
app.use("/api/compliance-scanner", complianceScannerRouter);
app.use("/api/legal-aid", legalAidRouter);
app.use("/api/receipts", receiptsRouter);
app.use("/api/service", serviceControlRouter);
app.use("/api/database-utilities", databaseUtilitiesRouter);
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
app.use("/api/files", filesRouter);
app.use("/api/compliance", complianceRouter);
app.use("/api/bank-accounts", bankAccountsRouter);
app.use("/api/quickbooks", quickbooksRouter);
app.use("/api/emails", emailsRouter);
app.use("/api/transcription", transcriptionRouter);
app.use("/api/api-keys", apiKeysRouter);
app.use("/api/users", usersRouter);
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

const port = process.env.PORT || 4000;
app.listen(port, () => {
  const { logger } = require('./utils/logger');
  const appLogger = logger.withContext('Server');
  
  appLogger.info(`Service Department backend listening on port ${port}`);
  appLogger.info(`API Documentation available at http://localhost:${port}/api-docs`);
  
  // Debug: Verify routes are actually registered (development only)
  if (process.env.NODE_ENV === 'development') {
    try {
      appLogger.debug('Checking registered routes...');
      const routes: string[] = [];
      if (app._router && app._router.stack) {
        app._router.stack.forEach((layer: any) => {
          if (layer.route) {
            routes.push(`${layer.route.stack[0].method.toUpperCase()} ${layer.route.path}`);
          } else if (layer.name === 'router' && layer.regexp) {
            const path = layer.regexp.toString().replace(/^\^\\\/?|\$\/i/g, '').replace(/\\\//g, '/');
            routes.push(`Router mounted at: ${path}`);
          }
        });
        appLogger.debug(`Total routes registered: ${routes.length}`);
        const masterAIRoutes = routes.filter((r: string) => r.includes('master-ai'));
        appLogger.debug(`Master AI routes found: ${masterAIRoutes.length}`);
      }
    } catch (error) {
      appLogger.error('Could not enumerate routes', error as Error);
    }
  }
});
