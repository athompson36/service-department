# AI-Assisted Estimating Implementation

## Overview

The AI-assisted estimating feature is **fully implemented** and integrated into the quote generation workflow. When enabled, it uses OpenAI's GPT-4o models to analyze job information, photos, and voice notes to automatically detect materials, estimate labor, and provide scope analysis.

## Implementation Status

### ✅ Fully Implemented Features

1. **AI Job Interpretation**
   - Analyzes job notes, descriptions, and voice transcripts
   - Extracts materials needed
   - Estimates labor hours
   - Identifies special requirements
   - Assesses difficulty level

2. **Image Analysis**
   - Analyzes job site photos
   - Detects materials and quantities from images
   - Extracts work scope from visual information
   - Identifies special observations

3. **Quote Generation with AI**
   - Integrated into quote generation workflow
   - Automatically adds detected materials to quote
   - Uses AI interpretation for scope and pricing
   - Stores AI interpretation in quote record

## API Endpoints

### Quote Generation
- **Endpoint**: `POST /api/v1/quotes/jobs/:id/generate-quote` (or `/api/quotes/jobs/:id/generate-quote` for backward compatibility)
- **Request Body**:
  ```json
  {
    "useAI": true,
    "photoUrls": ["url1", "url2"],
    "voiceTranscript": "optional voice note transcript",
    "quoteConfig": {
      "materialMarkupPercent": 30,
      "laborRate": 125,
      "serviceFee": 150,
      "minimumCharge": 500,
      "taxRate": 0
    }
  }
  ```
- **Response**:
  ```json
  {
    "data": {
      "id": "quote-id",
      "quoteNumber": "Q24-001",
      "status": "draft",
      "subtotal": 1000.00,
      "tax": 0.00,
      "total": 1000.00,
      "aiInterpretationJson": {
        "scope": "Full electrical panel upgrade...",
        "materials": [...],
        "laborEstimate": {...},
        "specialRequirements": [...]
      }
    },
    "interpretation": {...}
  }
  ```

## Configuration

### Required API Keys

For AI-assisted estimating to work, you need to configure these API keys in your `.env` file:

```bash
# Job Interpretation Agent (required for AI estimating)
OPENAI_API_KEY_JOB_INTERPRETATION=sk-proj-...

# Image Analysis Agent (required for photo analysis)
OPENAI_API_KEY_IMAGE_ANALYSIS=sk-proj-...
```

### Agent Configuration

The AI agents are configured in `backend/src/config/aiAgents.ts`:

- **Job Interpretation Agent**: `job-interpretation`
  - Model: `gpt-4o`
  - Context: `backend/config/ai-contexts/job-interpretation-context.txt`
  - Max Tokens: 2048
  - Temperature: 0.3

- **Image Analysis Agent**: `image-analysis`
  - Model: `gpt-4o`
  - Context: `backend/config/ai-contexts/image-analysis-context.txt`
  - Max Tokens: 2048
  - Temperature: 0.2

## Usage

### Mobile App

1. Navigate to a job
2. Tap "Generate Quote"
3. Toggle "Use AI for Material Detection" to ON
4. Optionally add job photos (if available)
5. Configure quote settings (markup, rates, etc.)
6. Tap "Generate Quote"

The AI will:
- Analyze job notes and photos
- Detect materials needed
- Estimate labor hours
- Provide scope analysis
- Automatically add materials to the quote

### Backend Service

```typescript
import { generateQuoteWithAI } from './services/quoteService';

const result = await generateQuoteWithAI(jobId, {
  useAI: true,
  photoUrls: ['https://example.com/photo1.jpg'],
  voiceTranscript: 'Customer mentioned needing new panel',
  quoteConfig: {
    materialMarkupPercent: 30,
    laborRate: 125,
    serviceFee: 150,
    minimumCharge: 500,
  }
});

// result.quote contains the generated quote
// result.interpretation contains the AI interpretation
```

## Troubleshooting

### 404 Errors

If you're getting 404 errors when generating quotes with AI:

1. **Check Route Registration**
   - Verify the route is registered in `backend/src/index.ts`
   - Route should be: `POST /api/v1/quotes/jobs/:id/generate-quote`

2. **Check API Base URL**
   - Mobile app baseURL should be `/api/v1`
   - Verify in `mobile/src/config/api.ts`

3. **Check Authentication**
   - Ensure API key is included in request headers
   - Route uses `optionalAuthenticateApiKey` middleware

### AI Not Working

If AI features aren't working:

1. **Check API Keys**
   ```bash
   # Verify keys are set
   echo $OPENAI_API_KEY_JOB_INTERPRETATION
   echo $OPENAI_API_KEY_IMAGE_ANALYSIS
   ```

2. **Check Agent Status**
   ```bash
   curl http://localhost:4000/api/v1/ai-agents/job-interpretation/status \
     -H "Authorization: Bearer YOUR_API_KEY"
   ```

3. **Check Backend Logs**
   - Look for errors in AI agent execution
   - Check if agents are enabled and configured

### Common Issues

1. **"Agent not configured" error**
   - Set the required API keys in `.env`
   - Restart the backend server

2. **"No response from AI agent" error**
   - Check API key validity
   - Verify you have credits in your OpenAI account
   - Check network connectivity

3. **AI interpretation is empty**
   - Ensure job has notes or photos
   - Check that `useAI` is set to `true`
   - Verify AI agents are enabled

## Testing

### Test Quote Generation with AI

```bash
# Generate quote with AI
curl -X POST http://localhost:4000/api/v1/quotes/jobs/JOB_ID/generate-quote \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -d '{
    "useAI": true,
    "photoUrls": [],
    "quoteConfig": {
      "materialMarkupPercent": 30,
      "laborRate": 125,
      "serviceFee": 150,
      "minimumCharge": 500
    }
  }'
```

### Verify AI Agents

```bash
# Check all agents
curl http://localhost:4000/api/v1/ai-agents \
  -H "Authorization: Bearer YOUR_API_KEY"

# Check specific agent
curl http://localhost:4000/api/v1/ai-agents/job-interpretation \
  -H "Authorization: Bearer YOUR_API_KEY"
```

## Future Enhancements

Potential improvements to AI-assisted estimating:

1. **Material Matching**
   - Match detected materials to parts database
   - Auto-populate material costs
   - Suggest alternative parts

2. **Labor Estimation**
   - More accurate labor hour estimates
   - Consider job difficulty
   - Factor in special requirements

3. **Cost Optimization**
   - Suggest cost-effective alternatives
   - Optimize material selection
   - Recommend bulk pricing

4. **Learning from History**
   - Learn from past quotes
   - Improve accuracy over time
   - Suggest based on similar jobs









