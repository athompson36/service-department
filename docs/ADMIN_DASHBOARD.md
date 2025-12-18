# Admin Dashboard

Native macOS admin dashboard for comprehensive system administration.

## Overview

The Admin Dashboard is an Electron-based native macOS application that provides:
- 100% mobile app functionality
- Advanced admin configuration and settings
- Comprehensive health monitoring
- Beautiful widgets and charts
- Expandable deep-dive views

## Features

### Dashboard
- System status widgets
- Real-time metrics
- Interactive charts
- Top endpoints table
- Memory and CPU monitoring

### Health Monitor
- Real-time endpoint health
- Database connection monitoring
- System resource tracking
- Detailed endpoint analysis
- Expandable endpoint details

### Jobs Management
- View all jobs
- Search and filter
- Status tracking
- Customer information

### Customers Management
- View all customers
- Search functionality
- Contact information
- Address details

### Employees Management
- View all employees
- Role management
- Payroll information
- Search functionality

### Settings
- API configuration
- Connection settings
- Application preferences

## Installation

1. Navigate to `admin-app` directory
2. Install dependencies: `npm install`
3. Start development: `npm run dev`
4. Build for production: `npm run build:mac`

## Authentication

The dashboard requires an admin API key. Enter your API key and API base URL on the login screen.

## Architecture

- **Electron**: Native macOS application framework
- **React**: UI framework
- **Recharts**: Data visualization
- **Axios**: API communication
- **React Router**: Navigation

## Development

The app structure:
```
admin-app/
├── src/
│   ├── main.js          # Electron main process
│   ├── preload.js       # Secure IPC bridge
│   ├── App.jsx          # Main React component
│   ├── components/      # Reusable components
│   ├── pages/           # Page components
│   └── services/        # API services
├── public/              # Static assets
└── package.json         # Dependencies
```

## Building

To create a distributable macOS application:

```bash
npm run build:mac
```

This creates a DMG and ZIP file in the `dist` directory.









