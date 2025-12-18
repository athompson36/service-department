/**
 * Legal Aid Page
 * AI-powered legal assistance and contract review
 */

import React, { useState } from 'react';
import apiService from '../services/apiService';
import { handleApiError } from '../services/errorHandler';
import logger from '../services/logger';
import './LegalAidPage.css';

const log = logger.withContext('LegalAidPage');

function LegalAidPage({ apiKey }) {
  const [loading, setLoading] = useState(false);
  const [contractText, setContractText] = useState('');
  const [contractReview, setContractReview] = useState(null);
  const [legalQuestion, setLegalQuestion] = useState('');
  const [legalAnswer, setLegalAnswer] = useState(null);

  const reviewContract = async () => {
    if (!contractText.trim()) {
      alert('Please enter contract text to review');
      return;
    }

    try {
      setLoading(true);
      const data = await apiService.reviewContract(contractText);
      setContractReview(data);
    } catch (error) {
      log.error('Error reviewing contract', error);
      handleApiError(error, 'Reviewing contract');
    } finally {
      setLoading(false);
    }
  };

  const answerQuestion = async () => {
    if (!legalQuestion.trim()) {
      alert('Please enter a legal question');
      return;
    }

    try {
      setLoading(true);
      const data = await apiService.answerLegalQuestion(legalQuestion);
      setLegalAnswer(data);
    } catch (error) {
      log.error('Error answering legal question', error);
      handleApiError(error, 'Answering legal question');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="legal-aid-page">
      <div className="page-header">
        <h1 className="text-heading-large">⚖️ Legal Aid</h1>
        <p className="text-secondary">AI-powered legal assistance and contract review</p>
      </div>

      <div className="legal-content">
        {/* Contract Review */}
        <div className="glass-card">
          <h2 className="text-heading">Contract Review</h2>
          <div className="form-group">
            <label>Contract Text</label>
            <textarea
              className="glass-input"
              rows={15}
              value={contractText}
              onChange={(e) => setContractText(e.target.value)}
              placeholder="Paste contract text here for AI review..."
            />
          </div>
          <button
            className="glass-button glass-button-primary"
            onClick={reviewContract}
            disabled={loading || !contractText.trim()}
          >
            {loading ? 'Reviewing...' : 'Review Contract'}
          </button>
        </div>

        {/* Contract Review Results */}
        {contractReview && (
          <div className="glass-card">
            <h2 className="text-heading">Contract Review Results</h2>
            <div className="review-section">
              <h3>Summary</h3>
              <p>{contractReview.summary}</p>
            </div>
            {contractReview.keyTerms && contractReview.keyTerms.length > 0 && (
              <div className="review-section">
                <h3>Key Terms</h3>
                <ul>
                  {contractReview.keyTerms.map((term, idx) => (
                    <li key={idx}>
                      <strong>{term.term}:</strong> {term.description} ({term.importance})
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {contractReview.risks && contractReview.risks.length > 0 && (
              <div className="review-section">
                <h3>Identified Risks</h3>
                <ul>
                  {contractReview.risks.map((risk, idx) => (
                    <li key={idx}>
                      <strong className={`risk-severity ${risk.severity}`}>{risk.severity.toUpperCase()}:</strong>{' '}
                      {risk.risk} - {risk.recommendation}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {contractReview.recommendations && contractReview.recommendations.length > 0 && (
              <div className="review-section">
                <h3>Recommendations</h3>
                <ul>
                  {contractReview.recommendations.map((rec, idx) => (
                    <li key={idx}>{rec}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="review-section">
              <h3>Overall Assessment</h3>
              <div className={`assessment-badge ${contractReview.overallAssessment}`}>
                {contractReview.overallAssessment.toUpperCase()}
              </div>
            </div>
          </div>
        )}

        {/* Legal Question */}
        <div className="glass-card">
          <h2 className="text-heading">Ask a Legal Question</h2>
          <div className="form-group">
            <label>Your Question</label>
            <textarea
              className="glass-input"
              rows={5}
              value={legalQuestion}
              onChange={(e) => setLegalQuestion(e.target.value)}
              placeholder="Ask any legal question about your business..."
            />
          </div>
          <button
            className="glass-button glass-button-primary"
            onClick={answerQuestion}
            disabled={loading || !legalQuestion.trim()}
          >
            {loading ? 'Answering...' : 'Get Answer'}
          </button>
        </div>

        {/* Legal Answer */}
        {legalAnswer && (
          <div className="glass-card">
            <h2 className="text-heading">Legal Answer</h2>
            <div className="answer-section">
              <p>{legalAnswer.answer}</p>
              {legalAnswer.requiresAttorney && (
                <div className="attorney-warning">
                  ⚠️ This question requires consultation with a licensed attorney.
                </div>
              )}
              {legalAnswer.recommendations && legalAnswer.recommendations.length > 0 && (
                <div className="recommendations">
                  <h3>Recommendations</h3>
                  <ul>
                    {legalAnswer.recommendations.map((rec, idx) => (
                      <li key={idx}>{rec}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default LegalAidPage;









