#!/bin/bash
# Script to add all view files to Xcode project
# Run this script, then open the project in Xcode and verify files are added

echo "This script helps you add view files to the Xcode project."
echo ""
echo "To add the missing view files:"
echo "1. Open ServiceDepartmentAdmin.xcodeproj in Xcode"
echo "2. Right-click on the 'Views' folder in the Project Navigator"
echo "3. Select 'Add Files to ServiceDepartmentAdmin...'"
echo "4. Navigate to ServiceDepartmentAdmin/Views/"
echo "5. Select all the missing view files (HealthView.swift, AIAgentsView.swift, etc.)"
echo "6. Make sure 'Copy items if needed' is UNCHECKED"
echo "7. Make sure 'Add to targets: ServiceDepartmentAdmin' is CHECKED"
echo "8. Click 'Add'"
echo ""
echo "Missing view files:"
ls -1 ServiceDepartmentAdmin/Views/*.swift | grep -E "(Health|AI|Bookkeeping|Tax|Compliance|Legal|Sync|Materials|Quotes|TimeCards|Payroll|BankAccounts|Emails|Scheduling|Invoices|Payments|Reports|SystemUtilities)" | xargs -n1 basename

