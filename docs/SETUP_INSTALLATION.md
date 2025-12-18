# Setup and Installation Guide

## Overview

This guide will help you set up The Service Department system for development or production use.

## Prerequisites

### Required Software

- **Node.js** - Version 20.19+, 22.12+, or 24.0+ ([Download](https://nodejs.org/))
- **PostgreSQL** - Version 14+ ([Download](https://www.postgresql.org/download/))
- **Git** - For version control ([Download](https://git-scm.com/downloads))

### Optional Software

- **Docker** - For containerized deployment ([Download](https://www.docker.com/get-started))
- **Docker Compose** - Usually included with Docker Desktop

## Installation Methods

### Method 1: Local Development Setup

#### Step 1: Clone Repository

```bash
git clone https://github.com/athompson36/service-department.git
cd service-department
```

#### Step 2: Set Up Backend

```bash
cd backend

# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Edit .env with your configuration
# Required variables:
# - DATABASE_URL
# - OPENAI_API_KEY (optional, for AI features)
# - SENTRY_DSN (optional, for error tracking)
```

#### Step 3: Set Up Database

```bash
# Create PostgreSQL database
createdb service_department

# Run migrations
npx prisma migrate dev

# Generate Prisma client
npx prisma generate

# (Optional) Seed database
npx prisma db seed
```

#### Step 4: Start Backend Server

```bash
# Development mode
npm run dev

# Production mode
npm run build
npm start
```

#### Step 5: Set Up Admin Dashboard

```bash
cd ../admin-app

# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Edit .env with backend API URL
# REACT_APP_API_URL=http://localhost:4000

# Start development server
npm start
```

#### Step 6: Set Up Mobile App (Optional)

```bash
cd ../mobile-app

# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Edit .env with backend API URL

# Start development server
npm start
```

### Method 2: Docker Setup

#### Step 1: Clone Repository

```bash
git clone https://github.com/athompson36/service-department.git
cd service-department
```

#### Step 2: Configure Environment

```bash
# Copy example environment file
cp .env.example .env

# Edit .env with your configuration
nano .env
```

#### Step 3: Start Services

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

#### Step 4: Run Database Migrations

```bash
# Run migrations
docker-compose exec backend npx prisma migrate deploy

# Generate Prisma client
docker-compose exec backend npx prisma generate
```

## Environment Configuration

### Backend Environment Variables

Create `backend/.env` with the following:

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/service_department"

# Server
PORT=4000
NODE_ENV=development

# OpenAI (for AI features)
OPENAI_API_KEY=your_openai_api_key_here

# Sentry (for error tracking)
SENTRY_DSN=your_sentry_dsn_here

# Logging
LOG_LEVEL=debug
ENABLE_FILE_LOGGING=true
LOG_DIR=./logs

# API Security
API_KEY_SECRET=your_secret_key_here

# Google Integration (optional)
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_REDIRECT_URI=http://localhost:4000/api/v1/google/callback

# Plaid Integration (optional)
PLAID_CLIENT_ID=your_plaid_client_id
PLAID_SECRET=your_plaid_secret
PLAID_ENV=sandbox
```

### Admin App Environment Variables

Create `admin-app/.env` with:

```env
REACT_APP_API_URL=http://localhost:4000
REACT_APP_ENV=development
```

### Mobile App Environment Variables

Create `mobile-app/.env` with:

```env
EXPO_PUBLIC_API_URL=http://localhost:4000
EXPO_PUBLIC_ENV=development
```

## Verification

### Test Backend

1. Start the backend server
2. Visit `http://localhost:4000/api/v1/health`
3. You should see a health check response

### Test API Documentation

1. Visit `http://localhost:4000/api-docs`
2. You should see the Swagger UI

### Test Admin Dashboard

1. Start the admin app
2. Visit `http://localhost:3000`
3. You should see the login page

## Common Setup Issues

### Node.js Version

**Issue:** Prisma requires Node.js 20.19+, 22.12+, or 24.0+

**Solution:**
```bash
# Check Node.js version
node --version

# Use nvm to install correct version
nvm install 22
nvm use 22
```

### Database Connection

**Issue:** Cannot connect to PostgreSQL

**Solution:**
1. Ensure PostgreSQL is running:
   ```bash
   # macOS
   brew services start postgresql
   
   # Linux
   sudo systemctl start postgresql
   ```

2. Verify DATABASE_URL in .env
3. Test connection:
   ```bash
   psql $DATABASE_URL
   ```

### Port Already in Use

**Issue:** Port 4000 (or other) already in use

**Solution:**
1. Change PORT in .env
2. Or kill the process using the port:
   ```bash
   # Find process
   lsof -i :4000
   
   # Kill process
   kill -9 <PID>
   ```

### Prisma Client Errors

**Issue:** Cannot find Prisma client

**Solution:**
```bash
cd backend
npx prisma generate
```

### Missing Dependencies

**Issue:** Module not found errors

**Solution:**
```bash
# Backend
cd backend
rm -rf node_modules package-lock.json
npm install

# Admin app
cd admin-app
rm -rf node_modules package-lock.json
npm install
```

## Production Setup

### Backend Production Setup

1. Set `NODE_ENV=production` in .env
2. Build the application:
   ```bash
   npm run build
   ```
3. Use a process manager (PM2, systemd, etc.)
4. Set up reverse proxy (nginx, etc.)
5. Configure SSL/TLS
6. Set up monitoring and logging

### Database Production Setup

1. Use managed PostgreSQL service (AWS RDS, etc.)
2. Enable backups
3. Configure connection pooling
4. Set up read replicas if needed
5. Monitor performance

### Security Checklist

- [ ] Change all default passwords
- [ ] Use strong API keys
- [ ] Enable HTTPS/TLS
- [ ] Configure CORS properly
- [ ] Set up firewall rules
- [ ] Enable rate limiting
- [ ] Set up error tracking (Sentry)
- [ ] Configure log rotation
- [ ] Set up backups
- [ ] Review environment variables

## Next Steps

After setup:

1. Review [API Documentation](./API_DOCUMENTATION.md)
2. Read [Developer Guide](./DEVELOPER_GUIDE.md)
3. Check [Troubleshooting Guide](./TROUBLESHOOTING.md)
4. Set up your first API key
5. Create test data

## Support

For additional help:
- Check [Troubleshooting Guide](./TROUBLESHOOTING.md)
- Review [FAQ](./FAQ.md)
- Contact your system administrator

