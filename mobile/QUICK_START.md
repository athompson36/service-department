# Mobile App Quick Start

## Prerequisites

- Node.js 18+ installed
- Backend server running (see main README)
- Expo CLI: `npm install -g expo-cli` (optional, can use npx)

## Setup

1. **Install dependencies**
   ```bash
   cd mobile
   npm install
   ```

2. **Configure API URL**
   
   Edit `src/config/api.ts` and update the API_BASE_URL:
   ```typescript
   const API_BASE_URL = 'http://192.168.4.100:4000'; // Your backend URL
   ```

3. **Start the app**
   ```bash
   npm start
   ```

4. **Run on device/simulator**
   - Press `i` for iOS simulator (requires Mac)
   - Press `a` for Android emulator
   - Scan QR code with Expo Go app on your phone

## First Time Setup

1. **Create API Key**
   
   You need an API key to login. Create one via the backend API:
   
   ```bash
   # Create admin user
   curl -X POST http://192.168.4.100:4000/api/v1/users \
     -H "Content-Type: application/json" \
     -d '{
       "email": "rod@example.com",
       "name": "Rod",
       "role": "admin"
     }'
   
   # Response will include an API key - save this!
   ```

2. **Login to App**
   - Open the app
   - Enter your API key
   - Tap "Login"

## Testing Checklist

### Basic Navigation
- [ ] Login screen appears
- [ ] Can login with API key
- [ ] Home screen shows after login
- [ ] Can navigate to Jobs tab
- [ ] Can navigate to Customers tab
- [ ] Can navigate back to Home

### Jobs
- [ ] Jobs list loads
- [ ] Can view job details
- [ ] Can create new job
- [ ] Can update job status

### Customers
- [ ] Customers list loads
- [ ] Can view customer details
- [ ] Can create new customer
- [ ] Can search customers

### API Connection
- [ ] Backend is accessible
- [ ] API calls succeed
- [ ] Error messages display properly
- [ ] Loading states show

## Troubleshooting

### "Network Error" or "Connection Refused"
- Verify backend is running: `curl http://192.168.4.100:4000/`
- Check API URL in `src/config/api.ts`
- Ensure device/simulator can reach the backend IP

### "Unauthorized" Errors
- Verify API key is correct
- Check API key is stored: Check AsyncStorage
- Try logging out and back in

### TypeScript Errors
- Most navigation type errors are warnings and won't break the app
- Run `npx tsc --noEmit` to check for real errors
- Install missing dependencies if needed

### Expo Issues
- Clear cache: `npx expo start -c`
- Reinstall dependencies: `rm -rf node_modules && npm install`
- Check Expo CLI version: `npx expo --version`

## Optional Dependencies

For enhanced functionality, install:

```bash
# Date/time pickers
npm install @react-native-community/datetimepicker

# Clipboard support
npm install @react-native-clipboard/clipboard
```

## Next Steps

1. Test all screens
2. Create test data
3. Test workflows end-to-end
4. Fix any bugs found
5. Prepare for deployment










