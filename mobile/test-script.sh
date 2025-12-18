#!/bin/bash

# Mobile App Testing Script
# This script helps set up test data and verify the app is ready

echo "🧪 The Service Department Mobile App - Testing Setup"
echo "=================================================="
echo ""

# Check if backend is accessible
echo "1. Checking backend connection..."
if curl -s http://192.168.4.100:4000/ > /dev/null; then
    echo "   ✅ Backend is accessible at http://192.168.4.100:4000"
else
    echo "   ❌ Backend is not accessible. Make sure it's running!"
    exit 1
fi

echo ""
echo "2. Creating test users..."

# Create admin user (Rod)
echo "   Creating admin user (Rod)..."
ROD_RESPONSE=$(curl -s -X POST http://192.168.4.100:4000/api/v1/users \
  -H "Content-Type: application/json" \
  -d '{"email":"rod@servicedepartment.com","name":"Rod","role":"admin"}')

if echo "$ROD_RESPONSE" | grep -q "apiKey"; then
    ROD_API_KEY=$(echo "$ROD_RESPONSE" | grep -o '"apiKey":"[^"]*' | cut -d'"' -f4)
    echo "   ✅ Admin user created"
    echo "   📝 Rod's API Key: $ROD_API_KEY"
    echo "   (Save this for login!)"
else
    echo "   ⚠️  Admin user may already exist or error occurred"
    echo "   Response: $ROD_RESPONSE"
fi

# Create staff user
echo "   Creating staff user..."
STAFF_RESPONSE=$(curl -s -X POST http://192.168.4.100:4000/api/v1/users \
  -H "Content-Type: application/json" \
  -d '{"email":"staff@servicedepartment.com","name":"Staff Member","role":"staff"}')

if echo "$STAFF_RESPONSE" | grep -q "apiKey"; then
    STAFF_API_KEY=$(echo "$STAFF_RESPONSE" | grep -o '"apiKey":"[^"]*' | cut -d'"' -f4)
    echo "   ✅ Staff user created"
    echo "   📝 Staff API Key: $STAFF_API_KEY"
else
    echo "   ⚠️  Staff user may already exist or error occurred"
fi

echo ""
echo "3. Checking mobile app setup..."
if [ -d "node_modules" ]; then
    echo "   ✅ Dependencies installed"
else
    echo "   ⚠️  Dependencies not installed. Run: npm install"
fi

echo ""
echo "=================================================="
echo "✅ Setup complete!"
echo ""
echo "📱 To start the app:"
echo "   npm start"
echo ""
echo "🔑 Use the API keys above to login"
echo ""










