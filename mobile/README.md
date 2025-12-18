# The Service Department Mobile App

React Native/Expo mobile app for The Service Department field operations system.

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

## Project Structure

```
mobile/
├── src/
│   ├── config/          # API configuration
│   ├── context/         # React contexts (Auth, etc.)
│   ├── screens/         # Screen components
│   ├── components/      # Reusable components
│   ├── services/        # API service functions
│   └── types/           # TypeScript types
├── App.tsx              # Main app component
└── package.json
```

## Features

- ✅ Authentication with API keys
- ✅ Role-based access (Admin vs Staff)
- ✅ Home dashboard
- 🚧 Job management
- 🚧 Customer intake
- 🚧 Quote generation
- 🚧 Invoice management
- 🚧 Approval workflows (admin-only)

## API Configuration

Update `src/config/api.ts` to point to your backend:

```typescript
const API_BASE_URL = __DEV__ 
  ? 'http://192.168.4.100:4000' // Your dev server
  : 'https://api.servicedepartment.com'; // Production
```

## Authentication

Users authenticate using API keys. The app stores the API key securely and includes it in all API requests.

To get an API key:
1. Admin creates a user account via `/api/users` endpoint
2. User receives API key (shown only once)
3. User enters API key in the mobile app

## Development

### Adding New Screens

1. Create screen component in `src/screens/`
2. Add route in `App.tsx` navigation
3. Add navigation from existing screens

### API Integration

Use the `apiClient` from `src/config/api.ts`:

```typescript
import apiClient from '../config/api';

const response = await apiClient.get('/customers');
const customers = response.data.data;
```

## Next Steps

- [ ] Implement job list and detail screens
- [ ] Build customer intake form
- [ ] Create quote generation workflow
- [ ] Add invoice management
- [ ] Build approval screens (admin-only)
- [ ] Add camera integration for job photos
- [ ] Implement voice note recording
- [ ] Add offline support










