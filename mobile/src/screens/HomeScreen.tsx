/**
 * Home Screen - Main dashboard
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { RootStackParamList } from '../types/navigation';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function HomeScreen() {
  const navigation = useNavigation<NavigationProp>();
  const { user, isAdmin } = useAuth();

  const menuItems: Array<{ title: string; icon: string; screen: string; color: string; tab: boolean }> = [
    { title: 'Jobs', icon: '📋', screen: 'Jobs', color: '#007AFF', tab: true },
    { title: 'Customers', icon: '👥', screen: 'Customers', color: '#34C759', tab: true },
    { title: 'Quotes', icon: '💰', screen: 'Quotes', color: '#FF9500', tab: false },
    { title: 'Invoices', icon: '📄', screen: 'Invoices', color: '#5856D6', tab: false },
    { title: 'Purchase Orders', icon: '🛒', screen: 'PurchaseOrders', color: '#FF9500', tab: false },
    { title: 'Supplier Invoices', icon: '🧾', screen: 'SupplierInvoices', color: '#FF9500', tab: false },
    { title: 'Payment Schedule', icon: '💳', screen: 'PaymentSchedule', color: '#34C759', tab: false },
    { title: 'Schedule Payments', icon: '📅', screen: 'SchedulePayment', color: '#007AFF', tab: false },
    { title: 'Payment History', icon: '📊', screen: 'PaymentHistory', color: '#5856D6', tab: false },
    { title: 'Compliance', icon: '📋', screen: 'ComplianceItems', color: '#FF9500', tab: false },
    { title: 'Materials', icon: '🔧', screen: 'Parts', color: '#FF2D55', tab: false },
    { title: 'Schedule', icon: '📅', screen: 'Schedule', color: '#AF52DE', tab: false },
    { title: 'Intake', icon: '📝', screen: 'IntakeForm', color: '#FF9500', tab: false },
    { title: 'Send Intake Link', icon: '📲', screen: 'GenerateIntakeLink', color: '#34C759', tab: false },
  ];

  if (isAdmin) {
    menuItems.push(
      { title: 'Approvals', icon: '✅', screen: 'Approvals', color: '#FF3B30', tab: false },
      { title: 'Employees', icon: '👷', screen: 'Employees', color: '#007AFF', tab: false },
      { title: 'AI Agents', icon: '🤖', screen: 'AIAgentsSettings', color: '#AF52DE', tab: false }
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.greeting}>Welcome back, {user?.name}!</Text>
        <Text style={styles.role}>{isAdmin ? 'Administrator' : 'Staff'}</Text>
      </View>

      <View style={styles.menuGrid}>
        {menuItems.map((item) => (
          <TouchableOpacity
            key={item.screen}
            style={[styles.menuItem, { borderLeftColor: item.color }]}
            onPress={() => {
              if (item.tab) {
                // Navigate to tab
                const tabScreen = item.screen as 'Jobs' | 'Customers';
                navigation.navigate('Main', { screen: tabScreen });
              } else {
                // Navigate to screen - use type assertion for dynamic screen names
                const screenName = item.screen as keyof RootStackParamList;
                if (screenName !== 'Main' && screenName !== 'Login') {
                  (navigation as any).navigate(screenName);
                }
              }
            }}
          >
            <Text style={styles.menuIcon}>{item.icon}</Text>
            <Text style={styles.menuTitle}>{item.title}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#fff',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  greeting: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  role: {
    fontSize: 14,
    color: '#666',
    textTransform: 'uppercase',
  },
  menuGrid: {
    padding: 16,
  },
  menuItem: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 20,
    marginBottom: 12,
    borderLeftWidth: 4,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  menuIcon: {
    fontSize: 32,
    marginRight: 16,
  },
  menuTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
});

