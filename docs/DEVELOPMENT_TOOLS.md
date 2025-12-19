# Development Tools Guide

This guide covers the development tools and scripts available in the Service Department Management System.

## Table of Contents

- [Development Helper Script](#development-helper-script)
- [Code Generators](#code-generators)
- [Migration Helper](#migration-helper)
- [Seed Data Generator](#seed-data-generator)

## Development Helper Script

The `dev-helper.sh` script provides common development tasks and shortcuts.

### Usage

```bash
./scripts/dev-helper.sh <command> [options]
```

### Commands

#### Setup & Environment

**Setup project:**
```bash
./scripts/dev-helper.sh setup
```
Installs dependencies, sets up environment files, and generates Prisma client for all applications.

**Reset development environment:**
```bash
./scripts/dev-helper.sh reset
```
⚠️ **WARNING**: This will delete all data and reset the database.

**Clean build artifacts:**
```bash
./scripts/dev-helper.sh clean
```
Removes `node_modules`, `dist`, `build`, and `.next` folders.

#### Testing & Quality

**Run all tests:**
```bash
./scripts/dev-helper.sh test
```
Runs tests for backend, admin app, and mobile app.

**Run linters:**
```bash
./scripts/dev-helper.sh lint
```
Runs ESLint for all applications.

**Format code:**
```bash
./scripts/dev-helper.sh format
```
Formats code using Prettier for all applications.

#### Database Operations

**Reset database:**
```bash
./scripts/dev-helper.sh db:reset
```
⚠️ **WARNING**: This will delete all database data.

**Seed database:**
```bash
./scripts/dev-helper.sh db:seed
```
Seeds the database with sample data.

**Run migrations:**
```bash
./scripts/dev-helper.sh db:migrate
```
Runs pending database migrations.

**Open Prisma Studio:**
```bash
./scripts/dev-helper.sh db:studio
```
Opens Prisma Studio at http://localhost:5555.

#### Starting Services

**Start backend:**
```bash
./scripts/dev-helper.sh start:backend
```

**Start admin app:**
```bash
./scripts/dev-helper.sh start:admin
```

**Start mobile app:**
```bash
./scripts/dev-helper.sh start:mobile
```

**Start all services:**
```bash
./scripts/dev-helper.sh start:all
```
Starts all services in separate processes.

#### Building

**Build all applications:**
```bash
./scripts/dev-helper.sh build:all
```

#### Dependency Management

**Check for outdated dependencies:**
```bash
./scripts/dev-helper.sh check:deps
```

**Run security audit:**
```bash
./scripts/dev-helper.sh check:security
```

#### Code Generators

**Generate new route:**
```bash
./scripts/dev-helper.sh generate:route <route-name>
```
Creates a new API route file with CRUD endpoints.

**Generate new service:**
```bash
./scripts/dev-helper.sh generate:service <service-name>
```
Creates a new service file with basic CRUD methods.

**Generate new model:**
```bash
./scripts/dev-helper.sh generate:model <model-name>
```
Adds a new Prisma model to the schema.

## Code Generators

### Route Generator

Generates a new Express route file with standard CRUD operations:

```bash
./scripts/dev-helper.sh generate:route customers
```

This creates `backend/src/routes/customers.ts` with:
- GET `/api/customers` - Get all
- GET `/api/customers/:id` - Get by ID
- POST `/api/customers` - Create
- PUT `/api/customers/:id` - Update
- DELETE `/api/customers/:id` - Delete

**Note:** You'll need to register the route in `src/index.ts` manually.

### Service Generator

Generates a new service class with basic CRUD methods:

```bash
./scripts/dev-helper.sh generate:service Customer
```

This creates `backend/src/services/CustomerService.ts` with:
- `getAll()` - Get all records
- `getById(id)` - Get by ID
- `create(data)` - Create new record
- `update(id, data)` - Update record
- `delete(id)` - Delete record

### Model Generator

Adds a new Prisma model to the schema:

```bash
./scripts/dev-helper.sh generate:model Product
```

This adds a basic model to `backend/prisma/schema.prisma`. You'll need to:
1. Edit the model to add fields
2. Run `npx prisma migrate dev` to create the migration

## Migration Helper

The `migration-helper.sh` script assists with Prisma migrations.

### Usage

```bash
./scripts/migration-helper.sh <command> [options]
```

### Commands

**Create new migration:**
```bash
./scripts/migration-helper.sh create add_user_table
```
Creates a new migration file (without applying it).

**Apply migrations:**
```bash
./scripts/migration-helper.sh apply
```
Applies all pending migrations.

**Reset database:**
```bash
./scripts/migration-helper.sh reset
```
⚠️ **WARNING**: This will delete all data.

**Show migration status:**
```bash
./scripts/migration-helper.sh status
```

**Rollback last migration:**
```bash
./scripts/migration-helper.sh rollback
```
⚠️ **WARNING**: This is a destructive operation.

**Show schema diff:**
```bash
./scripts/migration-helper.sh diff
```

**Validate migrations:**
```bash
./scripts/migration-helper.sh validate
```

**Format Prisma schema:**
```bash
./scripts/migration-helper.sh format
```

## Seed Data Generator

The `generate-seed-data.ts` script generates realistic seed data for development and testing.

### Usage

```bash
cd backend
npx ts-node ../scripts/generate-seed-data.ts [options]
```

### Options

```bash
# Generate with custom counts
npx ts-node ../scripts/generate-seed-data.ts \
  --customers 20 \
  --jobs 50 \
  --quotes 30 \
  --invoices 25 \
  --employees 10 \
  --materials 50 \
  --suppliers 8
```

### Default Counts

- Customers: 10
- Jobs: 20
- Quotes: 15
- Invoices: 10
- Employees: 5
- Materials: 30
- Suppliers: 5

### Features

- **Realistic Data**: Uses Faker.js to generate realistic names, addresses, emails, etc.
- **Relationships**: Automatically links related data (jobs to customers, etc.)
- **Random Statuses**: Generates random statuses for jobs, quotes, invoices
- **Supplier Links**: Randomly links materials to suppliers

### Example Output

```
🌱 Generating seed data...
Options: {
  "customers": 10,
  "jobs": 20,
  "quotes": 15,
  ...
}

📦 Generating 5 suppliers...
✅ Created 5 suppliers

🔧 Generating 30 materials...
✅ Created 30 materials

👥 Generating 10 customers...
✅ Created 10 customers

...

✅ Seed data generation complete!

📊 Summary:
  • 5 suppliers
  • 30 materials
  • 10 customers
  • 5 employees
  • 20 jobs
  • 15 quotes
  • 10 invoices
```

## Best Practices

### Using Development Tools

1. **Always backup before reset:**
   ```bash
   ./scripts/database-backup.sh before-reset
   ./scripts/dev-helper.sh db:reset
   ```

2. **Run linters before committing:**
   ```bash
   ./scripts/dev-helper.sh lint
   ./scripts/dev-helper.sh format
   ```

3. **Validate migrations before applying:**
   ```bash
   ./scripts/migration-helper.sh validate
   ./scripts/migration-helper.sh apply
   ```

4. **Use seed data for testing:**
   ```bash
   ./scripts/dev-helper.sh db:reset
   npx ts-node scripts/generate-seed-data.ts --customers 50
   ```

### Code Generation Workflow

1. **Generate model:**
   ```bash
   ./scripts/dev-helper.sh generate:model Product
   ```

2. **Edit the model** in `prisma/schema.prisma`

3. **Create migration:**
   ```bash
   ./scripts/migration-helper.sh create add_product_table
   ```

4. **Generate service:**
   ```bash
   ./scripts/dev-helper.sh generate:service Product
   ```

5. **Generate route:**
   ```bash
   ./scripts/dev-helper.sh generate:route products
   ```

6. **Implement business logic** in the service

7. **Register route** in `src/index.ts`

8. **Test:**
   ```bash
   ./scripts/dev-helper.sh test
   ```

## Troubleshooting

### Scripts Not Executable

If you get "Permission denied" errors:

```bash
chmod +x scripts/*.sh
```

### TypeScript Scripts

For TypeScript scripts, use `ts-node`:

```bash
cd backend
npx ts-node ../scripts/generate-seed-data.ts
```

### Prisma Not Found

Make sure you're in the backend directory or have Prisma installed globally:

```bash
cd backend
npm install
```

## Additional Resources

- [Prisma Migrate Guide](https://www.prisma.io/docs/concepts/components/prisma-migrate)
- [Faker.js Documentation](https://github.com/Marak/faker.js)
- [Development Quick Reference](./DEVELOPER_QUICK_REFERENCE.md)

