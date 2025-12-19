/**
 * GraphQL API Routes
 * Provides GraphQL endpoint with query, mutation, and subscription support
 */

import { Router, Request, Response } from 'express';
import { graphqlHTTP } from 'express-graphql';
import { schema } from '../graphql/schema';
import { resolvers } from '../graphql/resolvers';
import { optionalAuth } from '../middleware/auth';
import { logger } from '../utils/logger';

const graphqlRouter = Router();
const routeLogger = logger.withContext('GraphQLRoutes');

// Apply optional authentication
graphqlRouter.use(optionalAuth);

/**
 * GraphQL endpoint
 * POST /api/graphql
 * GET /api/graphql (for GraphiQL in development)
 */
graphqlRouter.use(
  '/',
  graphqlHTTP((req: Request, res: Response) => {
    const context = {
      req: req as any,
      user: (req as any).user,
    };

    return {
      schema,
      rootValue: resolvers,
      context,
      graphiql: process.env.NODE_ENV !== 'production', // Enable GraphiQL in development
      customFormatErrorFn: (error: any) => {
        routeLogger.error('GraphQL error', {
          message: error.message,
          locations: error.locations,
          path: error.path,
          stack: error.stack,
        });

        return {
          message: error.message,
          locations: error.locations,
          path: error.path,
          // Don't expose stack trace in production
          ...(process.env.NODE_ENV !== 'production' && { stack: error.stack }),
        };
      },
    };
  })
);

export default graphqlRouter;

