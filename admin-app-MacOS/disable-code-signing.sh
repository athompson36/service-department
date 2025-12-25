#!/bin/bash
# Disable Code Signing for Debug Builds
# This prevents keychain password prompts during development

cd "$(dirname "$0")"

# Backup the project file
cp ServiceDepartmentAdmin.xcodeproj/project.pbxproj ServiceDepartmentAdmin.xcodeproj/project.pbxproj.backup

# Use sed to disable code signing for Debug configuration
# This sets CODE_SIGN_IDENTITY to empty and CODE_SIGNING_REQUIRED to NO
sed -i '' 's/CODE_SIGN_STYLE = Automatic;/CODE_SIGN_STYLE = Manual;\
				CODE_SIGN_IDENTITY = "";\
				CODE_SIGNING_REQUIRED = NO;\
				CODE_SIGNING_ALLOWED = NO;/g' ServiceDepartmentAdmin.xcodeproj/project.pbxproj

# Also remove entitlements for Debug
sed -i '' '/AA0073.*Debug/,/name = Debug;/s/CODE_SIGN_ENTITLEMENTS = ServiceDepartmentAdmin\/ServiceDepartmentAdmin.entitlements;/CODE_SIGN_ENTITLEMENTS = "";/g' ServiceDepartmentAdmin.xcodeproj/project.pbxproj

echo "✅ Code signing disabled for Debug builds"
echo "📝 Backup saved to: ServiceDepartmentAdmin.xcodeproj/project.pbxproj.backup"
echo ""
echo "To restore: cp ServiceDepartmentAdmin.xcodeproj/project.pbxproj.backup ServiceDepartmentAdmin.xcodeproj/project.pbxproj"

