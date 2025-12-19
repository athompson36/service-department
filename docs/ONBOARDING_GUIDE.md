# Onboarding Guide - Service Department Management System

Welcome to the Service Department Management System! This guide will help you get up to speed quickly.

## 🎯 What is This System?

A comprehensive business management system for service departments featuring:
- **Backend API** - Node.js/Express/TypeScript REST API
- **Admin Dashboard** - Electron-based desktop application
- **Mobile App** - React Native mobile application

## 📋 Prerequisites

Before you begin, ensure you have:

- **Node.js** 16+ (20+ recommended)
- **npm** 8+ or **yarn**
- **PostgreSQL** 14+ (or Docker)
- **Git**
- **Code Editor** (VS Code recommended)

Optional:
- **Docker** (for containerized development)
- **Postman** or **Insomnia** (for API testing)

## 🚀 Quick Start (5 Minutes)

### 1. Clone and Setup

```bash
# Clone repository
git clone <repository-url>
cd service-departmen

# Backend setup
cd backend
npm install
cp .env.example .env
# Edit .env with your database URL
npx prisma migrate dev
npm run dev
# Backend should now be running on http://localhost:4000
```

### 2. Verify Installation

```bash
# Test backend health
curl http://localhost:4000/health

# Should return: {"status":"ok","message":"..."}
```

### 3. Explore the API

Visit: `http://localhost:4000/api-docs` for Swagger documentation

## 📚 Learning Path

### Day 1: Understanding the System

1. **Read the Overview**
   - [README.md](../README.md) - Project overview
   - [Project Status Summary](./PROJECT_STATUS_SUMMARY.md) - Current state

