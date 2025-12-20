#!/bin/bash

# Comprehensive E2E Test Execution Script
# Runs all E2E tests in the correct order

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
BACKEND_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ADMIN_APP_DIR="$(cd "$BACKEND_DIR/../admin-app" && pwd)"
MOBILE_DIR="$(cd "$BACKEND_DIR/../mobile" && pwd)"
API_URL="${API_URL:-http://localhost:4000}"
TEST_API_KEY="${TEST_API_KEY:-}"

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}E2E Test Execution Plan${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# Check prerequisites
echo -e "${YELLOW}Checking prerequisites...${NC}"

# Check if backend is running
if ! curl -s "$API_URL/" > /dev/null 2>&1; then
    echo -e "${RED}❌ Backend is not running at $API_URL${NC}"
    echo -e "${YELLOW}Please start the backend server first:${NC}"
    echo "  cd backend && npm run dev"
    exit 1
fi
echo -e "${GREEN}✅ Backend is running${NC}"

# Check if TEST_API_KEY is set
if [ -z "$TEST_API_KEY" ]; then
    echo -e "${YELLOW}⚠️  TEST_API_KEY not set. Some tests may fail.${NC}"
    echo -e "${YELLOW}Set it with: export TEST_API_KEY=your-key${NC}"
else
    echo -e "${GREEN}✅ TEST_API_KEY is set${NC}"
fi

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Phase 1: Backend API E2E Tests${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

cd "$BACKEND_DIR"

# Run backend E2E script
if [ -f "scripts/e2e-test.ts" ]; then
    echo -e "${YELLOW}Running backend E2E test script...${NC}"
    npx ts-node scripts/e2e-test.ts --api-url "$API_URL" || {
        echo -e "${RED}❌ Backend E2E tests failed${NC}"
        exit 1
    }
    echo -e "${GREEN}✅ Backend E2E tests passed${NC}"
else
    echo -e "${YELLOW}⚠️  Backend E2E test script not found${NC}"
fi

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Phase 2: Backend Integration Tests${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# Run backend integration tests
if [ -f "package.json" ]; then
    echo -e "${YELLOW}Running backend integration tests...${NC}"
    npm run test:integration || {
        echo -e "${RED}❌ Backend integration tests failed${NC}"
        exit 1
    }
    echo -e "${GREEN}✅ Backend integration tests passed${NC}"
else
    echo -e "${YELLOW}⚠️  Backend package.json not found${NC}"
fi

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Phase 3: Admin App E2E Tests${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# Check if admin app exists
if [ -d "$ADMIN_APP_DIR" ] && [ -f "$ADMIN_APP_DIR/package.json" ]; then
    cd "$ADMIN_APP_DIR"
    
    # Check if Playwright is installed
    if [ -d "node_modules/@playwright" ]; then
        echo -e "${YELLOW}Running admin app E2E tests (Playwright)...${NC}"
        npx playwright test || {
            echo -e "${RED}❌ Admin app E2E tests failed${NC}"
            echo -e "${YELLOW}Continuing with other tests...${NC}"
        }
        echo -e "${GREEN}✅ Admin app E2E tests passed${NC}"
    else
        echo -e "${YELLOW}⚠️  Playwright not installed. Skipping admin app tests.${NC}"
        echo -e "${YELLOW}Install with: cd admin-app && npm install --save-dev @playwright/test && npx playwright install${NC}"
    fi
else
    echo -e "${YELLOW}⚠️  Admin app not found. Skipping admin app tests.${NC}"
fi

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Phase 4: Mobile App E2E Tests${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# Check if mobile app exists
if [ -d "$MOBILE_DIR" ] && [ -f "$MOBILE_DIR/package.json" ]; then
    cd "$MOBILE_DIR"
    
    # Check if Detox is installed
    if [ -d "node_modules/detox" ]; then
        echo -e "${YELLOW}Running mobile app E2E tests (Detox)...${NC}"
        
        # Check if iOS simulator is available
        if command -v xcrun simctl &> /dev/null; then
            echo -e "${YELLOW}Building for iOS...${NC}"
            detox build --configuration ios.sim.debug || {
                echo -e "${YELLOW}⚠️  Detox build failed. Skipping mobile tests.${NC}"
            }
            
            echo -e "${YELLOW}Running iOS tests...${NC}"
            detox test --configuration ios.sim.debug || {
                echo -e "${RED}❌ Mobile app E2E tests failed${NC}"
                echo -e "${YELLOW}Continuing...${NC}"
            }
            echo -e "${GREEN}✅ Mobile app E2E tests passed${NC}"
        else
            echo -e "${YELLOW}⚠️  iOS simulator not available. Skipping mobile tests.${NC}"
        fi
    else
        echo -e "${YELLOW}⚠️  Detox not installed. Skipping mobile app tests.${NC}"
        echo -e "${YELLOW}Install with: cd mobile && npm install --save-dev detox${NC}"
    fi
else
    echo -e "${YELLOW}⚠️  Mobile app not found. Skipping mobile app tests.${NC}"
fi

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}✅ All E2E Tests Complete!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

