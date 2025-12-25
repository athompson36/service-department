# Fix Keychain Password Prompts During Build

If you're being asked for your keychain password multiple times (5 times) during builds, this is because Xcode needs to access code signing certificates from your keychain multiple times during the build process.

## Why This Happens

Xcode accesses the keychain multiple times during build:
1. During code signing phase
2. During entitlements processing  
3. During provisioning profile validation
4. During app bundle creation
5. During Swift preview compilation (if enabled)

Each access can trigger a password prompt if the keychain access control is restrictive.

## Quick Fix: Disable Code Signing for Debug Builds

Since this is a development app, you can disable code signing for debug builds:

1. **Open Xcode**
2. **Select the project** in the navigator
3. **Select the target** "ServiceDepartmentAdmin"
4. **Go to "Signing & Capabilities" tab**
5. **Uncheck "Automatically manage signing"** for Debug configuration
6. **Set "Code Signing Identity"** to "Don't Code Sign" for Debug

Or manually edit the project file:

## Option 1: Disable Code Signing for Debug (Recommended for Development)

Edit `ServiceDepartmentAdmin.xcodeproj/project.pbxproj` and change the Debug configuration:

```pbxproj
CODE_SIGN_STYLE = Manual;
CODE_SIGN_IDENTITY = "-";  // Don't code sign
```

## Option 2: Fix Keychain Access Control

The keychain might be set to ask for password every time. Fix it:

1. **Open Keychain Access** app (Applications → Utilities)
2. **Find your Developer ID certificate** or **Apple Development certificate**
3. **Double-click** on it
4. **Go to "Access Control" tab**
5. **Select "Allow all applications to access this item"** (or add Xcode specifically)
6. **Uncheck "Ask for Keychain password"**
7. **Save changes**

## Option 3: Unlock Keychain Before Building

Add this to your build script or run before building:

```bash
security unlock-keychain ~/Library/Keychains/login.keychain-db
```

Or set it to not lock:
```bash
security set-keychain-settings -t 3600 ~/Library/Keychains/login.keychain-db
```

## Option 4: Use Development Certificate Without Password

1. **In Xcode**: Preferences → Accounts → Your Apple ID
2. **Download Manual Profiles** if needed
3. **In Signing & Capabilities**: Select a development team
4. **Make sure** you're using "Apple Development" certificate (not "Developer ID")

## Option 5: Create a Build Script to Unlock Keychain

Create a script that unlocks the keychain before building:

```bash
#!/bin/bash
# unlock-keychain.sh
security unlock-keychain -p "$(security find-generic-password -w -s 'login.keychain' 2>/dev/null)" ~/Library/Keychains/login.keychain-db 2>/dev/null || true
```

Then add it as a "Run Script" build phase in Xcode (before "Compile Sources").

## Option 6: Disable Entitlements for Debug (If Not Needed)

If you don't need entitlements for development:

1. **Remove** `CODE_SIGN_ENTITLEMENTS` from Debug configuration
2. **Or** set it to empty: `CODE_SIGN_ENTITLEMENTS = "";`

## Recommended Solution for Development

For local development, the easiest is to **disable code signing for Debug builds**:

1. Open project in Xcode
2. Select target → Signing & Capabilities
3. For Debug configuration, uncheck "Automatically manage signing"
4. Set Code Signing Identity to "Don't Code Sign"

This way you won't need any keychain access for debug builds.

## Why This Happens

Xcode accesses the keychain multiple times during build:
1. During code signing phase
2. During entitlements processing
3. During provisioning profile validation
4. During app bundle creation
5. During notarization (if enabled)

Each access can trigger a password prompt if the keychain access control is restrictive.

