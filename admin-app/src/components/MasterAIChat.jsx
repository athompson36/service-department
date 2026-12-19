/**
 * Master AI Chat Component
 * Translucent, draggable floating chat button with popup window
 */

import React, { useState, useRef, useEffect } from 'react';
import apiService from '../services/apiService';
import logger from '../services/logger';
import './MasterAIChat.css';

const log = logger.withContext('MasterAIChat');

function MasterAIChat({ apiKey }) {
  const [visible, setVisible] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: '1',
      role: 'assistant',
      content: 'Hello! I\'m your Master AI Assistant. I can help you with tasks, answer questions, and coordinate with specialized agents. How can I help you today?',
      timestamp: new Date(),
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [buttonPosition, setButtonPosition] = useState({ x: window.innerWidth - 80, y: window.innerHeight - 200 });
  const [chatPosition, setChatPosition] = useState({ x: window.innerWidth - 360, y: 100 });
  const [isDraggingButton, setIsDraggingButton] = useState(false);
  const [isDraggingChat, setIsDraggingChat] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const buttonRef = useRef(null);
  const chatRef = useRef(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (apiKey) {
      apiService.setApiKey(apiKey);
    }
    loadPositions();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [apiKey]);

  useEffect(() => {
    if (visible) {
      saveChatPosition();
    } else {
      saveButtonPosition();
    }
  }, [visible, chatPosition, buttonPosition]);

  useEffect(() => {
    if (visible) {
      scrollToBottom();
    }
  }, [messages, visible]);

  const handleResize = () => {
    // Keep button and chat within bounds
    setButtonPosition(prev => ({
      x: Math.min(prev.x, window.innerWidth - 60),
      y: Math.min(prev.y, window.innerHeight - 60),
    }));
    setChatPosition(prev => ({
      x: Math.min(prev.x, window.innerWidth - 320),
      y: Math.min(prev.y, window.innerHeight - 400),
    }));
  };

  const loadPositions = () => {
    try {
      const savedButton = localStorage.getItem('master_ai_button_position');
      const savedChat = localStorage.getItem('master_ai_chat_position');
      
      if (savedButton) {
        const pos = JSON.parse(savedButton);
        setButtonPosition(pos);
      }
      
      if (savedChat) {
        const pos = JSON.parse(savedChat);
        setChatPosition(pos);
      }
    } catch (error) {
      log.error('Error loading positions', error);
    }
  };

  const saveButtonPosition = () => {
    try {
      localStorage.setItem('master_ai_button_position', JSON.stringify(buttonPosition));
    } catch (error) {
      log.error('Error saving button position', error);
    }
  };

  const saveChatPosition = () => {
    try {
      localStorage.setItem('master_ai_chat_position', JSON.stringify(chatPosition));
    } catch (error) {
      log.error('Error saving chat position', error);
    }
  };

  const handleButtonMouseDown = (e) => {
    if (e.target.closest('.master-ai-button')) {
      setIsDraggingButton(true);
      setDragStart({
        x: e.clientX - buttonPosition.x,
        y: e.clientY - buttonPosition.y,
      });
      e.preventDefault();
    }
  };

  const handleButtonMouseMove = (e) => {
    if (isDraggingButton) {
      const newX = Math.max(0, Math.min(window.innerWidth - 60, e.clientX - dragStart.x));
      const newY = Math.max(0, Math.min(window.innerHeight - 60, e.clientY - dragStart.y));
      setButtonPosition({ x: newX, y: newY });
    }
  };

  const handleButtonMouseUp = () => {
    setIsDraggingButton(false);
  };

  const handleChatMouseDown = (e) => {
    // Only allow dragging from header
    if (e.target.closest('.chat-header')) {
      setIsDraggingChat(true);
      setDragStart({
        x: e.clientX - chatPosition.x,
        y: e.clientY - chatPosition.y,
      });
      e.preventDefault();
    }
  };

  const handleChatMouseMove = (e) => {
    if (isDraggingChat) {
      const newX = Math.max(0, Math.min(window.innerWidth - 320, e.clientX - dragStart.x));
      const newY = Math.max(0, Math.min(window.innerHeight - 400, e.clientY - dragStart.y));
      setChatPosition({ x: newX, y: newY });
    }
  };

  const handleChatMouseUp = () => {
    setIsDraggingChat(false);
  };

  useEffect(() => {
    if (isDraggingButton || isDraggingChat) {
      document.addEventListener('mousemove', isDraggingButton ? handleButtonMouseMove : handleChatMouseMove);
      document.addEventListener('mouseup', isDraggingButton ? handleButtonMouseUp : handleChatMouseUp);
      return () => {
        document.removeEventListener('mousemove', isDraggingButton ? handleButtonMouseMove : handleChatMouseMove);
        document.removeEventListener('mouseup', isDraggingButton ? handleButtonMouseUp : handleChatMouseUp);
      };
    }
  }, [isDraggingButton, isDraggingChat]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const sendMessage = async () => {
    if (!inputText.trim() || sending) return;

    const userMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: inputText.trim(),
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setSending(true);

    try {
      // Create streaming assistant message
      const assistantMessageId = (Date.now() + 1).toString();
      const assistantMessage = {
        id: assistantMessageId,
        role: 'assistant',
        content: '',
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, assistantMessage]);

      // Use streaming endpoint
      await apiService.chatWithMasterAIStream(
        [
          ...messages.map(m => ({ role: m.role, content: m.content })),
          { role: 'user', content: userMessage.content },
        ],
        [],
        // onChunk
        (chunk, fullResponse) => {
          setMessages(prev => prev.map(msg => 
            msg.id === assistantMessageId 
              ? { ...msg, content: fullResponse }
              : msg
          ));
          scrollToBottom();
        },
        // onComplete
        (fullResponse, commands) => {
          setMessages(prev => prev.map(msg => 
            msg.id === assistantMessageId 
              ? { ...msg, content: fullResponse }
              : msg
          ));

          // Execute agent commands if any (with streaming)
          if (commands && commands.length > 0) {
            commands.forEach((command) => {
              const commandMessageId = (Date.now() + Math.random()).toString();
              const commandMessage = {
                id: commandMessageId,
                role: 'assistant',
                content: `[${command.agentId}]: `,
                timestamp: new Date(),
              };
              setMessages(prev => [...prev, commandMessage]);

              // Stream command execution
              apiService.executeMasterAICommandStream(
                command.agentId,
                command.task,
                // onChunk
                (chunk, fullResult) => {
                  setMessages(prev => prev.map(msg => 
                    msg.id === commandMessageId 
                      ? { ...msg, content: `[${command.agentId}]: ${fullResult}` }
                      : msg
                  ));
                  scrollToBottom();
                },
                // onComplete
                (fullResult) => {
                  setMessages(prev => prev.map(msg => 
                    msg.id === commandMessageId 
                      ? { ...msg, content: `[${command.agentId}]: ${fullResult}` }
                      : msg
                  ));
                  scrollToBottom();
                },
                // onError
                (error) => {
                  log.error('Error executing agent command', error);
                  setMessages(prev => prev.map(msg => 
                    msg.id === commandMessageId 
                      ? { ...msg, content: `[${command.agentId}]: Error - ${error.message || 'Failed to execute'}` }
                      : msg
                  ));
                }
              );
            });
          }
        },
        // onError
        (error) => {
          log.error('Error sending message', error);
          setMessages(prev => prev.map(msg => 
            msg.id === assistantMessageId 
              ? { ...msg, content: `Sorry, I encountered an error: ${error.message || 'Unknown error'}` }
              : msg
          ));
        }
      );
    } catch (error) {
      log.error('Error sending message', error);
      const errorMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `Sorry, I encountered an error: ${error.response?.data?.error?.message || error.message || 'Unknown error'}`,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setSending(false);
      scrollToBottom();
    }
  };

  return (
    <>
      {/* Floating Chat Button */}
      <div
        ref={buttonRef}
        className="master-ai-button-container"
        style={{
          left: `${buttonPosition.x}px`,
          top: `${buttonPosition.y}px`,
        }}
        onMouseDown={handleButtonMouseDown}
      >
        <button
          type="button"
          className="master-ai-button"
          data-testid="master-ai-toggle"
          aria-label="Open Master AI Assistant"
          onClick={() => setVisible(true)}
        >
          🤖
        </button>
      </div>

      {/* Chat Window */}
      {visible && (
        <div className="master-ai-overlay" onClick={() => setVisible(false)}>
          <div
            ref={chatRef}
            className="master-ai-chat-window"
            role="dialog"
            aria-modal="true"
            aria-label="Master AI Assistant"
            data-testid="master-ai-window"
            style={{
              left: `${chatPosition.x}px`,
              top: `${chatPosition.y}px`,
            }}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={handleChatMouseDown}
          >
            {/* Chat Header */}
            <div className="chat-header">
              <div className="header-content">
                <span className="header-icon" aria-hidden="true">🤖</span>
                <span className="header-title">Master AI</span>
              </div>
              <button
                type="button"
                className="close-button"
                data-testid="master-ai-close"
                aria-label="Close"
                onClick={() => setVisible(false)}
              >
                ✕
              </button>
            </div>

            {/* Messages */}
            <div className="messages-container" data-testid="master-ai-messages">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`message ${message.role === 'user' ? 'user-message' : 'assistant-message'}`}
                >
                  <div className="message-text">{message.content}</div>
                </div>
              ))}
              {sending && (
                <div className="message assistant-message">
                  <div className="loading-indicator">Thinking...</div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="input-container">
              <textarea
                className="chat-input"
                data-testid="master-ai-input"
                aria-label="Ask Master AI"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Ask me anything..."
                rows={1}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                disabled={sending}
              />
              <button
                type="button"
                className="send-button"
                data-testid="master-ai-send"
                onClick={sendMessage}
                disabled={!inputText.trim() || sending}
              >
                Send
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default MasterAIChat;

