/**
 * Master AI Chat Component
 * Translucent, draggable floating chat button with popup window
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  ScrollView,
  Animated,
  PanResponder,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import apiClient from '../config/api';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export default function MasterAIChat() {
  const [visible, setVisible] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: 'Hello! I\'m your Master AI Assistant. I can help you with tasks, answer questions, and coordinate with specialized agents. How can I help you today?',
      timestamp: new Date(),
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [buttonPosition, setButtonPosition] = useState({ x: SCREEN_WIDTH - 80, y: SCREEN_HEIGHT - 200 });
  const [chatPosition, setChatPosition] = useState({ x: SCREEN_WIDTH - 360, y: 100 });
  const pan = useRef(new Animated.ValueXY({ x: buttonPosition.x, y: buttonPosition.y })).current;
  const chatPan = useRef(new Animated.ValueXY({ x: chatPosition.x, y: chatPosition.y })).current;
  const scrollViewRef = useRef<ScrollView>(null);

  // Load saved positions
  useEffect(() => {
    loadPositions();
  }, []);

  // Save positions when they change
  useEffect(() => {
    if (visible) {
      saveChatPosition();
    } else {
      saveButtonPosition();
    }
  }, [visible, chatPosition, buttonPosition]);

  const loadPositions = async () => {
    try {
      const savedButton = await AsyncStorage.getItem('master_ai_button_position');
      const savedChat = await AsyncStorage.getItem('master_ai_chat_position');
      
      if (savedButton) {
        const pos = JSON.parse(savedButton);
        setButtonPosition(pos);
        pan.setValue({ x: pos.x, y: pos.y });
      }
      
      if (savedChat) {
        const pos = JSON.parse(savedChat);
        setChatPosition(pos);
        chatPan.setValue({ x: pos.x, y: pos.y });
      }
    } catch (error) {
      console.error('Error loading positions:', error);
    }
  };

  const saveButtonPosition = async () => {
    try {
      await AsyncStorage.setItem('master_ai_button_position', JSON.stringify(buttonPosition));
    } catch (error) {
      console.error('Error saving button position:', error);
    }
  };

  const saveChatPosition = async () => {
    try {
      await AsyncStorage.setItem('master_ai_chat_position', JSON.stringify(chatPosition));
    } catch (error) {
      console.error('Error saving chat position:', error);
    }
  };

  // Pan responder for button
  const buttonPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        pan.setOffset({
          x: (pan.x as any)._value,
          y: (pan.y as any)._value,
        });
      },
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
      onPanResponderRelease: (e, gesture) => {
        pan.flattenOffset();
        const newX = Math.max(0, Math.min(SCREEN_WIDTH - 60, buttonPosition.x + gesture.dx));
        const newY = Math.max(0, Math.min(SCREEN_HEIGHT - 60, buttonPosition.y + gesture.dy));
        setButtonPosition({ x: newX, y: newY });
      },
    })
  ).current;

  // Pan responder for chat window
  const chatPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: (evt, gestureState) => {
        // Only allow dragging from the header area
        return gestureState.y0 < 50;
      },
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        return gestureState.y0 < 50 && (Math.abs(gestureState.dx) > 5 || Math.abs(gestureState.dy) > 5);
      },
      onPanResponderGrant: () => {
        chatPan.setOffset({
          x: (chatPan.x as any)._value,
          y: (chatPan.y as any)._value,
        });
      },
      onPanResponderMove: Animated.event([null, { dx: chatPan.x, dy: chatPan.y }], { useNativeDriver: false }),
      onPanResponderRelease: (e, gesture) => {
        chatPan.flattenOffset();
        const newX = Math.max(0, Math.min(SCREEN_WIDTH - 320, chatPosition.x + gesture.dx));
        const newY = Math.max(0, Math.min(SCREEN_HEIGHT - 400, chatPosition.y + gesture.dy));
        setChatPosition({ x: newX, y: newY });
      },
    })
  ).current;

  const sendMessage = async () => {
    if (!inputText.trim() || sending) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: inputText.trim(),
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setSending(true);

    try {
      const apiKey = await AsyncStorage.getItem('apiKey');
      if (!apiKey) {
        throw new Error('No API key found');
      }

      // Create streaming assistant message
      const assistantMessageId = (Date.now() + 1).toString();
      const assistantMessage: Message = {
        id: assistantMessageId,
        role: 'assistant',
        content: '',
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, assistantMessage]);

      // Use streaming endpoint
      const baseURL = await (async () => {
        const { getApiBaseUrl } = await import('../services/connectionService');
        return await getApiBaseUrl();
      })();

      const response = await fetch(`${baseURL}/master-ai/chat/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
        },
        body: JSON.stringify({
          messages: [
            ...messages.map(m => ({ role: m.role, content: m.content })),
            { role: 'user', content: userMessage.content },
          ],
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullResponse = '';
      let commands: any[] = [];

      if (!reader) {
        throw new Error('Response body is not readable');
      }

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));
              
              if (data.type === 'chunk') {
                fullResponse += data.content;
                // Update the assistant message with streaming content
                setMessages(prev => prev.map(msg => 
                  msg.id === assistantMessageId 
                    ? { ...msg, content: fullResponse }
                    : msg
                ));
                // Auto-scroll to bottom
                setTimeout(() => {
                  scrollViewRef.current?.scrollToEnd({ animated: true });
                }, 50);
              } else if (data.type === 'complete') {
                fullResponse = data.response || fullResponse;
                commands = data.commands || [];
                
                // Final update
                setMessages(prev => prev.map(msg => 
                  msg.id === assistantMessageId 
                    ? { ...msg, content: fullResponse }
                    : msg
                ));
              } else if (data.type === 'error') {
                throw new Error(data.message);
              }
            } catch (parseError) {
              console.error('Error parsing SSE data:', parseError);
            }
          }
        }
      }

      // Execute agent commands if any (with streaming)
      if (commands && commands.length > 0) {
        for (const command of commands) {
          try {
            const commandMessageId = (Date.now() + Math.random()).toString();
            const commandMessage: Message = {
              id: commandMessageId,
              role: 'assistant',
              content: `[${command.agentId}]: `,
              timestamp: new Date(),
            };
            setMessages(prev => [...prev, commandMessage]);

            // Stream command execution
            const commandResponse = await fetch(`${baseURL}/master-ai/execute-command/stream`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-api-key': apiKey,
              },
              body: JSON.stringify({
                agentId: command.agentId,
                task: command.task,
              }),
            });

            if (!commandResponse.ok) {
              throw new Error(`HTTP error! status: ${commandResponse.status}`);
            }

            const commandReader = commandResponse.body?.getReader();
            if (!commandReader) continue;

            let commandBuffer = '';
            let commandResult = '';

            while (true) {
              const { done, value } = await commandReader.read();
              if (done) break;

              commandBuffer += decoder.decode(value, { stream: true });
              const lines = commandBuffer.split('\n\n');
              commandBuffer = lines.pop() || '';

              for (const line of lines) {
                if (line.startsWith('data: ')) {
                  try {
                    const data = JSON.parse(line.slice(6));
                    
                    if (data.type === 'chunk') {
                      commandResult += data.content;
                      setMessages(prev => prev.map(msg => 
                        msg.id === commandMessageId 
                          ? { ...msg, content: `[${command.agentId}]: ${commandResult}` }
                          : msg
                      ));
                      setTimeout(() => {
                        scrollViewRef.current?.scrollToEnd({ animated: true });
                      }, 50);
                    } else if (data.type === 'complete') {
                      commandResult = data.result || commandResult;
                      setMessages(prev => prev.map(msg => 
                        msg.id === commandMessageId 
                          ? { ...msg, content: `[${command.agentId}]: ${commandResult}` }
                          : msg
                      ));
                    }
                  } catch (parseError) {
                    console.error('Error parsing command SSE data:', parseError);
                  }
                }
              }
            }
          } catch (error) {
            console.error('Error executing agent command:', error);
            setMessages(prev => prev.map(msg => 
              msg.id === commandMessageId 
                ? { ...msg, content: `[${command.agentId}]: Error - ${(error as any).message || 'Failed to execute'}` }
                : msg
            ));
          }
        }
      }
    } catch (error: any) {
      console.error('Error sending message:', error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `Sorry, I encountered an error: ${error.response?.data?.error?.message || error.message || 'Unknown error'}`,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setSending(false);
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  };

  return (
    <>
      {/* Floating Chat Button */}
      <Animated.View
        style={[
          styles.floatingButton,
          {
            transform: [{ translateX: pan.x }, { translateY: pan.y }],
          },
        ]}
        {...buttonPanResponder.panHandlers}
      >
        <TouchableOpacity
          style={styles.buttonTouchable}
          onPress={() => setVisible(true)}
          activeOpacity={0.8}
        >
          <Text style={styles.buttonIcon}>🤖</Text>
        </TouchableOpacity>
      </Animated.View>

      {/* Chat Modal */}
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={() => setVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setVisible(false)}
          />
          <Animated.View
            style={[
              styles.chatWindow,
              {
                transform: [{ translateX: chatPan.x }, { translateY: chatPan.y }],
              },
            ]}
            {...chatPanResponder.panHandlers}
          >
            {/* Chat Header */}
            <View style={styles.chatHeader}>
              <View style={styles.headerContent}>
                <Text style={styles.headerIcon}>🤖</Text>
                <Text style={styles.headerTitle}>Master AI</Text>
              </View>
              <TouchableOpacity
                onPress={() => setVisible(false)}
                style={styles.closeButton}
              >
                <Text style={styles.closeButtonText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Messages */}
            <ScrollView
              ref={scrollViewRef}
              style={styles.messagesContainer}
              contentContainerStyle={styles.messagesContent}
            >
              {messages.map((message) => (
                <View
                  key={message.id}
                  style={[
                    styles.message,
                    message.role === 'user' ? styles.userMessage : styles.assistantMessage,
                  ]}
                >
                  <Text style={styles.messageText}>{message.content}</Text>
                </View>
              ))}
              {sending && (
                <View style={[styles.message, styles.assistantMessage]}>
                  <ActivityIndicator size="small" color="#007AFF" />
                </View>
              )}
            </ScrollView>

            {/* Input */}
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                value={inputText}
                onChangeText={setInputText}
                placeholder="Ask me anything..."
                placeholderTextColor="#888"
                multiline
                onSubmitEditing={sendMessage}
                returnKeyType="send"
                editable={!sending}
              />
              <TouchableOpacity
                style={[styles.sendButton, (!inputText.trim() || sending) && styles.sendButtonDisabled]}
                onPress={sendMessage}
                disabled={!inputText.trim() || sending}
              >
                <Text style={styles.sendButtonText}>Send</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  floatingButton: {
    position: 'absolute',
    width: 60,
    height: 60,
    zIndex: 9999,
  },
  buttonTouchable: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(0, 122, 255, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  buttonIcon: {
    fontSize: 28,
  },
  modalContainer: {
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  chatWindow: {
    position: 'absolute',
    width: 320,
    height: 500,
    backgroundColor: 'rgba(26, 26, 26, 0.95)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 16,
  },
  chatHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: 'rgba(0, 122, 255, 0.2)',
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerIcon: {
    fontSize: 20,
    marginRight: 8,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  closeButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    padding: 16,
  },
  message: {
    maxWidth: '80%',
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  userMessage: {
    alignSelf: 'flex-end',
    backgroundColor: 'rgba(0, 122, 255, 0.3)',
  },
  assistantMessage: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  messageText: {
    color: '#fff',
    fontSize: 14,
    lineHeight: 20,
  },
  inputContainer: {
    flexDirection: 'row',
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  input: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    color: '#fff',
    fontSize: 14,
    maxHeight: 100,
  },
  sendButton: {
    marginLeft: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#007AFF',
    borderRadius: 20,
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
  sendButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
});

