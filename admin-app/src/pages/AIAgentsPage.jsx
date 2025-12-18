/**
 * AI Agents Page
 * View and manage all AI agents in the admin dashboard
 */

import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import { handleApiError } from '../services/errorHandler';
import logger from '../services/logger';
import './AIAgentsPage.css';

const log = logger.withContext('AIAgentsPage');

function AIAgentsPage({ apiKey }) {
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedAgent, setSelectedAgent] = useState(null);

  useEffect(() => {
    apiService.setApiKey(apiKey);
    loadAgents();
  }, [apiKey]);

  const loadAgents = async () => {
    try {
      const data = await apiService.getAIAgents();
      setAgents(data || []);
      setLoading(false);
    } catch (error) {
      log.error('Error loading AI agents', error);
      handleApiError(error, 'Loading AI agents');
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="page-loading">Loading AI agents...</div>;
  }

  return (
    <div className="ai-agents-page">
      <div className="page-header">
        <h1>AI Agents</h1>
        <p className="page-subtitle">Manage and monitor specialized AI agents</p>
      </div>

      <div className="agents-grid">
        {agents.map((agent) => (
          <div
            key={agent.id}
            className={`agent-card ${agent.enabled ? 'enabled' : 'disabled'} ${agent.configured ? 'configured' : 'not-configured'}`}
            onClick={() => setSelectedAgent(agent)}
          >
            <div className="agent-header">
              <div className="agent-icon">{getAgentIcon(agent.id)}</div>
              <div className="agent-status">
                {agent.enabled && (
                  <span className="status-badge status-enabled">Enabled</span>
                )}
                {agent.configured && (
                  <span className="status-badge status-configured">Configured</span>
                )}
              </div>
            </div>
            <h3 className="agent-name">{agent.name}</h3>
            <p className="agent-description">{agent.description}</p>
            <div className="agent-details">
              <div className="agent-detail">
                <span className="detail-label">Model:</span>
                <span className="detail-value">{agent.defaultModel}</span>
              </div>
              <div className="agent-detail">
                <span className="detail-label">Status:</span>
                <span className={`detail-value ${agent.enabled ? 'enabled' : 'disabled'}`}>
                  {agent.enabled ? 'Active' : 'Inactive'}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {selectedAgent && (
        <div className="modal-overlay" onClick={() => setSelectedAgent(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{selectedAgent.name}</h2>
              <button onClick={() => setSelectedAgent(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="detail-section">
                <h3>Description</h3>
                <p>{selectedAgent.description}</p>
              </div>
              <div className="detail-section">
                <h3>Configuration</h3>
                <p><strong>Model:</strong> {selectedAgent.defaultModel}</p>
                <p><strong>Available Models:</strong> {selectedAgent.availableModels.join(', ')}</p>
                {selectedAgent.maxTokens && (
                  <p><strong>Max Tokens:</strong> {selectedAgent.maxTokens}</p>
                )}
                {selectedAgent.temperature !== undefined && (
                  <p><strong>Temperature:</strong> {selectedAgent.temperature}</p>
                )}
              </div>
              <div className="detail-section">
                <h3>Status</h3>
                <p><strong>Enabled:</strong> {selectedAgent.enabled ? 'Yes' : 'No'}</p>
                <p><strong>Configured:</strong> {selectedAgent.configured ? 'Yes' : 'No'}</p>
                <p><strong>Context Loaded:</strong> {selectedAgent.contextLoaded ? 'Yes' : 'No'}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function getAgentIcon(agentId) {
  const icons = {
    'job-interpretation': '🔍',
    'image-analysis': '📸',
    'ocr': '📄',
    'business-card': '💼',
    'voice-transcription': '🎤',
    'email-ai': '✉️',
  };
  return icons[agentId] || '🤖';
}

export default AIAgentsPage;









