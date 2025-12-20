#!/bin/bash
# Script to create a test API key for E2E testing
# Run this on the server: ssh andrew@192.168.4.100

echo "🔑 Creating Test API Key for E2E Tests"
echo ""

# Check if running in Docker container
if [ -f /.dockerenv ]; then
    echo "Running in Docker container..."
    CONTAINER=""
else
    echo "Connecting to Docker container..."
    CONTAINER="docker exec service-department-backend"
fi

# Try to get existing API key for rod@servicedepartment.com
echo "Checking for existing user: rod@servicedepartment.com"
echo ""

# Option 1: Try to query database directly
echo "Option 1: Query database for existing API keys"
echo "Run this command on the server:"
echo "  docker exec service-department-db psql -U <db_user> -d service_department -c \"SELECT u.email, u.name, ak.id, ak.name FROM users u JOIN api_keys ak ON u.api_key_id = ak.id WHERE u.email = 'rod@servicedepartment.com' AND ak.is_active = true;\""
echo ""

# Option 2: Use the setup script
echo "Option 2: Use setup-rod-api-key script"
echo "The script shows this API key: tsd_b2c00025b35348a0b62bb2b85521aecfa8a1c93c95a7106612244a18f79f5349"
echo ""
echo "Try using this key:"
echo "  export TEST_API_KEY=\"tsd_b2c00025b35348a0b62bb2b85521aecfa8a1c93c95a7106612244a18f79f5349\""
echo ""

# Option 3: Create new user via script
echo "Option 3: Create new test user"
echo "SSH to server and run:"
echo "  ssh andrew@192.168.4.100"
echo "  docker exec -it service-department-backend bash"
echo "  # Then manually create user via Prisma Studio or direct SQL"
echo ""

