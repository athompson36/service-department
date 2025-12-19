/**
 * Master AI Chat Component
 * Enhanced with conversation history, context persistence, and improved UI/UX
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
  FlatList,
  Alert,
} from 'react-native';
import { Audio } from 'expo-av';
import apiClient from '../config/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { masterAIService, Conversation, ConversationDetail } from '../services/masterAIService';
import { transcriptionService } from '../services/transcriptionService';

const getScreenDimensions = () => {
  const { width, height } = Dimensions.get('window');
  return {
    width: width || 375,
    height: height || 667,
  };
};

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = getScreenDimensions();

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export default function MasterAIChat() {
  const [visible, setVisible] = useState(false);
  const [showConversations, setShowConversations] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversation, setCurrentConversation] = useState<ConversationDetail | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const durationInterval = useRef<NodeJS.Timeout | null>(null);
  const [buttonPosition, setButtonPosition] = useState({ 
    x: Math.max(0, SCREEN_WIDTH - 80), 
    y: Math.max(0, SCREEN_HEIGHT - 200) 
  });
  const [chatPosition, setChatPosition] = useState({ 
    x: Math.max(0, SCREEN_WIDTH - 360), 
    y: Math.max(0, 100) 
  });
  const pan = useRef(new Animated.ValueXY({ 
    x: Math.max(0, SCREEN_WIDTH - 80), 
    y: Math.max(0, SCREEN_HEIGHT - 200) 
  })).current;
  const chatPan = useRef(new Animated.ValueXY({ 
    x: Math.max(0, SCREEN_WIDTH - 360), 
    y: Math.max(0, 100) 
  })).current;
  const scrollViewRef = useRef<ScrollView>(null);

  // Generate or retrieve session ID
  useEffect(() => {
    const initSession = async () => {
      let session = await AsyncStorage.getItem('master_ai_session_id');
      if (!session) {
        session = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        await AsyncStorage.setItem('master_ai_session_id', session);
      }
      setSessionId(session);
    };
    initSession();
  }, []);

  // Load conversations when modal opens
  useEffect(() => {
    if (visible && sessionId) {
      loadConversations();
    }
  }, [visible, sessionId]);

  // Load current conversation messages when conversationId changes
  useEffect(() => {
    if (conversationId) {
      loadConversation(conversationId);
    } else {
      // Reset to welcome message
      setMessages([{
        id: '1',
        role: 'assistant',
        content: 'Hello! I\'m your Master AI Assistant. I can help you with tasks, answer questions, and coordinate with specialized agents. How can I help you today?',
        timestamp: new Date(),
      }]);
    }
  }, [conversationId]);

  // Request audio permissions on mount
  useEffect(() => {
    requestAudioPermissions();
    return () => {
      if (durationInterval.current) {
        clearInterval(durationInterval.current);
      }
      stopVoiceRecording();
    };
  }, []);

  const requestAudioPermissions = async () => {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      setHasPermission(status === 'granted');
    } catch (error) {
      console.error('Error requesting audio permissions:', error);
      setHasPermission(false);
    }
  };

  const startVoiceRecording = async () => {
    if (!hasPermission) {
      await requestAudioPermissions();
      if (!hasPermission) {
        Alert.alert('Permission Required', 'Please grant microphone permission to use voice input.');
        return;
      }
    }

    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording: newRecording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );

      setRecording(newRecording);
      setIsRecording(true);
      setRecordingDuration(0);

      // Start duration timer
      durationInterval.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
    } catch (error: any) {
      console.error('Failed to start recording:', error);
      Alert.alert('Error', 'Failed to start recording. Please try again.');
    }
  };

  const stopVoiceRecording = async () => {
    if (!recording) return;

    try {
      setIsRecording(false);
      if (durationInterval.current) {
        clearInterval(durationInterval.current);
        durationInterval.current = null;
      }

      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      
      if (uri) {
        setIsTranscribing(true);
        try {
          const result = await transcriptionService.transcribeAudio(uri, {
            language: 'en-US',
          });

          if (result.text && result.text.trim().length > 0) {
            setInputText(result.text.trim());
            // Optionally auto-send after transcription
            // sendMessage();
          } else {
            Alert.alert('Transcription Error', 'No text was transcribed. Please try again.');
          }
        } catch (error: any) {
          console.error('Transcription error:', error);
          Alert.alert('Transcription Error', error.message || 'Failed to transcribe audio. Please try again.');
        } finally {
          setIsTranscribing(false);
        }
      }

      setRecording(null);
      setRecordingDuration(0);
    } catch (error: any) {
      console.error('Failed to stop recording:', error);
      Alert.alert('Error', 'Failed to stop recording.');
    }
  };

  const loadConversations = async () => {
    setLoadingConversations(true);
    try {
      const convos = await masterAIService.getConversations({ sessionId: sessionId || undefined });
      setConversations(convos);
    } catch (error) {
      console.error('Error loading conversations:', error);
    } finally {
      setLoadingConversations(false);
    }
  };

  const loadConversation = async (id: string) => {
    try {
      const conversation = await masterAIService.getConversation(id);
      setCurrentConversation(conversation);
      setMessages(conversation.messages.map(msg => ({
        id: msg.id,
        role: msg.role,
        content: msg.content,
        timestamp: new Date(msg.timestamp),
      })));
    } catch (error) {
      console.error('Error loading conversation:', error);
      Alert.alert('Error', 'Failed to load conversation');
    }
  };

  const createNewConversation = async () => {
    try {
      const conversation = await masterAIService.createConversation({ sessionId: sessionId || undefined });
      setConversationId(conversation.id);
      setCurrentConversation(null);
      setMessages([{
        id: '1',
        role: 'assistant',
        content: 'Hello! I\'m your Master AI Assistant. How can I help you today?',
        timestamp: new Date(),
      }]);
      setShowConversations(false);
      await loadConversations();
    } catch (error) {
      console.error('Error creating conversation:', error);
      Alert.alert('Error', 'Failed to create new conversation');
    }
  };

  const selectConversation = async (conversation: Conversation) => {
    setConversationId(conversation.id);
    setShowConversations(false);
    await loadConversation(conversation.id);
  };

  const deleteConversation = async (id: string) => {
    Alert.alert(
      'Delete Conversation',
      'Are you sure you want to delete this conversation?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await masterAIService.deleteConversation(id);
              if (conversationId === id) {
                setConversationId(null);
                setCurrentConversation(null);
                setMessages([{
                  id: '1',
                  role: 'assistant',
                  content: 'Hello! I\'m your Master AI Assistant. How can I help you today?',
                  timestamp: new Date(),
                }]);
              }
              await loadConversations();
            } catch (error) {
              console.error('Error deleting conversation:', error);
              Alert.alert('Error', 'Failed to delete conversation');
            }
          },
        },
      ]
    );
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

  useEffect(() => {
    loadPositions();
  }, []);

  useEffect(() => {
    if (visible) {
      saveChatPosition();
    } else {
      saveButtonPosition();
    }
  }, [visible, chatPosition, buttonPosition]);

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

  const chatPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: (evt, gestureState) => {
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

      // Create conversation if needed
      let currentConvId = conversationId;
      if (!currentConvId) {
        const newConv = await masterAIService.createConversation({ sessionId: sessionId || undefined });
        currentConvId = newConv.id;
        setConversationId(currentConvId);
        await loadConversations();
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

      const baseURL = await (async () => {
        const { getApiBaseUrl } = await import('../services/connectionService');
        return await getApiBaseUrl();
      })();

      const url = `${baseURL}/api/master-ai/chat/stream`;
      
      const requestBody = {
        messages: [
          ...messages.map(m => ({ role: m.role, content: m.content })),
          { role: 'user', content: userMessage.content },
        ],
        conversationId: currentConvId,
        sessionId: sessionId,
      };
      
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url, true);
      xhr.setRequestHeader('Content-Type', 'application/json');
      xhr.setRequestHeader('x-api-key', apiKey);
      xhr.responseType = 'text';

      let fullResponse = '';
      let commands: any[] = [];
      let buffer = '';

      await new Promise<void>((resolve, reject) => {
        xhr.onreadystatechange = () => {
          if (xhr.readyState === XMLHttpRequest.LOADING || xhr.readyState === XMLHttpRequest.DONE) {
            const newData = xhr.responseText.substring(buffer.length);
            if (newData) {
              buffer += newData;
              const lines = buffer.split('\n\n');
              buffer = lines.pop() || '';

              for (const line of lines) {
                if (line.startsWith('data: ')) {
                  try {
                    const data = JSON.parse(line.slice(6));
                    
                    if (data.type === 'chunk') {
                      fullResponse += data.content;
                      setMessages(prev => prev.map(msg => 
                        msg.id === assistantMessageId 
                          ? { ...msg, content: fullResponse }
                          : msg
                      ));
                      setTimeout(() => {
                        scrollViewRef.current?.scrollToEnd({ animated: true });
                      }, 50);
                    } else if (data.type === 'complete') {
                      fullResponse = data.response || fullResponse;
                      commands = data.commands || [];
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
          }

          if (xhr.readyState === XMLHttpRequest.DONE) {
            if (xhr.status >= 200 && xhr.status < 300) {
              if (buffer) {
                const lines = buffer.split('\n\n');
                for (const line of lines) {
                  if (line.startsWith('data: ')) {
                    try {
                      const data = JSON.parse(line.slice(6));
                      if (data.type === 'complete') {
                        fullResponse = data.response || fullResponse;
                        commands = data.commands || [];
                        setMessages(prev => prev.map(msg => 
                          msg.id === assistantMessageId 
                            ? { ...msg, content: fullResponse }
                            : msg
                        ));
                      }
                    } catch (parseError) {
                      console.error('Error parsing final SSE data:', parseError);
                    }
                  }
                }
              }
              resolve();
            } else {
              reject(new Error(`HTTP error! status: ${xhr.status}`));
            }
          }
        };

        xhr.onerror = () => {
          reject(new Error('Network error'));
        };

        xhr.send(JSON.stringify(requestBody));
      });

      // Reload conversations to update last message
      await loadConversations();
    } catch (error: any) {
      console.error('Error sending message:', error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `Sorry, I encountered an error: ${error.message || 'Unknown error'}`,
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
            <View style={styles.chatHeader}>
              <View style={styles.headerContent}>
                <Text style={styles.headerIcon}>🤖</Text>
                <Text style={styles.headerTitle}>Master AI</Text>
              </View>
              <View style={styles.headerActions}>
                <TouchableOpacity
                  onPress={() => setShowConversations(!showConversations)}
                  style={styles.headerButton}
                >
                  <Text style={styles.headerButtonText}>📋</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setVisible(false)}
                  style={styles.closeButton}
                >
                  <Text style={styles.closeButtonText}>✕</Text>
                </TouchableOpacity>
              </View>
            </View>

            {showConversations ? (
              <View style={styles.conversationsContainer}>
                <View style={styles.conversationsHeader}>
                  <Text style={styles.conversationsTitle}>Conversations</Text>
                  <TouchableOpacity
                    onPress={createNewConversation}
                    style={styles.newConversationButton}
                  >
                    <Text style={styles.newConversationButtonText}>+ New</Text>
                  </TouchableOpacity>
                </View>
                {loadingConversations ? (
                  <View style={styles.loadingContainer}>
                    <ActivityIndicator size="small" color="#007AFF" />
                  </View>
                ) : (
                  <FlatList
                    data={conversations}
                    keyExtractor={(item) => item.id}
                    renderItem={({ item }) => (
                      <TouchableOpacity
                        style={[
                          styles.conversationItem,
                          conversationId === item.id && styles.conversationItemActive,
                        ]}
                        onPress={() => selectConversation(item)}
                        onLongPress={() => deleteConversation(item.id)}
                      >
                        <View style={styles.conversationItemContent}>
                          <Text style={styles.conversationItemTitle} numberOfLines={1}>
                            {item.title || 'Untitled Conversation'}
                          </Text>
                          {item.summary && (
                            <Text style={styles.conversationItemSummary} numberOfLines={2}>
                              {item.summary}
                            </Text>
                          )}
                          <Text style={styles.conversationItemMeta}>
                            {item.messageCount} messages • {new Date(item.updatedAt).toLocaleDateString()}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    )}
                    ListEmptyComponent={
                      <View style={styles.emptyContainer}>
                        <Text style={styles.emptyText}>No conversations yet</Text>
                        <TouchableOpacity
                          onPress={createNewConversation}
                          style={styles.emptyButton}
                        >
                          <Text style={styles.emptyButtonText}>Start New Conversation</Text>
                        </TouchableOpacity>
                      </View>
                    }
                  />
                )}
              </View>
            ) : (
              <>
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

                <View style={styles.inputContainer}>
                  {isRecording && (
                    <View style={styles.recordingIndicator}>
                      <View style={styles.recordingDot} />
                      <Text style={styles.recordingText}>
                        {Math.floor(recordingDuration / 60)}:{(recordingDuration % 60).toString().padStart(2, '0')}
                      </Text>
                    </View>
                  )}
                  <View style={styles.inputRow}>
                    <TextInput
                      style={styles.input}
                      value={inputText}
                      onChangeText={setInputText}
                      placeholder={isTranscribing ? "Transcribing..." : "Ask me anything..."}
                      placeholderTextColor="#888"
                      multiline
                      onSubmitEditing={sendMessage}
                      returnKeyType="send"
                      editable={!sending && !isTranscribing}
                    />
                    {!isRecording ? (
                      <>
                        <TouchableOpacity
                          style={styles.voiceButton}
                          onPress={startVoiceRecording}
                          disabled={sending || isTranscribing}
                        >
                          <Text style={styles.voiceButtonText}>🎤</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.sendButton, (!inputText.trim() || sending || isTranscribing) && styles.sendButtonDisabled]}
                          onPress={sendMessage}
                          disabled={!inputText.trim() || sending || isTranscribing}
                        >
                          <Text style={styles.sendButtonText}>Send</Text>
                        </TouchableOpacity>
                      </>
                    ) : (
                      <TouchableOpacity
                        style={styles.stopRecordingButton}
                        onPress={stopVoiceRecording}
                      >
                        <Text style={styles.stopRecordingButtonText}>⏹</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </>
            )}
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
    flex: 1,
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerButtonText: {
    fontSize: 14,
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
  conversationsContainer: {
    flex: 1,
  },
  conversationsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  conversationsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  newConversationButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#007AFF',
    borderRadius: 12,
  },
  newConversationButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  conversationItem: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  conversationItemActive: {
    backgroundColor: 'rgba(0, 122, 255, 0.2)',
  },
  conversationItemContent: {
    flex: 1,
  },
  conversationItemTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  conversationItemSummary: {
    fontSize: 12,
    color: '#888',
    marginBottom: 4,
  },
  conversationItemMeta: {
    fontSize: 10,
    color: '#666',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    fontSize: 14,
    color: '#888',
    marginBottom: 16,
  },
  emptyButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#007AFF',
    borderRadius: 12,
  },
  emptyButtonText: {
    color: '#fff',
    fontSize: 14,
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
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  recordingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: 'rgba(255, 59, 48, 0.2)',
    borderRadius: 12,
  },
  recordingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FF3B30',
    marginRight: 8,
  },
  recordingText: {
    color: '#FF3B30',
    fontSize: 12,
    fontWeight: '600',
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
    minHeight: 40,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  voiceButton: {
    marginLeft: 8,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  voiceButtonText: {
    fontSize: 20,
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
  stopRecordingButton: {
    marginLeft: 8,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FF3B30',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stopRecordingButtonText: {
    fontSize: 18,
  },
});
