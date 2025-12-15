/**
 * PDF Viewer Screen
 * In-app PDF viewer for quotes and invoices using WebView
 * 
 * Note: Requires react-native-webview package
 * Install with: npx expo install react-native-webview
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Text,
  Alert,
  Platform,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient from '../config/api';

// Try to import WebView, fallback to expo-web-browser if not available
let WebView: any = null;
try {
  WebView = require('react-native-webview').WebView;
} catch (e) {
  console.warn('react-native-webview not found. Please install it: npx expo install react-native-webview');
}

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function PDFViewerScreen() {
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const { url, title } = route.params as { url: string; title?: string };
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [authHeaders, setAuthHeaders] = useState<string>('');

  useEffect(() => {
    if (!WebView) {
      Alert.alert(
        'WebView Not Available',
        'Please install react-native-webview:\n\nnpx expo install react-native-webview\n\nThen restart the app.',
        [
          {
            text: 'OK',
            onPress: () => navigation.goBack(),
          },
        ]
      );
      return;
    }

    // Get auth token for WebView headers
    const loadAuthHeaders = async () => {
      try {
        const apiKey = await AsyncStorage.getItem('apiKey');
        if (apiKey) {
          setAuthHeaders(apiKey);
        }
      } catch (e) {
        console.error('Failed to load auth token:', e);
      }
    };
    loadAuthHeaders();
  }, []);

  const handleError = () => {
    setLoading(false);
    setError(true);
  };

  const handleLoadEnd = () => {
    setLoading(false);
  };

  if (!WebView) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.closeButtonText}>✕ Close</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>
            WebView component not available.{'\n\n'}
            Please install react-native-webview:{'\n\n'}
            npx expo install react-native-webview
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.closeButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.closeButtonText}>✕ Close</Text>
        </TouchableOpacity>
        {title && (
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
        )}
      </View>

      {loading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.loadingText}>Loading PDF...</Text>
        </View>
      )}

      {error ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Failed to load PDF</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => {
              setError(false);
              setLoading(true);
            }}
          >
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <WebView
          source={{
            uri: url,
            headers: authHeaders ? {
              'Authorization': `Bearer ${authHeaders}`,
            } : undefined,
          }}
          style={styles.webview}
          onError={handleError}
          onLoadEnd={handleLoadEnd}
          onHttpError={handleError}
          startInLoadingState={true}
          renderLoading={() => (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#007AFF" />
            </View>
          )}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          allowsInlineMediaPlayback={true}
          mediaPlaybackRequiresUserAction={false}
          // For PDF viewing
          originWhitelist={['*']}
          mixedContentMode="always"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    ...Platform.select({
      ios: {
        paddingTop: 50, // Account for status bar
      },
      android: {
        paddingTop: 12,
      },
    }),
  },
  closeButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginRight: 12,
  },
  closeButtonText: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '600',
  },
  title: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  webview: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#f5f5f5',
  },
  errorText: {
    fontSize: 16,
    color: '#FF3B30',
    marginBottom: 16,
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