2. **Understand the Architecture**
   - [Architecture Documentation](./DEVELOPER_GUIDE.md#architecture)
   - [Database Schema](./DATABASE_SCHEMA.md)

3. **Explore the Codebase**
   - Backend structure (`backend/src/`)
   - Admin App structure (`admin-app/src/`)
   - Mobile App structure (`mobile/src/`)

### Day 2: Development Setup

1. **Complete Local Setup**
   - [Setup & Installation Guide](./SETUP_INSTALLATION.md)
   - Set up all three applications
   - Configure environment variables

2. **Run Tests**
   ```bash
   # Backend
   cd backend && npm test
   
   # Admin App
   cd admin-app && npm test
   
   # Mobile App
   cd mobile && npm test
   ```

3. **Explore Documentation**
   - [Developer Quick Reference](./DEVELOPER_QUICK_REFERENCE.md)
   - [API Documentation](./API_DOCUMENTATION.md)

### Day 3: Making Your First Contribution

1. **Pick a Small Task**
   - Fix a bug
   - Add a test
   - Improve documentation
   - Add a small feature

2. **Follow Development Workflow**
   - Create feature branch
   - Make changes
   - Write tests
   - Create pull request

3. **Review Code Patterns**
   - Look at existing code
   - Follow established patterns
   - Ask questions if unsure

## 🏗️ System Architecture

### Backend (Node.js/Express/TypeScript)

```
backend/
├── src/
│   ├── routes/        # API endpoints
│   ├── services/      # Business logic
│   ├── middleware/    # Express middleware
│   ├── utils/         # Utility functions
│   └── lib/           # Library setup (Prisma, etc.)
├── prisma/
│   └── schema.prisma  # Database schema
└── __tests__/         # Test files
```

**Key Technologies:**
- Express.js - Web framework
- Prisma - ORM
- TypeScript - Type safety
- Jest - Testing

### Admin App (Electron/React)

```
admin-app/
├── src/
│   ├── pages/         # Main pages
│   ├── components/    # Reusable components
│   ├── services/      # API services
│   └── utils/         # Utilities
├── src/main.js        # Electron main process
└── src/preload.js     # IPC bridge
```

**Key Technologies:**
- Electron - Desktop framework
- React - UI library
- React Router - Navigation

### Mobile App (React Native/Expo)

```
mobile/
├── src/
│   ├── screens/       # App screens
│   ├── components/    # Reusable components
│   ├── services/      # API services
│   ├── hooks/         # Custom hooks
│   └── utils/         # Utilities
└── App.tsx            # Root component
```

**Key Technologies:**
- React Native - Mobile framework
- Expo - Development platform
- React Navigation - Navigation
- TypeScript - Type safety

## 🔑 Key Concepts

### 1. API-First Architecture

All applications communicate via the REST API:
- Admin App → Backend API
- Mobile App → Backend API
- No direct database access from clients

### 2. Authentication

- **API Keys** - Primary authentication method
- Stored securely (hashed)
- Rotatable and revocable

### 3. Error Handling

- Standardized error responses
- Error classes (NotFoundError, ValidationError, etc.)
- Comprehensive error logging

### 4. Testing Strategy

- **Unit Tests** - Services, utilities, middleware
- **Integration Tests** - API routes
- **Component Tests** - React components
- **E2E Tests** - Critical workflows (documentation ready)

### 5. Data Flow

```
User Action → UI Component → Service → API → Backend Service → Database
                                                      ↓
                                              Response → Service → UI
```

## 🛠️ Common Development Tasks

### Adding a New Feature

1. **Plan the Feature**
   - Database changes (if needed)
   - API endpoints
   - UI components
   - Tests

2. **Implement Backend**
   - Update Prisma schema
   - Create migration
   - Add service methods
   - Create API routes
   - Write tests

3. **Implement Frontend**
   - Create components
   - Add API service methods
   - Integrate into UI
   - Write tests

4. **Test Everything**
   - Run all tests
   - Manual testing
   - Integration testing

5. **Document**
   - Update API docs
   - Update user guides
   - Add code comments

### Debugging

**Backend:**
```bash
# View logs
tail -f backend/logs/*.log

# Debug mode
NODE_ENV=development LOG_LEVEL=DEBUG npm run dev
```

**Admin App:**
- Use Electron DevTools (View → Toggle Developer Tools)
- Check console for errors
- Review IPC communication

**Mobile App:**
```bash
# View logs
npx react-native log-ios
npx react-native log-android

# Debug mode
npm start -- --dev
```

## 📖 Essential Documentation

### Must Read

1. **[Developer Quick Reference](./DEVELOPER_QUICK_REFERENCE.md)** - Common tasks
2. **[API Documentation](./API_DOCUMENTATION.md)** - API reference
3. **[Database Schema](./DATABASE_SCHEMA.md)** - Data model
4. **[Testing Guide](./TESTING_GUIDE.md)** - Testing practices

### Reference

- [Configuration Guide](./CONFIGURATION.md) - Environment variables
- [Security Guide](./SECURITY.md) - Security practices
- [Deployment Guide](./PRODUCTION_DEPLOYMENT.md) - Production setup
- [Troubleshooting Guide](./TROUBLESHOOTING.md) - Common issues

## 🎓 Learning Resources

### Understanding the Codebase

1. **Start with Tests**
   - Tests show how code should work
   - Good examples of usage
   - Clear expectations

2. **Follow Data Flow**
   - Pick a feature (e.g., "Create Customer")
   - Trace from UI → API → Database
   - Understand each layer

3. **Read Existing Code**
   - Similar features as reference
   - Established patterns
   - Code style examples

### Best Practices

1. **Write Tests First** (TDD)
   - Define behavior with tests
   - Implement to pass tests
   - Refactor as needed

2. **Follow Patterns**
   - Use existing patterns
   - Consistency is key
   - Ask if unsure

3. **Document Changes**
   - Update relevant docs
   - Add code comments
   - Update changelog

## 🐛 Common Issues & Solutions

### Database Connection Fails

```bash
# Check PostgreSQL is running
docker-compose ps postgres

# Test connection
npx prisma db pull
```

### Port Already in Use

```bash
# Find process
lsof -i :4000

# Kill process
kill -9 <PID>
```

### Tests Fail

```bash
# Clear test database
npx prisma migrate reset

# Run tests with verbose output
npm test -- --verbose
```

### Module Not Found

```bash
# Reinstall dependencies
rm -rf node_modules package-lock.json
npm install
```

## 🤝 Getting Help

### Resources

1. **Documentation** - Check `docs/` directory first
2. **Code Examples** - Look at existing implementations
3. **Test Files** - See how things are tested
4. **Git History** - Understand how features evolved

### Asking Questions

When asking for help, include:
- What you're trying to do
- What you've tried
- Error messages (if any)
- Relevant code snippets

## ✅ Onboarding Checklist

### Week 1

- [ ] Clone repository and set up local environment
- [ ] Run all three applications successfully
- [ ] Read README and project overview
- [ ] Understand system architecture
- [ ] Run test suite and verify all pass
- [ ] Explore API documentation
- [ ] Make a small code change and test it

### Week 2

- [ ] Read key documentation files
- [ ] Understand database schema
- [ ] Review authentication flow
- [ ] Understand error handling
- [ ] Review testing practices
- [ ] Make first contribution (bug fix or small feature)

### Week 3

- [ ] Understand workflow automation
- [ ] Review AI features integration
- [ ] Understand external integrations
- [ ] Review security practices
- [ ] Understand deployment process
- [ ] Contribute a feature

## 🎯 Next Steps

1. **Complete Setup** - Get all applications running
2. **Explore** - Browse the codebase
3. **Read Docs** - Understand the system
4. **Make Changes** - Start contributing
5. **Ask Questions** - Don't hesitate to ask

## 📞 Support

- Check documentation in `docs/` directory
- Review existing code for patterns
- Check test files for examples
- Review git history for context

---

**Welcome to the team! 🎉**

We're excited to have you contributing to the Service Department Management System. Take your time to understand the system, and don't hesitate to ask questions.

