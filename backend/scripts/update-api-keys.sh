#!/bin/bash
# Update OpenAI API keys from service-dep-docs/openAI API keys.txt

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
KEYS_FILE="$PROJECT_ROOT/service-dep-docs/openAI API keys.txt"
ENV_FILE="$PROJECT_ROOT/backend/.env"

if [ ! -f "$KEYS_FILE" ]; then
  echo "Error: API keys file not found at $KEYS_FILE"
  exit 1
fi

# Extract API keys from the file
JOB_INTERPRETATION_KEY=$(sed -n '2p' "$KEYS_FILE" | tr -d '\r\n')
IMAGE_ANALYSIS_KEY=$(sed -n '4p' "$KEYS_FILE" | tr -d '\r\n')
OCR_KEY=$(sed -n '6p' "$KEYS_FILE" | tr -d '\r\n')
BUSINESS_CARD_KEY=$(sed -n '8p' "$KEYS_FILE" | tr -d '\r\n')
VOICE_TRANSCRIPTION_KEY=$(sed -n '10p' "$KEYS_FILE" | tr -d '\r\n')
EMAIL_AI_KEY=$(sed -n '12p' "$KEYS_FILE" | tr -d '\r\n')
MASTER_AI_KEY=$(sed -n '14p' "$KEYS_FILE" | tr -d '\r\n')
# Use master-ai key as default fallback and for missing agent keys
DEFAULT_KEY="$MASTER_AI_KEY"
COMPLIANCE_SCANNER_KEY="$MASTER_AI_KEY"  # Use master key for compliance scanner
LEGAL_AID_KEY="$MASTER_AI_KEY"  # Use master key for legal aid
BOOKKEEPING_KEY="$MASTER_AI_KEY"  # Use master key for bookkeeping
TAX_MANAGEMENT_KEY="$MASTER_AI_KEY"  # Use master key for tax management

# Create or update .env file
if [ ! -f "$ENV_FILE" ]; then
  touch "$ENV_FILE"
fi

# Function to update or add env variable
update_env_var() {
  local key=$1
  local value=$2
  
  if grep -q "^${key}=" "$ENV_FILE"; then
    # Update existing variable
    if [[ "$OSTYPE" == "darwin"* ]]; then
      sed -i '' "s|^${key}=.*|${key}=${value}|" "$ENV_FILE"
    else
      sed -i "s|^${key}=.*|${key}=${value}|" "$ENV_FILE"
    fi
  else
    # Add new variable
    echo "${key}=${value}" >> "$ENV_FILE"
  fi
}

# Update all API keys
update_env_var "OPENAI_API_KEY" "$DEFAULT_KEY"
update_env_var "OPENAI_API_KEY_JOB_INTERPRETATION" "$JOB_INTERPRETATION_KEY"
update_env_var "OPENAI_API_KEY_IMAGE_ANALYSIS" "$IMAGE_ANALYSIS_KEY"
update_env_var "OPENAI_API_KEY_OCR" "$OCR_KEY"
update_env_var "OPENAI_API_KEY_BUSINESS_CARD" "$BUSINESS_CARD_KEY"
update_env_var "OPENAI_API_KEY_VOICE_TRANSCRIPTION" "$VOICE_TRANSCRIPTION_KEY"
update_env_var "OPENAI_API_KEY_EMAIL_AI" "$EMAIL_AI_KEY"
update_env_var "OPENAI_API_KEY_MASTER_AI" "$MASTER_AI_KEY"
update_env_var "OPENAI_API_KEY_COMPLIANCE_SCANNER" "$COMPLIANCE_SCANNER_KEY"
update_env_var "OPENAI_API_KEY_LEGAL_AID" "$LEGAL_AID_KEY"
update_env_var "OPENAI_API_KEY_BOOKKEEPING" "$BOOKKEEPING_KEY"
update_env_var "OPENAI_API_KEY_TAX_MANAGEMENT" "$TAX_MANAGEMENT_KEY"

echo "✅ API keys updated in $ENV_FILE"

