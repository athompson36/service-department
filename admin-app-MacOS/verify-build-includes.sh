#!/bin/bash
# Verify all view files are included in Xcode build

echo "=========================================="
echo "Verifying Xcode Project Build Includes"
echo "=========================================="
echo ""

PROJECT_DIR="ServiceDepartmentAdmin"
VIEWS_DIR="$PROJECT_DIR/Views"
PROJECT_FILE="ServiceDepartmentAdmin.xcodeproj/project.pbxproj"

# Count files in directory
FILES_IN_DIR=$(find "$VIEWS_DIR" -name "*.swift" -type f | wc -l | tr -d ' ')
echo "✓ View files in directory: $FILES_IN_DIR"

# Count files in project (PBXFileReference)
FILES_IN_PROJECT=$(grep -c "View.swift.*PBXFileReference" "$PROJECT_FILE" 2>/dev/null || echo "0")
echo "✓ View files referenced in project: $FILES_IN_PROJECT"

# Count files in build phase (PBXSourcesBuildPhase)
FILES_IN_BUILD=$(grep -c "View.swift in Sources" "$PROJECT_FILE" 2>/dev/null || echo "0")
echo "✓ View files in build phase: $FILES_IN_BUILD"

# List all view files
echo ""
echo "View files in directory:"
find "$VIEWS_DIR" -name "*.swift" -type f | sort | sed 's/^/  /'

echo ""
echo "Checking MainView.swift navigation links..."
MAIN_VIEW="$VIEWS_DIR/MainView.swift"
if [ -f "$MAIN_VIEW" ]; then
    TAB_COUNT=$(grep -c "case " "$MAIN_VIEW" | head -1)
    VIEW_CASES=$(grep -c "case ." "$MAIN_VIEW" | head -1)
    echo "✓ Tab enum cases in MainView: $TAB_COUNT"
    echo "✓ View cases in switch statement: $VIEW_CASES"
fi

echo ""
echo "=========================================="
if [ "$FILES_IN_DIR" -eq "$FILES_IN_PROJECT" ] && [ "$FILES_IN_DIR" -eq "$((FILES_IN_BUILD / 2))" ]; then
    echo "✅ All view files are properly included!"
    echo ""
    echo "If you're still experiencing build issues:"
    echo "1. Clean build folder: Product > Clean Build Folder (Shift+Cmd+K)"
    echo "2. Delete derived data: ~/Library/Developer/Xcode/DerivedData"
    echo "3. Reopen Xcode project"
    echo "4. Build again: Product > Build (Cmd+B)"
else
    echo "⚠️  Mismatch detected!"
    echo "Files in directory: $FILES_IN_DIR"
    echo "Files in project: $FILES_IN_PROJECT"
    echo "Files in build: $((FILES_IN_BUILD / 2))"
    echo ""
    echo "To fix:"
    echo "1. Open ServiceDepartmentAdmin.xcodeproj in Xcode"
    echo "2. Right-click 'Views' folder > Add Files to ServiceDepartmentAdmin..."
    echo "3. Select missing files and ensure 'Add to targets' is checked"
fi
echo "=========================================="

