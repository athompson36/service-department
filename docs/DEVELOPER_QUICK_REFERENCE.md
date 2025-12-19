# Developer Quick Reference Guide

Quick reference for common tasks and workflows in the Service Department Management System.

## Table of Contents

- [Getting Started](#getting-started)
- [Common Tasks](#common-tasks)
- [Testing](#testing)
- [Database](#database)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)

---

## Getting Started

### Initial Setup

```bash
# Clone repository
git clone <repository-url>
cd service-departmen

# Backend setup
cd backend
npm install
cp .env.example .env
npx prisma migrate dev
npm run dev

# Admin App setup
cd ../admin-app
npm install
npm start

# Mobile App setup
cd ../mobile
npm install
npm start
```

### Environment Variables

**Backend (.env):**
```env
DATABASE_URL=postgresql://user:password@localhost:5432/service_department
PORT=4000
NODE_ENV=development
OPENAI_API_KEY=sk-...
API_KEY_SECRET=your-secret-key
```

**Admin App:** Uses Electron, no .env needed

**Mobile App:** Configure API URL in `src/config/api.ts`

---

## Common Tasks

### Adding a New API Endpoint

1. **Create service** (`backend/src/services/`):
   ```typescript
   export const newService = {
     async getItems() {
       return await prisma.item.findMany();
     }
   };
   ```

2. **Create route** (`backend/src/routes/`):
   ```typescript
   router.get('/', asyncHandler(async (req, res) => {
     const items = await newService.getItems();
     res.json({ success: true, data: items });
   }));
   ```

3. **Add validation** (use validation utilities):
   ```typescript
   import { validateRequest } from '../middleware/validation';
   
   router.post('/',
     validateRequest({
       body: {
         name: { type: 'string', required: true },
       }
     }),
     asyncHandler(async (req, res) => { ... })
   );
   ```

4. **Register route** (`backend/src/index.ts`):
   ```typescript
   app.use('/api/v1/items', itemsRouter);
   ```

5. **Write tests** (`backend/src/__tests__/routes/items.test.ts`)

### Adding a New Database Model

1. **Update schema** (`backend/prisma/schema.prisma`):
   ```prisma
   model Item {
     id        String   @id @default(cuid())
     name      String
     createdAt DateTime @default(now())
   }
   ```

2. **Create migration**:
   ```bash
   npx prisma migrate dev --name add_item_model
   ```

3. **Generate Prisma client**:
   ```bash
   npx prisma generate
   ```

### Adding a New Component (Admin App)

1. **Create component** (`admin-app/src/components/`):
   ```jsx
   import React from 'react';
   import './NewComponent.css';

   function NewComponent({ prop1, prop2 }) {
     return <div className="new-component">...</div>;
   }

   export default NewComponent;
   ```

2. **Create styles** (`admin-app/src/components/NewComponent.css`)

3. **Write tests** (`admin-app/src/__tests__/components/NewComponent.test.jsx`)

### Adding a New Screen (Mobile App)

1. **Create screen** (`mobile/src/screens/NewScreen.tsx`):
   ```tsx
   import React from 'react';
   import { View, Text } from 'react-native';

   export default function NewScreen() {
     return (
       <View>
         <Text>New Screen</Text>
       </View>
     );
   }
   ```

2. **Add to navigation** (`mobile/App.tsx`):
   ```tsx
   <Stack.Screen name="NewScreen" component={NewScreen} />
   ```

3. **Update types** (`mobile/src/types/navigation.ts`):
   ```typescript
   export type RootStackParamList = {
     // ...
     NewScreen: undefined;
   };
   ```

---

## Testing

### Running Tests

**Backend:**
```bash
cd backend
npm test              # Run all tests
npm run test:watch    # Watch mode
npm run test:coverage # With coverage
```

**Admin App:**
```bash
cd admin-app
npm test
npm run test:coverage
```

**Mobile App:**
```bash
cd mobile
npm test
npm run test:coverage
```

### Writing Tests

**Backend Service Test:**
```typescript
describe('serviceName', () => {
  it('should do something', async () => {
    const result = await service.method();
    expect(result).toBeDefined();
  });
});
```

**Component Test (Admin App):**
```jsx
describe('ComponentName', () => {
  it('renders correctly', () => {
    render(<ComponentName />);
    expect(screen.getByText('Text')).toBeInTheDocument();
  });
});
```

**Component Test (Mobile App):**
```tsx
describe('ComponentName', () => {
  it('renders correctly', () => {
    render(<ComponentName />);
    expect(screen.getByText('Text')).toBeTruthy();
  });
});
```

---

## Database

### Common Commands

```bash
# Create migration
npx prisma migrate dev --name migration_name

# Apply migrations
npx prisma migrate deploy

# Reset database
npx prisma migrate reset

# View database
npx prisma studio

# Generate Prisma client
npx prisma generate

# Seed database
npm run db:seed
```

### Database Backup/Restore

```bash
# Backup
./scripts/backup-database.sh

# Restore
./scripts/restore-database.sh backup-file.sql
```

---

## Deployment

### Development

```bash
# Backend
cd backend && npm run dev

# Admin App
cd admin-app && npm start

# Mobile App
cd mobile && npm start
```

### Production

```bash
# Build and deploy
./deploy.sh

# Or using Docker
docker-compose -f docker-compose.prod.yml up -d
```

### SSL/TLS Setup

```bash
# Run SSL setup script
./scripts/setup-ssl.sh domain.com admin@domain.com

# Configure Nginx
sudo cp nginx.conf.example /etc/nginx/sites-available/service-department
sudo ln -s /etc/nginx/sites-available/service-department /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

---

## Troubleshooting

### Backend Issues

**Database connection fails:**
```bash
# Check database is running
docker-compose ps postgres

# Test connection
npx prisma db pull
```

**Port already in use:**
```bash
# Find process using port
lsof -i :4000

# Kill process
kill -9 <PID>
```

**Migration fails:**
```bash
# Reset database (WARNING: deletes data)
npx prisma migrate reset

# Or manually fix migration
npx prisma migrate resolve --applied migration_name
```

### Admin App Issues

**Electron won't start:**
```bash
# Clear cache
rm -rf ~/Library/Application\ Support/service-department-admin

# Rebuild
npm run build:renderer
```

**IPC errors:**
- Check `preload.js` is loaded
- Verify `contextBridge` is working
- Check main process handlers

### Mobile App Issues

**Build fails:**
```bash
# Clear cache
npm start -- --clear

# Reinstall dependencies
rm -rf node_modules
npm install
```

**API connection fails:**
- Check API URL in `src/config/api.ts`
- Verify backend is running
- Check network connectivity

---

## Code Style

### Backend (TypeScript)

- Use `asyncHandler` for route handlers
- Use validation middleware
- Use logger for logging
- Use error classes (NotFoundError, ValidationError, etc.)

### Admin App (JavaScript/React)

- Use functional components
- Use hooks for state management
- Follow existing component patterns
- Use CSS modules for styles

### Mobile App (TypeScript/React Native)

- Use TypeScript for type safety
- Use React Navigation for routing
- Use services for API calls
- Follow existing screen patterns

---

## Git Workflow

### Branch Naming

- `feature/feature-name` - New features
- `fix/bug-description` - Bug fixes
- `docs/documentation-update` - Documentation
- `test/test-description` - Tests

### Commit Messages

```
feat: Add customer export functionality
fix: Resolve authentication token expiration
docs: Update API documentation
test: Add tests for invoice service
```

### Pull Request Process

1. Create feature branch
2. Make changes and write tests
3. Ensure all tests pass
4. Update documentation if needed
5. Create pull request
6. Address review comments
7. Merge after approval

---

## Useful Commands

### Backend

```bash
npm run dev          # Start development server
npm test             # Run tests
npm run lint         # Lint code
npm run format       # Format code
npm run db:seed      # Seed database
npm run db:backup    # Backup database
```

### Admin App

```bash
npm start            # Start Electron app
npm run build        # Build for production
npm test             # Run tests
npm run lint         # Lint code
```

### Mobile App

```bash
npm start            # Start Expo
npm run ios          # Run on iOS
npm run android      # Run on Android
npm test             # Run tests
```

---

## Documentation Links

- [API Documentation](./API_DOCUMENTATION.md)
- [Database Schema](./DATABASE_SCHEMA.md)
- [Deployment Guide](./PRODUCTION_DEPLOYMENT.md)
- [Testing Guide](./TESTING_GUIDE.md)
- [Security Guide](./SECURITY.md)
- [Configuration Guide](./CONFIGURATION.md)

---

## Getting Help

- Check documentation in `docs/` directory
- Review existing code for patterns
- Check test files for examples
- Review error logs in `logs/` directory

---

## Quick Tips

1. **Always write tests** for new features
2. **Use TypeScript** in mobile app for type safety
3. **Follow existing patterns** in codebase
4. **Update documentation** when adding features
5. **Run linter** before committing
6. **Test locally** before creating PR
7. **Use meaningful commit messages**
8. **Keep components small** and focused

