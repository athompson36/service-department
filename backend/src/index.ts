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
import { googleRouter } from "./routes/google";
import { calendarRouter } from "./routes/calendar";
import { filesRouter } from "./routes/files";
import { defaultRateLimiter, strictRateLimiter, uploadRateLimiter } from "./middleware/rateLimit";
import { optionalAuthenticateApiKey } from "./middleware/auth";
import { mobileOptimization, optimizeResponse } from "./middleware/mobileOptimization";
import swaggerUi from "swagger-ui-express";
import { swaggerSpec } from "./config/swagger";
import { requestLogger, errorLogger } from "./middleware/logging";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// Apply logging middleware
app.use(requestLogger);

// Apply mobile optimization middleware globally
app.use(mobileOptimization);
app.use(optimizeResponse);

// Apply default rate limiting globally
app.use(defaultRateLimiter);

// Health check endpoint (no auth required)
app.get("/", (_req, res) => {
  res.json({
    status: "ok",
    message: "The Service Department backend is running.",
    version: "1.0.0",
  });
});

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
// /users is already mounted above, before optionalAuthenticateApiKey

// Mount v1 router at /api/v1
app.use("/api/v1", v1Router);

// Backward compatibility: also mount at /api (without version)
app.use("/api/jobs", jobsRouter);
app.use("/api/customers", customersRouter);
app.use("/api", billingProfilesRouter);
app.use("/api/intake", intakeRouter);
app.use("/api/parts", partsRouter);
app.use("/api/suppliers", suppliersRouter);
app.use("/api/supplier-parts", supplierPartsRouter);
app.use("/api/quotes", quotesRouter);
app.use("/api/invoices", invoicesRouter);
app.use("/api/purchase-orders", purchaseOrdersRouter);
app.use("/api/supplier-invoices", supplierInvoicesRouter);
app.use("/api/payments", paymentsRouter);
app.use("/api", schedulingRouter);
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
app.use("/api/ai-agents", aiAgentsRouter);
// Mount Google router BEFORE optional auth to allow /callback route
app.use("/api/google", googleRouter);

// Note: Rate limiting for specific endpoints should be applied in the route files
// Global rate limiting is already applied above

// Error handling middleware (must be last)
app.use(errorLogger);

// Global error handler
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: process.env.NODE_ENV === 'production' 
        ? 'An internal error occurred' 
        : err.message,
    },
  });
});

const port = process.env.PORT || 4000;
app.listen(port, () => {
  console.log(`The Service Department backend listening on port ${port}`);
  console.log(`API Documentation available at http://localhost:${port}/api-docs`);
});
