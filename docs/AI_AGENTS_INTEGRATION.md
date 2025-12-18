# AI Agents Integration Guide

This document outlines the complete integration of specialized AI agents throughout the mobile and macOS admin applications.

## AI Agents Overview

1. **Job Interpretation Agent** (`job-interpretation`)
   - Model: GPT-4o
   - Purpose: Interprets job descriptions, photos, and voice notes to extract scope, materials, and labor estimates
   - Used in: CreateJobScreen, JobDetailScreen

2. **Image Analysis Agent** (`image-analysis`)
   - Model: GPT-4o
   - Purpose: Analyzes job site photos to identify materials, quantities, work scope, and difficulty
   - Used in: PhotoUploadWithAnalysis component, JobDetailScreen, CreateJobScreen

3. **OCR Agent** (`ocr`)
   - Model: GPT-4o
   - Purpose: Extracts text from images and documents
   - Used in: Document upload screens, Invoice/Quote screens

4. **Business Card Extraction Agent** (`business-card`)
   - Model: GPT-4o
   - Purpose: Extracts structured contact information from business card images
   - Used in: CreateBillingProfileScreen

5. **Voice Transcription Agent** (`voice-transcription`)
   - Model: Whisper-1
   - Purpose: Transcribes audio recordings to text
   - Used in: VoiceRecording component, JobDetailScreen, CreateJobScreen

6. **Email AI Agent** (`email-ai`)
   - Model: GPT-4o-mini
   - Purpose: Drafts and improves email content for quotes, invoices, and customer communications
   - Used in: InvoiceDetailScreen, QuoteDetailScreen, email composition modals

## Mobile App Integration

### CreateJobScreen
- **Job Interpretation AI**: Available when notes are entered
- **Image Analysis**: Photo upload with automatic analysis
- **Voice Transcription**: Voice notes integration (via VoiceRecording component)

### JobDetailScreen
- **Job Interpretation AI**: Interpret existing job notes
- **Image Analysis**: Photo upload and analysis
- **Voice Transcription**: Voice notes for job updates

### InvoiceDetailScreen & QuoteDetailScreen
- **Email AI Agent**: 
  - Draft email with AI assistance
  - Improve existing email drafts
  - Template-based email generation with AI enhancement

### CreateBillingProfileScreen
- **Business Card Agent**: Extract contact info from business card photos

### Document Upload Screens
- **OCR Agent**: Extract text from uploaded documents/images

## Admin macOS App Integration

All AI agents are accessible through:
- **AI Agents Settings Page**: View and configure all agents
- **Dashboard**: AI agent status widgets
- **Health Monitor**: AI agent endpoint health

## Backend Endpoints

### Job Interpretation
- `POST /api/jobs/interpret`
  - Body: `{ notes?: string, imageUrls?: string[] }`
  - Returns: Job interpretation with scope, materials, labor, difficulty

### Image Analysis
- `POST /api/transcription/analyze-images`
  - Body: `{ imageUrls: string[] }`
  - Returns: Materials, observations, work scope, difficulty

### Voice Transcription
- `POST /api/transcription/transcribe`
  - Body: `FormData` with audio file
  - Returns: Transcription text

### Business Card Extraction
- `POST /api/transcription/business-card`
  - Body: `FormData` with image file
  - Returns: Structured business card data

### OCR
- `POST /api/transcription/ocr`
  - Body: `FormData` with image file
  - Returns: Extracted text

### Email AI
- `POST /api/emails/:id/draft-with-ai`
  - Body: `{ context: string, template?: string }`
  - Returns: AI-drafted email content

## Database Schema

The database schema supports AI agent usage through:
- `Job.notes` - Text field for job notes and interpretations
- `BillingProfile.ocrJson` - JSON field for OCR-extracted business card data
- `Email.bodyText` and `Email.bodyHtml` - Fields for AI-generated email content

## Configuration

All AI agents are configured in:
- `backend/src/config/aiAgents.ts` - Agent definitions
- `backend/config/ai-contexts/*.txt` - Editable context files
- Environment variables: `OPENAI_API_KEY_*` for each agent

## Usage Examples

### Job Interpretation
```typescript
import JobInterpretationAI from '../components/JobInterpretationAI';

<JobInterpretationAI
  jobNotes={formData.notes}
  jobPhotos={photoUrls}
  onInterpretationComplete={(result) => {
    // Handle interpretation result
  }}
  onMaterialsDetected={(materials) => {
    // Handle detected materials
  }}
/>
```

### Email AI
```typescript
// In email composition
const aiDraft = await emailService.draftEmailWithAI(emailId, {
  context: 'Invoice for job #24-066',
  template: 'invoice'
});
```

## Status

✅ All 6 AI agents are fully integrated
✅ Mobile app UI components created
✅ Backend endpoints implemented
✅ Admin macOS app has agent management
✅ Database schema supports all agent data









