# Building the Admin App in Xcode

## Option 1: Build in Xcode (Recommended)

1. **Open the project:**
   ```bash
   cd admin-app-ios
   open ServiceDepartmentAdmin.xcodeproj
   ```

2. **If Xcode shows project file errors:**
   - Xcode may automatically fix some issues
   - If not, go to File → Project Settings → Advanced
   - Or try: Product → Clean Build Folder (⇧⌘K)

3. **Select the target:**
   - In the scheme selector (top toolbar), make sure "ServiceDepartmentAdmin" is selected
   - Select "My Mac" as the destination

4. **Build:**
   - Press ⌘B to build
   - Or Product → Build

5. **Run:**
   - Press ⌘R to run
   - Or Product → Run

## Option 2: Fix Project File Issues

If the project file is corrupted, you can:

1. **Create a new Xcode project:**
   - File → New → Project
   - Choose "macOS" → "App"
   - Name: `ServiceDepartmentAdmin`
   - Interface: SwiftUI
   - Language: Swift
   - Save in the `admin-app-ios` directory

2. **Add existing files:**
   - Right-click on the project in navigator
   - "Add Files to ServiceDepartmentAdmin..."
   - Select all Swift files from `ServiceDepartmentAdmin/` directory
   - Make sure "Copy items if needed" is UNCHECKED
   - Check "Add to targets: ServiceDepartmentAdmin"

3. **Configure project:**
   - Bundle Identifier: `com.servicedepartment.admin`
   - Deployment Target: macOS 14.0
   - Add the entitlements file if needed

## Option 3: Use XcodeGen (If Available)

If you have XcodeGen installed:

```bash
cd admin-app-ios
# Create a project.yml file
xcodegen generate
open ServiceDepartmentAdmin.xcodeproj
```

## Troubleshooting

- **"Cannot find in scope" errors:** Make sure all Swift files are added to the target
- **Build errors:** Check that all dependencies are available
- **Project file errors:** Try opening in Xcode and letting it auto-fix, or recreate the project

