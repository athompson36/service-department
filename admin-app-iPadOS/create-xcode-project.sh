#!/bin/bash

# Script to help create the Xcode project for admin-app-iPadOS
# This script checks for XcodeGen and provides setup instructions

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "📱 Service Department Admin - iPadOS Xcode Project Setup"
echo "========================================================"
echo ""

# Check if XcodeGen is installed
if command -v xcodegen &> /dev/null; then
    echo "✅ XcodeGen found!"
    echo ""
    echo "Generating Xcode project from project.yml..."
    xcodegen generate
    
    if [ -f "ServiceDepartmentAdmin.xcodeproj/project.pbxproj" ]; then
        echo ""
        echo "✅ Xcode project created successfully!"
        echo ""
        echo "Opening project in Xcode..."
        open ServiceDepartmentAdmin.xcodeproj
        echo ""
        echo "🎉 Done! The project is ready to use."
        echo ""
        echo "Next steps:"
        echo "1. Select your development team in Signing & Capabilities"
        echo "2. Select an iPad simulator or device"
        echo "3. Build and run (⌘R)"
    else
        echo "❌ Failed to generate project file"
        exit 1
    fi
else
    echo "⚠️  XcodeGen not found"
    echo ""
    echo "You have two options:"
    echo ""
    echo "Option 1: Install XcodeGen (Recommended)"
    echo "  brew install xcodegen"
    echo "  Then run this script again"
    echo ""
    echo "Option 2: Manual Setup"
    echo "  Follow the instructions in SETUP.md"
    echo ""
    echo "Opening SETUP.md..."
    open SETUP.md 2>/dev/null || cat SETUP.md
fi



