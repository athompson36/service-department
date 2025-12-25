#!/bin/bash
# Fix Xcode Project Corruption
# This script validates and fixes common Xcode project file issues

set -e

cd "$(dirname "$0")"
PROJECT_FILE="ServiceDepartmentAdmin.xcodeproj/project.pbxproj"
BACKUP_FILE="${PROJECT_FILE}.backup.$(date +%Y%m%d_%H%M%S)"

echo "🔍 Checking Xcode project file..."

# Backup
cp "$PROJECT_FILE" "$BACKUP_FILE"
echo "✅ Backup created: $BACKUP_FILE"

# Check if xcodebuild can read it
if xcodebuild -project ServiceDepartmentAdmin.xcodeproj -list > /dev/null 2>&1; then
    echo "✅ Project file is readable by xcodebuild"
else
    echo "❌ Project file cannot be read by xcodebuild"
    echo "   This indicates corruption. Try opening in Xcode GUI to auto-fix."
    exit 1
fi

# Check for missing file references
echo ""
echo "🔍 Checking for missing file references..."

# Get all Swift files in the project
SWIFT_FILES=$(find ServiceDepartmentAdmin -name "*.swift" -type f | sort)

# Count files
FILE_COUNT=$(echo "$SWIFT_FILES" | wc -l | tr -d ' ')
echo "   Found $FILE_COUNT Swift files in project directory"

# Check if all files are referenced
MISSING_FILES=0
while IFS= read -r file; do
    filename=$(basename "$file")
    if ! grep -q "path = $filename" "$PROJECT_FILE"; then
        echo "   ⚠️  Missing reference: $filename"
        MISSING_FILES=$((MISSING_FILES + 1))
    fi
done <<< "$SWIFT_FILES"

if [ $MISSING_FILES -eq 0 ]; then
    echo "✅ All Swift files are referenced in project"
else
    echo "⚠️  $MISSING_FILES files are missing from project references"
    echo "   Open in Xcode and add them manually, or use:"
    echo "   xcodebuild -project ServiceDepartmentAdmin.xcodeproj -list"
fi

# Validate project structure
echo ""
echo "🔍 Validating project structure..."

# Check for balanced braces
OPEN_BRACES=$(grep -o '{' "$PROJECT_FILE" | wc -l | tr -d ' ')
CLOSE_BRACES=$(grep -o '}' "$PROJECT_FILE" | wc -l | tr -d ' ')

if [ "$OPEN_BRACES" -eq "$CLOSE_BRACES" ]; then
    echo "✅ Braces are balanced ($OPEN_BRACES open, $CLOSE_BRACES close)"
else
    echo "❌ Braces are unbalanced! ($OPEN_BRACES open, $CLOSE_BRACES close)"
    echo "   Restoring backup..."
    cp "$BACKUP_FILE" "$PROJECT_FILE"
    exit 1
fi

# Check for required sections
REQUIRED_SECTIONS=("PBXBuildFile" "PBXFileReference" "PBXGroup" "PBXNativeTarget" "PBXProject" "PBXSourcesBuildPhase" "XCBuildConfiguration" "XCConfigurationList")
for section in "${REQUIRED_SECTIONS[@]}"; do
    if grep -q "Begin $section section" "$PROJECT_FILE" && grep -q "End $section section" "$PROJECT_FILE"; then
        echo "✅ Section '$section' is present"
    else
        echo "❌ Section '$section' is missing!"
    fi
done

echo ""
echo "✨ Project file validation complete!"
echo ""
echo "If Xcode still shows corruption:"
echo "1. Open the project in Xcode"
echo "2. Let Xcode auto-fix any issues"
echo "3. Or create a new project and add files manually"

