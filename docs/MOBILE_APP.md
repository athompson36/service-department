# Mobile App Documentation

## Overview

The Service Department mobile app is built with React Native and Expo, providing a mobile-first experience for field operations.

## Features Implemented

### ✅ Authentication
- API key-based login
- Secure token storage
- Auto-login on app launch
- User context with role information

### ✅ Job Management
- **Jobs List Screen**
  - View all jobs with status badges
  - Filter by status (All, Leads, Working, Complete)
  - Pull-to-refresh
  - Quick navigation to job details
  - Create new job button (FAB)

- **Job Detail Screen**
  - Full job information display
  - Job site address
  - Contact information
  - Notes and metadata
  - Status change modal
  - Edit and delete actions

- **Create Job Screen**
  - Customer selection
  - Job site address form
  - Contact information
  - Notes field
  - Form validation

### ✅ Navigation
- Bottom tab navigation (Home, Jobs, Customers)
- Stack navigation for detail screens
- Proper back navigation

## Project Structure

```
mobile/
├── src/
│   ├── config/
│   │   └── api.ts              # API client configuration
│   ├── context/
│   │   └── AuthContext.tsx    # Authentication state
│   ├── screens/
│   │   ├── LoginScreen.tsx
│   │   ├── HomeScreen.tsx
│   │   ├── JobsScreen.tsx
│   │   ├── JobDetailScreen.tsx
│   │   └── CreateJobScreen.tsx
│   ├── services/
│   │   ├── jobService.ts       # Job API functions
│   │   └── customerService.ts  # Customer API functions
│   ├── types/
│   │   └── index.ts            # TypeScript types
│   └── components/
│       └── LoadingSpinner.tsx
├── App.tsx                      # Main app component
└── package.json
```

## Getting Started

### Prerequisites
- Node.js 18+
- Expo CLI (`npm install -g expo-cli`)
- iOS Simulator (Mac) or Android Emulator

### Installation

```bash
cd mobile
npm install
```

### Running the App

```bash
# Start Expo development server
npm start

# Run on iOS
npm run ios

# Run on Android
npm run android

# Run on web (for testing)
npm run web
```

### Configuration

Update `src/config/api.ts` to point to your backend:

```typescript
const API_BASE_URL = __DEV__ 
  ? 'http://192.168.4.100:4000' // Your dev server
  : 'https://api.servicedepartment.com'; // Production
```

**Note**: For iOS Simulator, use `localhost` or your Mac's IP. For physical devices, use your computer's local network IP (e.g., `192.168.4.100`).

## Authentication Flow

1. User opens app
2. App checks for stored API key
3. If found, validates with `/api/users/me` endpoint
4. If valid, shows main app
5. If invalid/missing, shows login screen
6. User enters API key
7. Key is stored securely and user is authenticated

## API Integration

All API calls use the `apiClient` from `src/config/api.ts`, which:
- Automatically includes API key in Authorization header
- Handles errors (401 = logout)
- Provides TypeScript types

Example:
```typescript
import apiClient from '../config/api';
const jobs = await jobService.getJobs();
```

## Job Management Workflow

1. **View Jobs**: Tap "Jobs" tab → See all jobs with status badges
2. **Filter**: Tap filter buttons to show specific statuses
3. **View Details**: Tap any job card → See full job information
4. **Change Status**: Tap "Change Status" → Select new status from modal
5. **Create Job**: Tap "+" FAB → Fill form → Submit
6. **Edit Job**: From detail screen → Tap "Edit Job"

## Status Colors

- **Lead**: Orange (#FF9500)
- **Estimating**: Blue (#007AFF)
- **Scheduled**: Green (#34C759)
- **Working**: Purple (#5856D6)
- **Complete**: Purple (#AF52DE)
- **Invoiced**: Red (#FF2D55)
- **Paid**: Green (#34C759)
- **Cancelled**: Gray (#8E8E93)

## Next Steps

### Immediate
- [ ] Customer list and detail screens
- [ ] Customer creation/editing
- [ ] Quote generation workflow
- [ ] Invoice management
- [ ] Approval screens (admin-only)

### Short Term
- [ ] Camera integration for job photos
- [ ] Voice note recording
- [ ] Material selection UI
- [ ] Push notifications for approvals
- [ ] Offline support

### Future
- [ ] Apple Watch app
- [ ] Advanced reporting
- [ ] Time tracking
- [ ] GPS location tracking

## Testing

### Test on Physical Device

1. Ensure phone and computer are on same network
2. Update API URL in `src/config/api.ts` to your computer's IP
3. Start Expo: `npm start`
4. Scan QR code with Expo Go app (iOS) or Camera app (Android)

### Test on Simulator

1. Start Expo: `npm start`
2. Press `i` for iOS Simulator or `a` for Android Emulator

## Troubleshooting

### API Connection Issues
- Check that backend is running
- Verify API URL in `src/config/api.ts`
- Check network connectivity
- For iOS Simulator, try `localhost` instead of IP

### Navigation Issues
- Ensure all screens are registered in `App.tsx`
- Check navigation prop types

### Build Errors
- Clear cache: `expo start -c`
- Reinstall dependencies: `rm -rf node_modules && npm install`

## Development Tips

1. **Hot Reload**: Changes auto-reload in Expo
2. **Debugging**: Use `console.log` or React Native Debugger
3. **TypeScript**: All types are in `src/types/index.ts`
4. **API Errors**: Check network tab in React Native Debugger










