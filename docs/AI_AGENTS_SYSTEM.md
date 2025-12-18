# AI Agents System

## Overview

The AI Agents System provides a centralized, configurable framework for managing specialized AI agents throughout the application. Each agent has its own:
- **OpenAI Model Selection** (GPT-4o, GPT-4-turbo, GPT-4o-mini, Whisper-1, etc.)
- **API Key Configuration** (shared or per-agent)
- **Editable Context Files** (scope and limitations)
- **Customizable Parameters** (temperature, max tokens, etc.)

## Specialized Agents

### 1. Job Interpretation Agent (`job-interpretation`)
- **Model**: `gpt-4o` (default)
- **Purpose**: Interprets job descriptions, photos, and voice notes to extract scope, materials, and labor estimates
- **Context File**: `backend/config/ai-contexts/job-interpretation-context.txt`
- **API Key**: `OPENAI_API_KEY_JOB_INTERPRETATION` (falls back to `OPENAI_API_KEY`)

### 2. Image Analysis Agent (`image-analysis`)
- **Model**: `gpt-4o` (default)
- **Purpose**: Analyzes job site photos to identify materials, quantities, work scope, and difficulty
- **Context File**: `backend/config/ai-contexts/image-analysis-context.txt`
- **API Key**: `OPENAI_API_KEY_IMAGE_ANALYSIS` (falls back to `OPENAI_API_KEY`)

### 3. OCR Agent (`ocr`)
- **Model**: `gpt-4o` (default)
- **Purpose**: Extracts text from images and documents using optical character recognition
- **Context File**: `backend/config/ai-contexts/ocr-context.txt`
- **API Key**: `OPENAI_API_KEY_OCR` (falls back to `OPENAI_API_KEY`)

### 4. Business Card Extraction Agent (`business-card`)
- **Model**: `gpt-4o` (default)
- **Purpose**: Extracts structured contact information from business card images
- **Context File**: `backend/config/ai-contexts/business-card-context.txt`
- **API Key**: `OPENAI_API_KEY_BUSINESS_CARD` (falls back to `OPENAI_API_KEY`)

### 5. Voice Transcription Agent (`voice-transcription`)
- **Model**: `whisper-1` (only available model)
- **Purpose**: Transcribes audio recordings to text using speech recognition
- **Context File**: `backend/config/ai-contexts/voice-transcription-context.txt`
- **API Key**: `OPENAI_API_KEY_VOICE_TRANSCRIPTION` (falls back to `OPENAI_API_KEY`)
- **Note**: Uses OpenAI Audio API directly (not chat completions)

### 6. Email AI Agent (`email-ai`)
- **Model**: `gpt-4o-mini` (default, cost-effective)
- **Purpose**: Drafts and improves email content for quotes, invoices, and customer communications
- **Context File**: `backend/config/ai-contexts/email-ai-context.txt`
- **API Key**: `OPENAI_API_KEY_EMAIL_AI` (falls back to `OPENAI_API_KEY`)

## Configuration

### Environment Variables

Set API keys in your `.env` file:

```bash
# Default OpenAI API key (used by all agents if not overridden)
OPENAI_API_KEY=sk-...

# Per-agent API keys (optional, overrides default)
OPENAI_API_KEY_JOB_INTERPRETATION=sk-...
OPENAI_API_KEY_IMAGE_ANALYSIS=sk-...
OPENAI_API_KEY_OCR=sk-...
OPENAI_API_KEY_BUSINESS_CARD=sk-...
OPENAI_API_KEY_VOICE_TRANSCRIPTION=sk-...
OPENAI_API_KEY_EMAIL_AI=sk-...
```

### Context Files

Each agent has an editable context file that defines:
- **Scope**: What the agent should do
- **Limitations**: What the agent should NOT do
- **Instructions**: How to format responses
- **Constraints**: Any specific rules or guidelines

Context files are located in: `backend/config/ai-contexts/`

**Editing Context Files:**
1. Via Mobile App: Navigate to "AI Agents Settings" (admin only)
2. Via API: `PUT /api/ai-agents/:id/context`
3. Directly: Edit files in `backend/config/ai-contexts/`

## API Endpoints

### List All Agents
```
GET /api/ai-agents
```

### Get Agent Details
```
GET /api/ai-agents/:id
```

### Get Agent Status
```
GET /api/ai-agents/:id/status
```

### Update Agent Context (Admin Only)
```
PUT /api/ai-agents/:id/context
Body: { "context": "..." }
```

### Test Agent (Admin Only)
```
POST /api/ai-agents/:id/test
Body: {
  "messages": [
    { "role": "user", "content": "..." }
  ],
  "model": "gpt-4o", // optional
  "temperature": 0.7, // optional
  "maxTokens": 2048 // optional
}
```

## Mobile App Integration

### Accessing AI Agents Settings

1. Navigate to Home screen
2. Tap "AI Agents" (admin only)
3. View all agents and their status
4. Edit context files
5. Test agents

### Features

- **Agent Status**: See which agents are configured and enabled
- **Context Editing**: Edit agent scope and limitations
- **Testing**: Test agents with sample messages
- **Model Information**: View default models and available alternatives

## Best Practices

### Model Selection

- **GPT-4o**: Best for complex reasoning, vision tasks, and accuracy
- **GPT-4-turbo**: Good balance of speed and capability
- **GPT-4o-mini**: Cost-effective for simple tasks (email drafting)
- **Whisper-1**: Only option for audio transcription

### Context Files

- **Be Specific**: Clearly define what the agent should and shouldn't do
- **Include Examples**: Show expected output format
- **Set Limitations**: Explicitly state what the agent cannot do
- **Update Regularly**: Refine context based on agent performance

### API Keys

- **Use Per-Agent Keys**: For better cost tracking and rate limit management
- **Monitor Usage**: Track API usage per agent
- **Rotate Keys**: Regularly rotate API keys for security

## Migration from Old System

The old `openaiService.ts` has been refactored to use the new agent system:

- `interpretJob()` → Uses `job-interpretation` agent
- `analyzeJobImages()` → Uses `image-analysis` agent
- `extractMaterialListFromImages()` → Uses `image-analysis` agent

The old `isOpenAIConfigured()` function is deprecated but still works for backward compatibility.

## Future Enhancements

- [ ] Per-agent model selection UI
- [ ] API usage tracking per agent
- [ ] Cost monitoring and alerts
- [ ] Agent performance metrics
- [ ] A/B testing different models
- [ ] Local LLM support (Ollama, etc.)









