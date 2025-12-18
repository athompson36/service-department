# Service Department Admin Dashboard

Native macOS admin dashboard for The Service Department application. This Electron-based application provides comprehensive system administration, health monitoring, and management tools.

## Features

- **Comprehensive Health Monitoring**: Real-time monitoring of all API endpoints and database health
- **Beautiful Dashboard**: Interactive widgets and charts showing system metrics
- **Full Mobile Functionality**: All features from the mobile app, plus advanced admin tools
- **Advanced Admin Tools**: System configuration, endpoint monitoring, and detailed analytics
- **Expandable Views**: Deep-dive into any metric or endpoint for detailed analysis

## Installation

1. Install dependencies:
```bash
npm install
```

2. Start in development mode:
```bash
npm run dev
```

3. Build for production:
```bash
npm run build:mac
```

## Usage

1. Launch the application
2. Enter your admin API key and API base URL
3. Navigate through the dashboard to monitor system health and manage resources

## Pages

- **Dashboard**: Overview with widgets and charts
- **Health Monitor**: Detailed endpoint and database health metrics
- **Jobs**: View and manage all jobs
- **Customers**: View and manage all customers
- **Employees**: View and manage all employees
- **Settings**: Configuration and preferences

## Development

The app uses:
- Electron for native macOS support
- React for UI
- Recharts for data visualization
- Axios for API communication

## Building

To build a distributable macOS app:

```bash
npm run build:mac
```

This will create a DMG and ZIP file in the `dist` directory.









