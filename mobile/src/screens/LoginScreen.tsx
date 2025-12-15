/**
 * Login Screen
 * Enhanced with server status, connection settings, and Keychain integration
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
  Switch,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import {
  getConnectionSettings,
  saveConnectionSettings,
  checkServerStatus,
  saveApiKeyToKeychain,
  getApiKeyFromKeychain,
  ConnectionSettings,
  ServerStatus,
} from '../services/connectionService';
import { updateApiBaseUrl } from '../config/api';

export default function LoginScreen() {
  const [apiKey, setApiKey] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [serverStatus, setServerStatus] = useState<ServerStatus>({
    server: 'checking',
    database: 'checking',
  });
  const [connectionSettings, setConnectionSettings] = useState<ConnectionSettings>({
    connectionType: 'internal',
    internalAddress: '192.168.4.187',
    internalPort: '4000',
    externalAddress: 'api.servicedepartment.com',
    externalPort: '443',
  });
  const [saveToKeychain, setSaveToKeychain] = useState(false);
  const { login } = useAuth();

  useEffect(() => {
    loadSettings();
    checkStatus();
    loadApiKeyFromKeychain();
  }, []);

  const loadSettings = async () => {
    try {
      const settings = await getConnectionSettings();
      setConnectionSettings(settings);
      await updateApiBaseUrl();
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  };

  const loadApiKeyFromKeychain = async () => {
    try {
      const key = await getApiKeyFromKeychain();
      if (key) {
        setApiKey(key);
        setSaveToKeychain(true);
      }
    } catch (error) {
      console.error('Error loading API key from Keychain:', error);
    }
  };

  const checkStatus = async () => {
    setServerStatus({
      server: 'checking',
      database: 'checking',
    });
    const status = await checkServerStatus();
    setServerStatus(status);
  };

  const handleConnectionTypeChange = async (value: boolean) => {
    const newType = value ? 'external' : 'internal';
    const updated = { ...connectionSettings, connectionType: newType };
    setConnectionSettings(updated);
    await saveConnectionSettings(updated);
    await updateApiBaseUrl();
    checkStatus();
  };

  const handleAddressChange = async (field: keyof ConnectionSettings, value: string) => {
    const updated = { ...connectionSettings, [field]: value };
    setConnectionSettings(updated);
    await saveConnectionSettings(updated);
    await updateApiBaseUrl();
  };

  const handleLogin = async () => {
    if (!apiKey.trim()) {
      Alert.alert('Error', 'Please enter your API key');
      return;
    }

    setIsLoading(true);
    try {
      // Save to Keychain if requested
      if (saveToKeychain) {
        try {
          await saveApiKeyToKeychain(apiKey.trim());
        } catch (keychainError) {
          console.warn('Failed to save to Keychain:', keychainError);
          // Continue with login even if Keychain save fails
        }
      }

      await login(apiKey.trim());
    } catch (error: any) {
      Alert.alert(
        'Login Failed',
        error.response?.data?.error?.message || 'Invalid API key. Please check and try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'online':
        return '#34C759';
      case 'offline':
        return '#FF3B30';
      case 'checking':
        return '#FF9500';
      default:
        return '#8E8E93';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'online':
        return 'Online';
      case 'offline':
        return 'Offline';
      case 'checking':
        return 'Checking...';
      default:
        return 'Unknown';
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <View style={styles.content}>
        <Text style={styles.title}>The Service Department</Text>
        <Text style={styles.subtitle}>Enter your API key to continue</Text>

        {/* Server Status */}
        <View style={styles.statusContainer}>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Server:</Text>
            <View style={styles.statusIndicator}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: getStatusColor(serverStatus.server) },
                ]}
              />
              <Text style={styles.statusText}>
                {getStatusText(serverStatus.server)}
              </Text>
              {serverStatus.latency && (
                <Text style={styles.latencyText}>({serverStatus.latency}ms)</Text>
              )}
            </View>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Database:</Text>
            <View style={styles.statusIndicator}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: getStatusColor(serverStatus.database) },
                ]}
              />
              <Text style={styles.statusText}>
                {getStatusText(serverStatus.database)}
              </Text>
            </View>
          </View>
          {serverStatus.error && (
            <Text style={styles.errorText}>{serverStatus.error}</Text>
          )}
          <TouchableOpacity onPress={checkStatus} style={styles.refreshButton}>
            <Text style={styles.refreshButtonText}>🔄 Refresh Status</Text>
          </TouchableOpacity>
        </View>

        {/* Connection Type Toggle */}
        <View style={styles.toggleContainer}>
          <Text style={styles.toggleLabel}>Connection Type</Text>
          <View style={styles.toggleRow}>
            <Text style={styles.toggleOption}>Internal</Text>
            <Switch
              value={connectionSettings.connectionType === 'external'}
              onValueChange={handleConnectionTypeChange}
              trackColor={{ false: '#3e3e3e', true: '#007AFF' }}
              thumbColor="#fff"
            />
            <Text style={styles.toggleOption}>External</Text>
          </View>
        </View>

        {/* Server Address Inputs */}
        {connectionSettings.connectionType === 'internal' ? (
          <View style={styles.addressContainer}>
            <Text style={styles.addressLabel}>Internal Server</Text>
            <View style={styles.addressRow}>
              <TextInput
                style={[styles.input, styles.addressInput]}
                placeholder="Server Address"
                value={connectionSettings.internalAddress}
                onChangeText={(value) => handleAddressChange('internalAddress', value)}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!isLoading}
              />
              <TextInput
                style={[styles.input, styles.portInput]}
                placeholder="Port"
                value={connectionSettings.internalPort}
                onChangeText={(value) => handleAddressChange('internalPort', value)}
                keyboardType="numeric"
                editable={!isLoading}
              />
            </View>
          </View>
        ) : (
          <View style={styles.addressContainer}>
            <Text style={styles.addressLabel}>External Server</Text>
            <View style={styles.addressRow}>
              <TextInput
                style={[styles.input, styles.addressInput]}
                placeholder="Server Address"
                value={connectionSettings.externalAddress}
                onChangeText={(value) => handleAddressChange('externalAddress', value)}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!isLoading}
              />
              <TextInput
                style={[styles.input, styles.portInput]}
                placeholder="Port"
                value={connectionSettings.externalPort}
                onChangeText={(value) => handleAddressChange('externalPort', value)}
                keyboardType="numeric"
                editable={!isLoading}
              />
            </View>
          </View>
        )}

        {/* API Key Input */}
        <TextInput
          style={styles.input}
          placeholder="API Key (tsd_...)"
          value={apiKey}
          onChangeText={setApiKey}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
          editable={!isLoading}
        />

        {/* Save to Keychain Toggle */}
        <View style={styles.keychainContainer}>
          <Text style={styles.keychainLabel}>Save to Apple Passwords</Text>
          <Switch
            value={saveToKeychain}
            onValueChange={setSaveToKeychain}
            trackColor={{ false: '#3e3e3e', true: '#007AFF' }}
            thumbColor="#fff"
          />
        </View>

        {/* Login Button */}
        <TouchableOpacity
          style={[styles.button, isLoading && styles.buttonDisabled]}
          onPress={handleLogin}
          disabled={isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Sign In</Text>
          )}
        </TouchableOpacity>

        <Text style={styles.helpText}>
          Contact your administrator if you need an API key
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  contentContainer: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  content: {
    padding: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
    color: '#333',
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    color: '#666',
    marginBottom: 20,
  },
  statusContainer: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  statusLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  statusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  latencyText: {
    fontSize: 12,
    color: '#999',
  },
  errorText: {
    fontSize: 12,
    color: '#FF3B30',
    marginTop: 8,
  },
  refreshButton: {
    marginTop: 8,
    padding: 8,
    alignItems: 'center',
  },
  refreshButtonText: {
    fontSize: 14,
    color: '#007AFF',
  },
  toggleContainer: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  toggleLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 12,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toggleOption: {
    fontSize: 16,
    color: '#666',
  },
  addressContainer: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  addressLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 12,
  },
  addressRow: {
    flexDirection: 'row',
    gap: 12,
  },
  addressInput: {
    flex: 1,
  },
  portInput: {
    width: 100,
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 16,
    fontSize: 16,
    marginBottom: 20,
  },
  keychainContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  keychainLabel: {
    fontSize: 16,
    color: '#333',
  },
  button: {
    backgroundColor: '#007AFF',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  helpText: {
    marginTop: 20,
    textAlign: 'center',
    color: '#999',
    fontSize: 14,
  },
});
