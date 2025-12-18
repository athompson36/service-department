#!/bin/bash
# Verify compliance scanner is working

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
ENV_FILE="$PROJECT_ROOT/backend/.env"

echo "🔍 Verifying Compliance Scanner Configuration..."
echo ""

# Check if .env file exists
if [ ! -f "$ENV_FILE" ]; then
  echo "❌ .env file not found at $ENV_FILE"
  echo "   Run: backend/scripts/update-api-keys.sh"
  exit 1
fi

# Check for compliance scanner API key
if grep -q "OPENAI_API_KEY_COMPLIANCE_SCANNER=" "$ENV_FILE"; then
  COMPLIANCE_KEY=$(grep "OPENAI_API_KEY_COMPLIANCE_SCANNER=" "$ENV_FILE" | cut -d '=' -f2)
  if [ -z "$COMPLIANCE_KEY" ] || [ "$COMPLIANCE_KEY" = "" ]; then
    echo "⚠️  OPENAI_API_KEY_COMPLIANCE_SCANNER is empty"
    echo "   Updating with master AI key..."
    bash "$SCRIPT_DIR/update-api-keys.sh"
  else
    echo "✅ OPENAI_API_KEY_COMPLIANCE_SCANNER is set"
  fi
else
  echo "⚠️  OPENAI_API_KEY_COMPLIANCE_SCANNER not found in .env"
  echo "   Adding it now..."
  bash "$SCRIPT_DIR/update-api-keys.sh"
fi

# Check for other required keys
echo ""
echo "Checking other AI agent keys..."
REQUIRED_KEYS=(
  "OPENAI_API_KEY"
  "OPENAI_API_KEY_MASTER_AI"
  "OPENAI_API_KEY_LEGAL_AID"
  "OPENAI_API_KEY_BOOKKEEPING"
  "OPENAI_API_KEY_TAX_MANAGEMENT"
)

for key in "${REQUIRED_KEYS[@]}"; do
  if grep -q "^${key}=" "$ENV_FILE"; then
    VALUE=$(grep "^${key}=" "$ENV_FILE" | cut -d '=' -f2)
    if [ -z "$VALUE" ] || [ "$VALUE" = "" ]; then
      echo "⚠️  $key is empty"
    else
      echo "✅ $key is set"
    fi
  else
    echo "⚠️  $key not found"
  fi
done

echo ""
echo "📋 Next steps:"
echo "1. Restart the backend service: docker-compose restart backend"
echo "2. Check backend logs: docker-compose logs -f backend"
echo "3. Test compliance scanner endpoint from admin app"






