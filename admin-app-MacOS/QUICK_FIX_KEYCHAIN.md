# Quick Fix: Stop Keychain Password Prompts

## Solution 1: Fix Keychain Access Control (Recommended)

This is the proper fix - allow Xcode to access your certificates without prompting:

1. **Open Keychain Access** (Applications → Utilities → Keychain Access)

2. **Find your certificates:**
   - Look for "Apple Development" or "Developer ID" certificates
   - Or search for "iPhone Developer" / "Mac Developer"

3. **For each certificate:**
   - Double-click the certificate
   - Go to "Access Control" tab
   - Select "Allow all applications to access this item"
   - **OR** click "+" and add:
     - `/Applications/Xcode.app`
     - `/usr/bin/codesign`
     - `/usr/bin/security`
   - **Uncheck** "Ask for Keychain password"
   - Click "Save Changes"

4. **Also check the private key:**
   - Find the private key associated with the certificate
   - Repeat the same steps above

## Solution 2: Disable Code Signing for Debug (Easiest)

I've already updated the project to disable code signing for Debug builds. This means:
- ✅ No keychain prompts during development
- ✅ Faster builds
- ⚠️ App won't be signed (fine for local development)

The project is already configured with:
- `CODE_SIGN_STYLE = Manual`
- `CODE_SIGN_IDENTITY = "-"` (Don't code sign)
- `CODE_SIGNING_REQUIRED = NO`

**To verify in Xcode:**
1. Open the project
2. Select target → Signing & Capabilities
3. For Debug configuration, you should see "Don't Code Sign"

## Solution 3: Unlock Keychain Before Building

Add this to your shell profile (`~/.zshrc` or `~/.bash_profile`):

```bash
# Auto-unlock keychain for Xcode builds
if [ -f ~/Library/Keychains/login.keychain-db ]; then
    security unlock-keychain -p "$(security find-generic-password -w -s 'login.keychain' 2>/dev/null)" ~/Library/Keychains/login.keychain-db 2>/dev/null || true
fi
```

Or run before building:
```bash
security unlock-keychain ~/Library/Keychains/login.keychain-db
```

## Solution 4: Increase Keychain Timeout

Set keychain to stay unlocked longer:

```bash
security set-keychain-settings -t 3600 ~/Library/Keychains/login.keychain-db
```

This keeps it unlocked for 1 hour (3600 seconds).

## Verify the Fix

After applying Solution 1 or 2, try building:
```bash
cd admin-app-ios
xcodebuild -project ServiceDepartmentAdmin.xcodeproj -scheme ServiceDepartmentAdmin -configuration Debug build
```

You should **not** see any keychain password prompts.

## If You Still Get Prompts

1. **Check Xcode Preferences:**
   - Xcode → Settings → Accounts
   - Make sure your Apple ID is signed in
   - Download certificates if needed

2. **Clean build folder:**
   ```bash
   xcodebuild clean -project ServiceDepartmentAdmin.xcodeproj -scheme ServiceDepartmentAdmin
   ```

3. **Check for multiple certificates:**
   - You might have duplicate or expired certificates
   - Remove old ones from Keychain Access

4. **Restart Xcode** after making keychain changes

