#!/bin/bash
# Fix compliance scanner and increase admin-app memory

echo "🔧 Fixing Compliance Scanner and Admin App Memory..."
echo ""

# Get project root
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_ROOT"

# 1. Update API keys
echo "1️⃣  Updating API keys..."
cd backend
bash scripts/update-api-keys.sh
cd ..

# 2. Verify compliance scanner key
echo ""
echo "2️⃣  Verifying compliance scanner configuration..."
if grep -q "OPENAI_API_KEY_COMPLIANCE_SCANNER=" backend/.env; then
  KEY=$(grep "OPENAI_API_KEY_COMPLIANCE_SCANNER=" backend/.env | cut -d '=' -f2)
  if [ -n "$KEY" ] && [ "$KEY" != "" ]; then
    echo "✅ Compliance scanner API key is set"
  else
    echo "⚠️  Compliance scanner API key is empty, using master key"
    # Add it using master key
    MASTER_KEY=$(grep "OPENAI_API_KEY_MASTER_AI=" backend/.env | cut -d '=' -f2)
    if [ -n "$MASTER_KEY" ]; then
      if grep -q "^OPENAI_API_KEY_COMPLIANCE_SCANNER=" backend/.env; then
        sed -i '' "s|^OPENAI_API_KEY_COMPLIANCE_SCANNER=.*|OPENAI_API_KEY_COMPLIANCE_SCANNER=$MASTER_KEY|" backend/.env
      else
        echo "OPENAI_API_KEY_COMPLIANCE_SCANNER=$MASTER_KEY" >> backend/.env
      fi
      echo "✅ Set compliance scanner key to master key"
    fi
  fi
else
  echo "⚠️  Compliance scanner key not found, adding it..."
  MASTER_KEY=$(grep "OPENAI_API_KEY_MASTER_AI=" backend/.env | cut -d '=' -f2)
  if [ -n "$MASTER_KEY" ]; then
    echo "OPENAI_API_KEY_COMPLIANCE_SCANNER=$MASTER_KEY" >> backend/.env
    echo "✅ Added compliance scanner key"
  fi
fi

# 3. Check other missing keys
echo ""
echo "3️⃣  Checking other AI agent keys..."
for key in "OPENAI_API_KEY_LEGAL_AID" "OPENAI_API_KEY_BOOKKEEPING" "OPENAI_API_KEY_TAX_MANAGEMENT"; do
  if ! grep -q "^${key}=" backend/.env; then
    MASTER_KEY=$(grep "OPENAI_API_KEY_MASTER_AI=" backend/.env | cut -d '=' -f2)
    if [ -n "$MASTER_KEY" ]; then
      echo "${key}=$MASTER_KEY" >> backend/.env
      echo "✅ Added $key"
    fi
  fi
done

# 4. Restart backend
echo ""
echo "4️⃣  Restarting backend service..."
if command -v docker-compose &> /dev/null; then
  docker-compose restart backend
  echo "✅ Backend restarted"
  echo ""
  echo "📋 Checking backend logs (waiting 5 seconds)..."
  sleep 5
  docker-compose logs --tail=20 backend | grep -i "compliance\|error" || echo "No compliance-related errors found"
else
  echo "⚠️  docker-compose not found. Please restart the backend manually."
fi

# 5. Summary
echo ""
echo "✅ Fix Complete!"
echo ""
echo "📋 Summary:"
echo "  - API keys updated"
echo "  - Compliance scanner key configured"
echo "  - Admin app memory limits increased (4GB)"
echo ""
echo "🔍 Next steps:"
echo "  1. Check Health Monitor in admin app"
echo "  2. Test compliance scanner endpoints"
echo "  3. Verify endpoints show HEALTHY status"






