# How to Login to the Mobile App

## Step 1: Start the App

### Option A: If Expo is Already Running
Look at the terminal where you ran `npm start`. You should see:
- A QR code
- Text saying "Metro waiting on..."
- Options to press `i` or `a`

### Option B: If Expo is Not Running
Open a terminal and run:
```bash
cd mobile
npm start
```

Wait for Expo to start, then you'll see a QR code.

## Step 2: Open the App

### On Your Phone (Recommended):
1. Install **Expo Go** app from App Store (iOS) or Play Store (Android)
2. Open Expo Go app
3. Scan the QR code from the terminal
4. App will load on your phone

### On iOS Simulator (Mac only):
1. In the terminal where Expo is running, press `i`
2. iOS Simulator will open automatically
3. App will load in the simulator

### On Android Emulator:
1. In the terminal where Expo is running, press `a`
2. Android Emulator will open (if installed)
3. App will load in the emulator

## Step 3: Login Screen

Once the app loads, you'll see the **Login Screen** with:
- A text input field for "API Key"
- A "Login" button

## Step 4: Enter Your API Key

**Your API Key:**
```
19efe84895c5e79f9d052d29923843f248ac6ead852279eb4a3169ba74c49956
```

1. Tap the "API Key" input field
2. Paste or type the API key above
3. Tap the "Login" button

## Step 5: Success!

After logging in, you should see:
- **Home Screen** with "Welcome back, Rod!"
- Your role showing "Administrator"
- Menu items for Jobs, Customers, Quotes, etc.

## Troubleshooting

### "Network Error"
- Make sure backend is running: `curl http://192.168.4.100:4000/`
- Check your phone/simulator can reach the backend IP
- Verify API URL in `src/config/api.ts`

### "Unauthorized" Error
- Double-check the API key is correct
- Make sure you copied the entire key (it's long!)
- Try logging out and back in

### Can't See QR Code
- Check the terminal where `npm start` ran
- If not running, start it: `cd mobile && npm start`
- Make sure terminal window is large enough to show QR code

### App Won't Load
- Check Expo logs in terminal for errors
- Try clearing cache: `npx expo start -c`
- Restart Expo server

## Quick Reference

**API Key Location:** `mobile/API_KEY.txt`

**Backend URL:** http://192.168.4.100:4000

**User:** Rod (admin)

**Email:** rod@servicedepartment.com

## Need Help?

- Check `QUICK_START.md` for setup
- Check `TESTING_GUIDE.md` for testing instructions
- Check backend logs if API calls fail










