# Quick API Key Setup

## If You Already Have an API Key

The API key from `HOW_TO_LOGIN.md` is:
```
19efe84895c5e79f9d052d29923843f248ac6ead852279eb4a3169ba74c49956
```

**Enter this in the iOS app login screen.**

## If You Need a New API Key

Run this command to create a new admin user and get an API key:

```bash
ssh andrew@192.168.4.100 "docker exec service-department-backend npx ts-node /app/scripts/create-first-user.ts"
```

This will:
1. Check if users exist
2. If not, create Rod as the first admin
3. Generate and display an API key
4. **SAVE THE API KEY** - it won't be shown again!

## Entering the API Key in the App

1. Open the iOS app (should show login screen)
2. Tap the "API Key" input field
3. Paste or type your API key
4. Tap "Sign In"

The API key should start with `tsd_` or be a long hex string.

## Troubleshooting

### "Invalid API key" Error
- Make sure you copied the entire key (it's long!)
- Check for extra spaces before/after
- Verify the backend is running: `curl http://192.168.4.100:4000/`

### "Network Error"
- Check backend is accessible
- Verify API URL in `src/config/api.ts` is `http://192.168.4.100:4000`
- Make sure your Mac/simulator can reach the backend IP









