# Local LLM Support

This document describes how to configure and use local LLM (Large Language Model) inference servers with the Service Department system.

## Overview

The system now supports both OpenAI and local LLM backends. Local LLMs allow you to:
- Reduce API costs (no per-token charges)
- Improve privacy (data stays on your infrastructure)
- Work offline (no internet connection required)
- Use custom models (fine-tuned for your needs)

## Supported Local LLM Servers

The system is compatible with any OpenAI-compatible API server, including:

- **Ollama** (Recommended) - Easy to install and use
- **LM Studio** - User-friendly desktop application
- **vLLM** - High-performance inference server
- **Text Generation Inference (TGI)** - Hugging Face's inference server
- **LocalAI** - OpenAI-compatible local inference

## Configuration

### Environment Variables

Add these to your `.env` file:

```bash
# Enable local LLM support
LOCAL_LLM_ENABLED=true

# Local LLM server base URL (default: http://localhost:11434 for Ollama)
LOCAL_LLM_BASE_URL=http://localhost:11434

# Optional: API key if your local LLM server requires authentication
LOCAL_LLM_API_KEY=

# Default model to use (default: llama2)
LOCAL_LLM_DEFAULT_MODEL=llama2
```

### Per-Agent Configuration

You can configure specific agents to use local LLM:

```bash
# Force a specific agent to use local LLM
LLM_PROVIDER_JOB_INTERPRETATION=local

# Force a specific agent to use OpenAI
LLM_PROVIDER_MASTER_AI=openai
```

## Provider Selection Logic

The system automatically selects the provider based on:

1. **Force Provider** - If `forceProvider` option is specified in the API call
2. **Per-Agent Config** - If `LLM_PROVIDER_{AGENT_ID}` environment variable is set
3. **Global Config** - If `LOCAL_LLM_ENABLED=true` and no OpenAI API key is provided
4. **Default** - Falls back to OpenAI if API key is available

## Setup Instructions

### Using Ollama (Recommended)

1. **Install Ollama**
   ```bash
   # macOS/Linux
   curl -fsSL https://ollama.ai/install.sh | sh
   
   # Or download from https://ollama.ai
   ```

2. **Pull a model**
   ```bash
   ollama pull llama2
   # Or other models: mistral, codellama, llama2:13b, etc.
   ```

3. **Start Ollama server** (usually runs automatically)
   ```bash
   ollama serve
   ```

4. **Configure environment**
   ```bash
   LOCAL_LLM_ENABLED=true
   LOCAL_LLM_BASE_URL=http://localhost:11434
   LOCAL_LLM_DEFAULT_MODEL=llama2
   ```

5. **Restart the backend server**

### Using LM Studio

1. **Download and install LM Studio** from https://lmstudio.ai

2. **Start the local server**
   - Open LM Studio
   - Go to "Local Server" tab
   - Click "Start Server"
   - Note the port (usually 1234)

3. **Configure environment**
   ```bash
   LOCAL_LLM_ENABLED=true
   LOCAL_LLM_BASE_URL=http://localhost:1234
   LOCAL_LLM_DEFAULT_MODEL=your-model-name
   ```

4. **Restart the backend server**

### Using vLLM

1. **Install vLLM**
   ```bash
   pip install vllm
   ```

2. **Start vLLM server**
   ```bash
   python -m vllm.entrypoints.openai.api_server \
     --model mistralai/Mistral-7B-Instruct-v0.1 \
     --port 8000
   ```

3. **Configure environment**
   ```bash
   LOCAL_LLM_ENABLED=true
   LOCAL_LLM_BASE_URL=http://localhost:8000
   LOCAL_LLM_DEFAULT_MODEL=mistralai/Mistral-7B-Instruct-v0.1
   ```

## API Usage

### Using Local LLM via API

The system automatically uses local LLM when configured. No API changes are required.

### Force Provider in API Call

You can force a specific provider in the API:

```typescript
// Force local LLM
await executeAgentTask({
  agentId: 'job-interpretation',
  messages: [...],
  forceProvider: 'local'
});

// Force OpenAI
await executeAgentTask({
  agentId: 'job-interpretation',
  messages: [...],
  forceProvider: 'openai'
});
```

## Model Compatibility

### Recommended Models

- **Llama 2** (7B, 13B, 70B) - General purpose
- **Mistral** (7B, 8x7B) - High performance
- **Code Llama** - For code-related tasks
- **Phi-2** - Small and efficient
- **Mixtral** - Mixture of experts

### Model Selection

Choose models based on:
- **Task complexity** - Larger models for complex tasks
- **Hardware** - GPU memory limits
- **Speed requirements** - Smaller models are faster
- **Quality needs** - Larger models generally better

## Performance Considerations

### Hardware Requirements

- **CPU-only**: Use smaller models (7B or less)
- **GPU (8GB)**: Can run 7B-13B models
- **GPU (16GB+)**: Can run 13B-70B models

### Optimization Tips

1. **Use quantization** - Reduces memory usage
2. **Batch requests** - More efficient processing
3. **Cache responses** - Already implemented
4. **Monitor resources** - Watch CPU/GPU usage

## Troubleshooting

### Local LLM Not Available

1. **Check server is running**
   ```bash
   curl http://localhost:11434/api/tags
   ```

2. **Check base URL** - Verify `LOCAL_LLM_BASE_URL` is correct

3. **Check firewall** - Ensure port is accessible

4. **Check logs** - Look for connection errors

### Fallback to OpenAI

If local LLM is unavailable, the system will:
1. Try to use local LLM
2. If unavailable, fall back to OpenAI (if API key is configured)
3. If neither available, return an error

### Model Not Found

1. **Verify model is installed**
   ```bash
   ollama list  # For Ollama
   ```

2. **Check model name** - Must match exactly

3. **Pull model if needed**
   ```bash
   ollama pull model-name
   ```

## Cost Comparison

### OpenAI Costs (per 1M tokens)
- GPT-4: ~$30 input, ~$60 output
- GPT-3.5 Turbo: ~$0.50 input, ~$1.50 output

### Local LLM Costs
- **Hardware**: One-time cost
- **Electricity**: Minimal for most use cases
- **API calls**: $0 (free)

## Security Considerations

1. **Network isolation** - Keep local LLM on private network
2. **Authentication** - Use `LOCAL_LLM_API_KEY` if supported
3. **Model security** - Only use trusted model sources
4. **Data privacy** - Local LLM keeps data on-premises

## Limitations

1. **Multimodal support** - Local LLMs may not support images
2. **Model quality** - May be lower than GPT-4
3. **Response time** - May be slower than cloud APIs
4. **Hardware requirements** - Needs sufficient resources

## Best Practices

1. **Start with smaller models** - Test before scaling up
2. **Monitor performance** - Track response times and quality
3. **Use caching** - Already implemented for cost savings
4. **Hybrid approach** - Use local for simple tasks, OpenAI for complex
5. **Regular updates** - Keep models and server software updated

## Support

For issues or questions:
1. Check server logs
2. Verify configuration
3. Test with curl/Postman
4. Review model documentation

