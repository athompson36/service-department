#!/bin/bash
# Check all endpoint response formats for macOS/iOS compatibility

echo "🔍 Checking All Endpoint Response Formats"
echo "=========================================="
echo ""

BACKEND_DIR="backend/src/routes"
IOS_SERVICE="admin-app-ios/ServiceDepartmentAdmin/Services/APIService.swift"

echo "1. Checking Paginated Endpoints (should return { data: [...], meta: {...} })"
echo "---------------------------------------------------------------------------"
PAGINATED_ENDPOINTS=("jobs" "customers" "invoices" "quotes")
for endpoint in "${PAGINATED_ENDPOINTS[@]}"; do
    if grep -q "createPaginatedResponse" "$BACKEND_DIR/${endpoint}.ts" 2>/dev/null; then
        echo "  ✅ /api/v1/${endpoint} - Uses createPaginatedResponse"
    else
        echo "  ⚠️  /api/v1/${endpoint} - May not use pagination"
    fi
done

echo ""
echo "2. Checking Wrapped Endpoints (should return { data: [...] })"
echo "-------------------------------------------------------------"
WRAPPED_ENDPOINTS=("employees" "ai-agents" "parts" "payments" "compliance" "legal" "bank-accounts")
for endpoint in "${WRAPPED_ENDPOINTS[@]}"; do
    if grep -q "res.json({ data:" "$BACKEND_DIR/${endpoint}.ts" 2>/dev/null; then
        echo "  ✅ /api/v1/${endpoint} - Returns { data: ... }"
    else
        echo "  ⚠️  /api/v1/${endpoint} - Format unclear"
    fi
done

echo ""
echo "3. Checking iOS App Endpoint Handlers"
echo "-------------------------------------"
echo "Checking which endpoints are implemented in iOS app..."

# Check for get functions
grep -E "func get.*\(\) async throws" "$IOS_SERVICE" | while read -r line; do
    endpoint=$(echo "$line" | sed -E 's/.*func get([A-Z][a-zA-Z]*)\(\) async throws.*/\1/' | tr '[:upper:]' '[:lower:]')
    echo "  - get${endpoint^}() found"
done

echo ""
echo "4. Checking Response Format Consistency"
echo "---------------------------------------"

# Check jobs
if grep -q "PaginatedResponse<Job>" "$IOS_SERVICE" && grep -q "createPaginatedResponse" "$BACKEND_DIR/jobs.ts"; then
    echo "  ✅ Jobs - Format matches"
else
    echo "  ❌ Jobs - Format mismatch"
fi

# Check customers
if grep -q "PaginatedResponse<Customer>" "$IOS_SERVICE" && grep -q "createPaginatedResponse" "$BACKEND_DIR/customers.ts"; then
    echo "  ✅ Customers - Format matches"
else
    echo "  ❌ Customers - Format mismatch"
fi

# Check employees
if grep -q "APIResponseWrapper<\[Employee\]>" "$IOS_SERVICE" && grep -q "res.json({ data:" "$BACKEND_DIR/employees.ts"; then
    echo "  ✅ Employees - Format matches"
else
    echo "  ❌ Employees - Format mismatch"
fi

# Check invoices
if grep -q "PaginatedResponse<Invoice>" "$IOS_SERVICE" && grep -q "createPaginatedResponse" "$BACKEND_DIR/invoices.ts"; then
    echo "  ✅ Invoices - Format matches"
else
    echo "  ❌ Invoices - Format mismatch"
fi

# Check quotes
if grep -q "PaginatedResponse<Quote>" "$IOS_SERVICE" && grep -q "createPaginatedResponse" "$BACKEND_DIR/quotes.ts"; then
    echo "  ✅ Quotes - Format matches"
else
    echo "  ❌ Quotes - Format mismatch"
fi

# Check health/system
if grep -q "APIResponseWrapper<SystemHealth>" "$IOS_SERVICE" && grep -q "res.json({ data:" "$BACKEND_DIR/health.ts"; then
    echo "  ✅ Health/System - Format matches"
else
    echo "  ❌ Health/System - Format mismatch"
fi

echo ""
echo "✅ Format check complete!"


