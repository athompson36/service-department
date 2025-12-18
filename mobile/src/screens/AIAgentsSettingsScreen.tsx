/**
 * AI Agents Settings Screen
 * 
 * Manage AI agent configurations, contexts, and API keys
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Switch,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { aiAgentService, AgentConfig, AgentDetail } from '../services/aiAgentService';

export default function AIAgentsSettingsScreen() {
  const navigation = useNavigation();
  const { isAdmin } = useAuth();
  const [agents, setAgents] = useState<AgentConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingAgent, setEditingAgent] = useState<string | null>(null);
  const [editingContext, setEditingContext] = useState('');

  useEffect(() => {
    loadAgents();
  }, []);

  const loadAgents = async () => {
    try {
      setLoading(true);
      const data = await aiAgentService.getAgents();
      setAgents(data);
    } catch (error: any) {
      console.error('Error loading agents:', error);
      Alert.alert('Error', 'Failed to load AI agents');
    } finally {
      setLoading(false);
    }
  };

  const handleEditContext = async (agentId: string) => {
    if (!isAdmin) {
      Alert.alert('Access Denied', 'Only administrators can edit agent contexts');
      return;
    }

    try {
      const agent = await aiAgentService.getAgent(agentId);
      setEditingContext(agent.context);
      setEditingAgent(agentId);
    } catch (error: any) {
      console.error('Error loading agent context:', error);
      Alert.alert('Error', 'Failed to load agent context');
    }
  };

  const handleSaveContext = async () => {
    if (!editingAgent) return;

    try {
      await aiAgentService.updateAgentContext(editingAgent, editingContext);
      Alert.alert('Success', 'Agent context updated successfully');
      setEditingAgent(null);
      setEditingContext('');
      loadAgents();
    } catch (error: any) {
      console.error('Error saving context:', error);
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to save context');
    }
  };

  const handleTestAgent = async (agentId: string) => {
    if (!isAdmin) {
      Alert.alert('Access Denied', 'Only administrators can test agents');
      return;
    }

    Alert.prompt(
      'Test Agent',
      'Enter a test message:',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Test',
          onPress: async (message) => {
            if (!message) return;

            try {
              const result = await aiAgentService.testAgent(agentId, {
                messages: [
                  {
                    role: 'user',
                    content: message,
                  },
                ],
              });

              Alert.alert('Test Result', result);
            } catch (error: any) {
              console.error('Error testing agent:', error);
              Alert.alert('Error', error.response?.data?.error?.message || 'Failed to test agent');
            }
          },
        },
      ],
      'plain-text'
    );
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading AI agents...</Text>
      </View>
    );
  }

  if (editingAgent) {
    const agent = agents.find(a => a.id === editingAgent);
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => setEditingAgent(null)}>
            <Text style={styles.backButton}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Edit Context: {agent?.name}</Text>
        </View>

        <ScrollView style={styles.scrollView}>
          <Text style={styles.label}>Agent Context (Scope & Limitations):</Text>
          <TextInput
            style={styles.contextInput}
            multiline
            numberOfLines={20}
            value={editingContext}
            onChangeText={setEditingContext}
            placeholder="Enter agent context, scope, and limitations..."
            textAlignVertical="top"
          />

          <TouchableOpacity style={styles.saveButton} onPress={handleSaveContext}>
            <Text style={styles.saveButtonText}>Save Context</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>AI Agents Settings</Text>
      </View>

      <ScrollView style={styles.scrollView}>
        {agents.map((agent) => (
          <View key={agent.id} style={styles.agentCard}>
            <View style={styles.agentHeader}>
              <View style={styles.agentInfo}>
                <Text style={styles.agentName}>{agent.name}</Text>
                <Text style={styles.agentDescription}>{agent.description}</Text>
              </View>
              <View style={styles.statusBadge}>
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: agent.configured ? '#4CAF50' : '#FF9800' },
                  ]}
                />
                <Text style={styles.statusText}>
                  {agent.configured ? 'Configured' : 'Not Configured'}
                </Text>
              </View>
            </View>

            <View style={styles.agentDetails}>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Model:</Text>
                <Text style={styles.detailValue}>{agent.defaultModel}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Status:</Text>
                <Text style={styles.detailValue}>
                  {agent.enabled ? 'Enabled' : 'Disabled'} •{' '}
                  {agent.contextLoaded ? 'Context Loaded' : 'No Context'}
                </Text>
              </View>
              {agent.temperature !== undefined && (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Temperature:</Text>
                  <Text style={styles.detailValue}>{agent.temperature}</Text>
                </View>
              )}
              {agent.maxTokens && (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Max Tokens:</Text>
                  <Text style={styles.detailValue}>{agent.maxTokens}</Text>
                </View>
              )}
            </View>

            <View style={styles.agentActions}>
              {isAdmin && (
                <>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => handleEditContext(agent.id)}
                  >
                    <Text style={styles.actionButtonText}>Edit Context</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionButton, styles.testButton]}
                    onPress={() => handleTestAgent(agent.id)}
                  >
                    <Text style={styles.actionButtonText}>Test</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        ))}

        <View style={styles.infoSection}>
          <Text style={styles.infoTitle}>About AI Agents</Text>
          <Text style={styles.infoText}>
            Each AI agent has a specialized role and can be configured with:
          </Text>
          <Text style={styles.infoBullet}>• Custom OpenAI API key (optional)</Text>
          <Text style={styles.infoBullet}>• Editable context file (scope & limitations)</Text>
          <Text style={styles.infoBullet}>• Model selection (GPT-4o, GPT-4-turbo, etc.)</Text>
          <Text style={styles.infoBullet}>• Temperature and token limits</Text>
          <Text style={styles.infoText}>
            {'\n'}Context files define what each agent can and cannot do. Edit them to customize
            agent behavior.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  header: {
    backgroundColor: '#FFF',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    fontSize: 16,
    color: '#007AFF',
    marginRight: 16,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  scrollView: {
    flex: 1,
  },
  agentCard: {
    backgroundColor: '#FFF',
    margin: 16,
    padding: 16,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  agentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  agentInfo: {
    flex: 1,
  },
  agentName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  agentDescription: {
    fontSize: 14,
    color: '#666',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusText: {
    fontSize: 12,
    color: '#666',
  },
  agentDetails: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  detailLabel: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 14,
    color: '#333',
  },
  agentActions: {
    flexDirection: 'row',
    marginTop: 16,
    gap: 8,
  },
  actionButton: {
    flex: 1,
    backgroundColor: '#007AFF',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  testButton: {
    backgroundColor: '#4CAF50',
  },
  actionButtonText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },
  contextInput: {
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: '#333',
    minHeight: 400,
    fontFamily: 'monospace',
  },
  saveButton: {
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 16,
  },
  saveButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  infoSection: {
    backgroundColor: '#FFF',
    margin: 16,
    padding: 16,
    borderRadius: 8,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  infoText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
    marginBottom: 8,
  },
  infoBullet: {
    fontSize: 14,
    color: '#666',
    marginLeft: 16,
    marginBottom: 4,
  },
});









