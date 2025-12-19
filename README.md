# Service Department Management System

A comprehensive business management system for service departments, featuring a backend API, admin dashboard, and mobile app.

## 🚀 Quick Start

### Prerequisites

- Node.js 16+ and npm 8+
- PostgreSQL 14+
- Docker (optional, for containerized deployment)

### Installation

```bash
# Clone repository
git clone <repository-url>
cd service-departmen

# Backend setup
cd backend
npm install
cp .env.example .env
# Edit .env with your configuration
npx prisma migrate dev
npm run dev

# Admin App setup (in separate terminal)
cd admin-app
npm install
npm start

# Mobile App setup (in separate terminal)
cd mobile
npm install
npm start
```

See [Setup & Installation Guide](./docs/SETUP_INSTALLATION.md) for detailed instructions.

## 📁 Project Structure

```
service-departmen/
├── backend/          # Node.js/Express API
├── admin-app/        # Electron Admin Dashboard
├── mobile/           # React Native Mobile App
├── docs/             # Documentation
├── scripts/           # Utility scripts
└── docker-compose.yml # Docker configuration
```

## 🎯 Features

### Core Features
- ✅ Customer Management
- ✅ Job Management & Scheduling
- ✅ Quote & Invoice Generation
- ✅ Payment Tracking
- ✅ Material & Inventory Management
- ✅ Employee Management
- ✅ Time Card Tracking
- ✅ Compliance Tracking
- ✅ Receipt Management
- ✅ Reporting & Analytics

### Advanced Features
- ✅ AI-Powered Features (Job Interpretation, Image Analysis, Voice Transcription)
- ✅ Workflow Automation
- ✅ Multi-channel Notifications (Email, SMS, Push)
- ✅ Offline Mode (Mobile App)
- ✅ Data Synchronization
- ✅ Custom Report Builder
- ✅ Advanced Analytics

### Integrations
- ✅ QuickBooks
- ✅ Plaid (Banking)
- ✅ Google Calendar
- ✅ SendGrid (Email)
- ✅ Twilio (SMS)

## 📚 Documentation

Comprehensive documentation is available in the `docs/` directory:

- **[Setup & Installation](./docs/SETUP_INSTALLATION.md)** - Getting started guide
- **[API Documentation](./docs/API_DOCUMENTATION.md)** - Complete API reference
- **[Database Schema](./docs/DATABASE_SCHEMA.md)** - Database structure
- **[Deployment Guide](./docs/PRODUCTION_DEPLOYMENT.md)** - Production deployment
- **[Testing Guide](./docs/TESTING_GUIDE.md)** - Testing documentation
- **[Security Guide](./docs/SECURITY.md)** - Security best practices
- **[Configuration Guide](./docs/CONFIGURATION.md)** - Configuration options
- **[Developer Quick Reference](./docs/DEVELOPER_QUICK_REFERENCE.md)** - Quick reference guide
- **[Project Status](./docs/PROJECT_STATUS_SUMMARY.md)** - Current project status

## 🧪 Testing

### Backend Tests
```bash
cd backend
npm test
npm run test:coverage
```

**Coverage:** 100% services, 100% routes, 100% middleware, 78% overall

### Admin App Tests
```bash
cd admin-app
npm test
```

### Mobile App Tests
```bash
cd mobile
npm test
```

See [Testing Guide](./docs/TESTING_GUIDE.md) for more information.

## 🔒 Security

- ✅ Input validation on all endpoints
- ✅ SQL injection prevention
- ✅ XSS protection
- ✅ CSRF protection
- ✅ Rate limiting
- ✅ Encryption at rest
- ✅ Secure password reset
- ✅ Audit logging

See [Security Guide](./docs/SECURITY.md) for details.

## 🚢 Deployment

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
# Using Docker
docker-compose -f docker-compose.prod.yml up -d

# Or manual deployment
./deploy.sh
```

See [Production Deployment Guide](./docs/PRODUCTION_DEPLOYMENT.md) for detailed instructions.

## 📊 Project Status

**Overall Completion:** ~85%

- ✅ **Critical Items:** 95%+ (Production Ready)
- ✅ **High Priority:** 90%+ (Production Ready)
- ✅ **Medium Priority:** 100% (Complete)

See [Project Status Summary](./docs/PROJECT_STATUS_SUMMARY.md) for detailed breakdown.

## 🛠️ Development

### Code Style

- **Backend:** TypeScript with ESLint
- **Admin App:** JavaScript/React with ESLint
- **Mobile App:** TypeScript/React Native

### Git Workflow

- Feature branches: `feature/feature-name`
- Bug fixes: `fix/bug-description`
- Documentation: `docs/documentation-update`

See [Developer Quick Reference](./docs/DEVELOPER_QUICK_REFERENCE.md) for common tasks.

## 📝 License

MIT License - see [LICENSE](./LICENSE) file for details.

## 🤝 Contributing

See [Contributing Guidelines](./docs/CONTRIBUTING.md) for information on contributing to the project.

## 📞 Support

For issues, questions, or contributions:
- Check documentation in `docs/` directory
- Review existing code for patterns
- Check test files for examples

## 🎉 Acknowledgments

Built with:
- Node.js & Express
- React & React Native
- Electron
- PostgreSQL & Prisma
- OpenAI API
- And many other amazing open-source projects

---

**Status:** ✅ Production Ready - All critical infrastructure, security, and core features complete.
