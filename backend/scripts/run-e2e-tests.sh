#!/bin/bash
# Run E2E Tests
# This script runs the e2e tests with the correct API key

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}🧪 Running E2E Tests${NC}"
echo ""

# Check if we're in the right directory
if [ ! -f "scripts/e2e-test.ts" ]; then
    echo -e "${RED}❌ Error: Must run from backend directory${NC}"
    echo "   cd /Users/andrew/Documents/FS-Tech/service-departmen/backend"
    exit 1
fi

# Check if server is running
echo -e "${YELLOW}Checking server status...${NC}"
if ! curl -s http://192.168.4.100:4000/ > /dev/null 2>&1; then
    echo -e "${RED}❌ Server is not running at http://192.168.4.100:4000${NC}"
    echo ""
    echo "Please start the server first:"
    echo "  ssh andrew@192.168.4.100 'docker restart service-department-backend'"
    exit 1
fi

echo -e "${GREEN}✅ Server is running${NC}"
echo ""

# Get API key from setup-rod-api-key.ts
API_KEY="tsd_b2c00025b35348a0b62bb2b85521aecfa8a1c93c95a7106612244a18f79f5349"

if [ -z "$API_KEY" ]; then
    echo -e "${YELLOW}⚠️  No API key found. Some tests may fail.${NC}"
    echo ""
    echo "To get an API key, run:"
    echo "  ssh andrew@192.168.4.100 'docker exec service-department-backend npx ts-node scripts/setup-rod-api-key.ts'"
    echo ""
    read -p "Continue without API key? (y/n) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

# Export API key
export TEST_API_KEY="$API_KEY"

echo -e "${GREEN}Running E2E tests...${NC}"
echo "API URL: http://192.168.4.100:4000"
echo "API Key: ${API_KEY:0:20}..."
echo ""

# Run the tests
npx ts-node scripts/e2e-test.ts --api-url=http://192.168.4.100:4000

echo ""
echo -e "${GREEN}✅ E2E tests completed${NC}"

