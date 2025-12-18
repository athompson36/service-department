# AI Agents Configuration Guide

## Overview

All 6 AI agents have been configured with dedicated OpenAI API keys. The API keys are stored in the server's `.env` file and need to be loaded into the Docker container.

## Configured Agents

1. **Job Interpretation Agent** (`job-interpretation`)
   - Model: GPT-4o
   - API Key: `OPENAI_API_KEY_JOB_INTERPRETATION`
   - Purpose: Interprets job descriptions, photos, and voice notes

2. **Image Analysis Agent** (`image-analysis`)
   - Model: GPT-4o
   - API Key: `OPENAI_API_KEY_IMAGE_ANALYSIS`
   - Purpose: Analyzes job site photos for materials and work scope

3. **OCR Agent** (`ocr`)
   - Model: GPT-4o
   - API Key: `OPENAI_API_KEY_OCR`
   - Purpose: Extracts text from images and documents

4. **Business Card Extraction Agent** (`business-card`)
   - Model: GPT-4o
   - API Key: `OPENAI_API_KEY_BUSINESS_CARD`
   - Purpose: Extracts contact information from business cards

5. **Voice Transcription Agent** (`voice-transcription`)
   - Model: Whisper-1
   - API Key: `OPENAI_API_KEY_VOICE_TRANSCRIPTION`
   - Purpose: Transcribes audio recordings to text

6. **Email AI Agent** (`email-ai`)
   - Model: GPT-4o-mini
   - API Key: `OPENAI_API_KEY_EMAIL_AI`
   - Purpose: Drafts and improves email content

## API Keys Location

The API keys are stored in:
- **Server**: `~/Documents/fs-tech/service-department/.env`
- **Local**: `service-dep-docs/openAI API keys.txt`

## Configuration Status

The API keys have been added to the server's `.env` file. To complete the configuration:

### Option 1: Use env_file in docker-compose.yml (Recommended)

Add to `docker-compose.yml` under the `backend` service:

```yaml
backend:
  env_file:
    - .env
  # ... rest of config
```

Then restart:
```bash
docker-compose restart backend
```

### Option 2: Add to docker-compose.yml environment section

Add the API keys directly to the `environment:` section in `docker-compose.yml`:

```yaml
backend:
  environment:
    # ... existing vars
    OPENAI_API_KEY_JOB_INTERPRETATION: sk-proj-...
    OPENAI_API_KEY_IMAGE_ANALYSIS: sk-proj-...
    OPENAI_API_KEY_OCR: sk-proj-...
    OPENAI_API_KEY_BUSINESS_CARD: sk-proj-...
    OPENAI_API_KEY_VOICE_TRANSCRIPTION: sk-proj-...
    OPENAI_API_KEY_EMAIL_AI: sk-proj-...
```

### Option 3: Export in container startup

Modify the backend Dockerfile or startup script to source the .env file.

## Verification

After configuration, verify the agents are working:

```bash
# Check agent status
curl -X GET 'http://192.168.4.100:4000/api/v1/ai-agents' \
  -H 'Authorization: Bearer YOUR_API_KEY'

# Test an agent
curl -X POST 'http://192.168.4.100:4000/api/v1/ai-agents/job-interpretation/test' \
  -H 'Authorization: Bearer YOUR_API_KEY' \
  -H 'Content-Type: application/json' \
  -d '{"messages": [{"role": "user", "content": "Test message"}]}'
```

## Next Steps

1. Fix Docker Compose configuration to load environment variables
2. Restart backend container
3. Verify all 6 agents show as "configured: true"
4. Test each agent functionality
5. Update mobile app to show configured status

## Troubleshooting

If agents show as "not configured":
1. Check that environment variables are set in the container: `docker-compose exec backend printenv | grep OPENAI`
2. Verify the .env file exists and has the correct keys
3. Ensure docker-compose.yml has `env_file: - .env` or the keys in `environment:` section
4. Restart the backend: `docker-compose restart backend`









