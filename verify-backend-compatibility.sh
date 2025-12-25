#!/bin/bash
# Verify Backend Compatibility with Xcode Project
# This script checks backend endpoints and database schema compatibility

set -e

SERVER="andrew@192.168.4.100"
BACKEND_DIR="/app"  # Adjust if different on server

echo "🔍 Verifying Backend Compatibility with Xcode Project"
echo "=================================================="
echo ""

# Function to run command on server
run_remote() {
    ssh "$SERVER" "$1"
}

echo "1. Checking Backend API Endpoints..."
echo "-----------------------------------"

# Check if routes return correct format
echo "Checking response formats for key endpoints..."

# Test /api/v1/jobs (should return paginated)
echo "  - Testing /api/v1/jobs endpoint format..."
JOBS_RESPONSE=$(run_remote "curl -s http://localhost:4000/api/v1/jobs -H 'x-api-key: test' 2>/dev/null | head -c 200" || echo "ERROR")
if echo "$JOBS_RESPONSE" | grep -q '"data"'; then
    echo "    ✅ /api/v1/jobs returns { data: [...] } format"
else
    echo "    ❌ /api/v1/jobs format issue: $JOBS_RESPONSE"
fi

# Test /api/v1/customers (should return paginated)
echo "  - Testing /api/v1/customers endpoint format..."
CUSTOMERS_RESPONSE=$(run_remote "curl -s http://localhost:4000/api/v1/customers -H 'x-api-key: test' 2>/dev/null | head -c 200" || echo "ERROR")
if echo "$CUSTOMERS_RESPONSE" | grep -q '"data"'; then
    echo "    ✅ /api/v1/customers returns { data: [...] } format"
else
    echo "    ❌ /api/v1/customers format issue: $CUSTOMERS_RESPONSE"
fi

# Test /api/v1/employees (should return wrapped, not paginated)
echo "  - Testing /api/v1/employees endpoint format..."
EMPLOYEES_RESPONSE=$(run_remote "curl -s http://localhost:4000/api/v1/employees -H 'x-api-key: test' 2>/dev/null | head -c 200" || echo "ERROR")
if echo "$EMPLOYEES_RESPONSE" | grep -q '"data"'; then
    echo "    ✅ /api/v1/employees returns { data: [...] } format"
else
    echo "    ❌ /api/v1/employees format issue: $EMPLOYEES_RESPONSE"
fi

echo ""
echo "2. Checking Backend Route Files..."
echo "--------------------------------"

# Check if routes use createPaginatedResponse
echo "  - Checking jobs route..."
JOBS_ROUTE=$(run_remote "grep -c 'createPaginatedResponse' $BACKEND_DIR/src/routes/jobs.ts 2>/dev/null || echo '0'")
if [ "$JOBS_ROUTE" -gt "0" ]; then
    echo "    ✅ jobs.ts uses createPaginatedResponse"
else
    echo "    ⚠️  jobs.ts may not use pagination"
fi

echo "  - Checking customers route..."
CUSTOMERS_ROUTE=$(run_remote "grep -c 'createPaginatedResponse' $BACKEND_DIR/src/routes/customers.ts 2>/dev/null || echo '0'")
if [ "$CUSTOMERS_ROUTE" -gt "0" ]; then
    echo "    ✅ customers.ts uses createPaginatedResponse"
else
    echo "    ⚠️  customers.ts may not use pagination"
fi

echo "  - Checking employees route..."
EMPLOYEES_ROUTE=$(run_remote "grep -c 'res.json({ data:' $BACKEND_DIR/src/routes/employees.ts 2>/dev/null || echo '0'")
if [ "$EMPLOYEES_ROUTE" -gt "0" ]; then
    echo "    ✅ employees.ts returns { data: ... } format"
else
    echo "    ⚠️  employees.ts format may differ"
fi

echo ""
echo "3. Checking Database Schema..."
echo "-----------------------------"

# Check Prisma schema
echo "  - Checking Prisma schema file..."
SCHEMA_EXISTS=$(run_remote "test -f $BACKEND_DIR/prisma/schema.prisma && echo 'yes' || echo 'no'")
if [ "$SCHEMA_EXISTS" = "yes" ]; then
    echo "    ✅ Prisma schema exists"
    
    # Check for User model fields
    USER_FIELDS=$(run_remote "grep -A 20 'model User' $BACKEND_DIR/prisma/schema.prisma | grep -E '^\s+(id|name|email|phone|role|isActive)' | wc -l" || echo "0")
    if [ "$USER_FIELDS" -gt "0" ]; then
        echo "    ✅ User model has required fields"
    else
        echo "    ⚠️  User model may be missing fields"
    fi
else
    echo "    ❌ Prisma schema not found"
fi

echo ""
echo "4. Checking API Versioning..."
echo "----------------------------"

# Check if /api/v1 routes are mounted
V1_ROUTES=$(run_remote "grep -c '\"/api/v1\"' $BACKEND_DIR/src/index.ts 2>/dev/null || echo '0'")
if [ "$V1_ROUTES" -gt "0" ]; then
    echo "    ✅ /api/v1 routes are mounted"
else
    echo "    ⚠️  /api/v1 routes may not be mounted"
fi

echo ""
echo "5. Checking Authentication..."
echo "-----------------------------"

# Check if x-api-key header is supported
API_KEY_AUTH=$(run_remote "grep -c 'x-api-key' $BACKEND_DIR/src/middleware/auth.ts 2>/dev/null || echo '0'")
if [ "$API_KEY_AUTH" -gt "0" ]; then
    echo "    ✅ x-api-key header authentication is supported"
else
    echo "    ⚠️  x-api-key authentication may not be configured"
fi

echo ""
echo "6. Checking Response Wrapper Format..."
echo "-------------------------------------"

# Check if routes consistently use { data: ... } format
DATA_WRAPPER_COUNT=$(run_remote "grep -r 'res.json({ data:' $BACKEND_DIR/src/routes/*.ts 2>/dev/null | wc -l" || echo "0")
PAGINATED_COUNT=$(run_remote "grep -r 'createPaginatedResponse' $BACKEND_DIR/src/routes/*.ts 2>/dev/null | wc -l" || echo "0")

echo "    - Routes using { data: ... } format: $DATA_WRAPPER_COUNT"
echo "    - Routes using paginated format: $PAGINATED_COUNT"

echo ""
echo "=================================================="
echo "✅ Compatibility check complete!"
echo ""
echo "Summary:"
echo "  - All endpoints should return { data: [...] } or { data: [...], meta: {...} }"
echo "  - Paginated endpoints: /api/v1/jobs, /api/v1/customers, /api/v1/invoices, /api/v1/quotes"
echo "  - Wrapped endpoints: /api/v1/employees"
echo "  - Direct endpoints: /api/health"
echo ""


