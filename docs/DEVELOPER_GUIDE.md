# Developer Guide

## Overview

This guide provides information for developers working on The Service Department codebase, including architecture, development workflow, and contributing guidelines.

## Architecture

### System Overview

The Service Department system consists of three main components:

1. **Backend API** - Node.js/Express REST API
2. **Admin Dashboard** - React/Electron web application
3. **Mobile App** - React Native mobile application

### Backend Architecture

```
backend/
├── src/
│   ├── config/          # Configuration files
│   ├── lib/             # Shared libraries (Prisma, etc.)
│   ├── middleware/      # Express middleware
│   ├── routes/          # API route handlers
│   ├── services/        # Business logic services
│   ├── utils/           # Utility functions
│   └── types/           # TypeScript type definitions
├── prisma/              # Database schema and migrations
└── __tests__/           # Test files
```

### Technology Stack

**Backend:**
- Node.js 20+
- Express.js
- TypeScript
- Prisma ORM
- PostgreSQL
- Jest (testing)

**Admin Dashboard:**
- React
- Electron
- TypeScript
- Material-UI

**Mobile App:**
- React Native
- TypeScript
- Expo

## Development Setup

### Prerequisites

- Node.js 20.19+ or 22.12+ or 24.0+
- PostgreSQL 14+
- Docker (optional, for containerized development)
- Git

### Initial Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/athompson36/service-department.git
   cd service-department
   ```

2. **Install dependencies:**
   ```bash
   # Backend
   cd backend
   npm install
   
   # Admin app
   cd ../admin-app
   npm install
   
   # Mobile app
   cd ../mobile-app
   npm install
   ```

3. **Set up environment variables:**
   ```bash
   # Copy example env file
   cp backend/.env.example backend/.env
   
   # Edit .env with your configuration
   nano backend/.env
   ```

4. **Set up database:**
   ```bash
   cd backend
   npx prisma migrate dev
   npx prisma generate
   ```

5. **Start development servers:**
   ```bash
   # Backend
   cd backend
   npm run dev
   
   # Admin app (in another terminal)
   cd admin-app
   npm start
   ```

### Docker Setup (Alternative)

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

## Development Workflow

### Branch Strategy

- `main` - Production-ready code
- `develop` - Integration branch for features
- `feature/*` - Feature branches
- `fix/*` - Bug fix branches
- `hotfix/*` - Critical production fixes

### Making Changes

1. **Create a feature branch:**
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make your changes:**
   - Write code following the style guide
   - Add tests for new functionality
   - Update documentation as needed

3. **Run tests:**
   ```bash
   cd backend
   npm test
   ```

4. **Commit your changes:**
   ```bash
   git add .
   git commit -m "feat: add your feature description"
   ```

5. **Push and create pull request:**
   ```bash
   git push origin feature/your-feature-name
   ```

### Code Style

- Use TypeScript for all new code
- Follow ESLint configuration
- Use Prettier for code formatting
- Write self-documenting code with clear variable names
- Add JSDoc comments for public functions

### Testing

- Write unit tests for services and utilities
- Write integration tests for API routes
- Aim for 80%+ code coverage
- Run tests before committing:
  ```bash
  npm test
  ```

### Database Migrations

1. **Create a migration:**
   ```bash
   cd backend
   npx prisma migrate dev --name your_migration_name
   ```

2. **Apply migrations:**
   ```bash
   npx prisma migrate deploy
   ```

3. **Generate Prisma client:**
   ```bash
   npx prisma generate
   ```

## API Development

### Adding a New Endpoint

1. **Create route file** (if needed) in `backend/src/routes/`
2. **Add route handler:**
   ```typescript
   import { Router } from 'express';
   export const myRouter = Router();
   
   myRouter.get('/', asyncHandler(async (req, res) => {
     // Handler logic
   }));
   ```

3. **Register route** in `backend/src/index.ts`

4. **Add validation** using validation middleware

5. **Add error handling** using asyncHandler

6. **Add Swagger documentation** using JSDoc comments

7. **Write tests** in `backend/src/__tests__/integration/`

### Validation

Use the validation utilities:

```typescript
import { validateEmail, validateId } from '../utils/validation';

if (!validateEmail(email)) {
  throw new ValidationError('Invalid email format');
}
```

### Error Handling

Use standardized error classes:

```typescript
import { NotFoundError, ValidationError } from '../utils/errors';

if (!resource) {
  throw new NotFoundError('Resource', id);
}
```

### Logging

Use the structured logger:

```typescript
import { logger } from '../utils/logger';

const routeLogger = logger.withContext('MyRoute');
routeLogger.info('Operation completed', { data });
```

## Database Schema

### Key Tables

- **Customer** - Customer information
- **Job** - Job/work orders
- **Quote** - Customer quotes
- **Invoice** - Invoices and billing
- **Part** - Parts and materials inventory
- **Supplier** - Supplier information
- **Employee** - Employee records
- **User** - System users
- **ApiKey** - API authentication keys

### Viewing Schema

```bash
cd backend
npx prisma studio
```

This opens a visual database browser.

## Contributing

### Pull Request Process

1. Fork the repository
2. Create your feature branch
3. Make your changes
4. Add tests
5. Ensure all tests pass
6. Update documentation
7. Submit pull request with clear description

### Pull Request Guidelines

- Use descriptive titles
- Include detailed description of changes
- Reference related issues
- Include screenshots for UI changes
- Ensure CI checks pass

### Code Review

- All code must be reviewed before merging
- Address review comments promptly
- Be respectful and constructive in reviews

## Deployment

See `docs/DEPLOYMENT.md` for detailed deployment instructions.

### Environment Variables

Key environment variables:

- `DATABASE_URL` - PostgreSQL connection string
- `OPENAI_API_KEY` - OpenAI API key for AI features
- `SENTRY_DSN` - Sentry error tracking DSN
- `NODE_ENV` - Environment (development/production)

## Troubleshooting

### Common Issues

**Database connection errors:**
- Check DATABASE_URL in .env
- Ensure PostgreSQL is running
- Verify database exists

**Port already in use:**
- Change port in .env
- Kill process using the port

**Prisma client errors:**
- Run `npx prisma generate`
- Check Prisma schema syntax

**Test failures:**
- Ensure database is set up for tests
- Check test environment variables
- Review test output for specific errors

## Resources

- [API Documentation](./API_DOCUMENTATION.md)
- [Testing Guide](./TESTING_INFRASTRUCTURE.md)
- [Deployment Guide](./PRODUCTION_DEPLOYMENT.md)
- [Prisma Documentation](https://www.prisma.io/docs)

## Getting Help

- Check existing documentation
- Review code comments
- Ask in team chat
- Create an issue for bugs
- Contact project maintainers

