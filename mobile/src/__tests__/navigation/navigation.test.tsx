/**
 * Navigation Tests
 * Tests for React Navigation functionality
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { RootStackParamList, MainTabParamList } from '../../types/navigation';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

// Mock screens for testing
import { View, Text, TouchableOpacity } from 'react-native';

function MockHomeScreen({ navigation }: any) {
  return (
    <View>
      <TouchableOpacity
        testID="navigate-to-jobs"
        onPress={() => navigation.navigate('Main', { screen: 'Jobs' })}
      >
        <Text>Go to Jobs</Text>
      </TouchableOpacity>
      <TouchableOpacity
        testID="navigate-to-customers"
        onPress={() => navigation.navigate('Main', { screen: 'Customers' })}
      >
        <Text>Go to Customers</Text>
      </TouchableOpacity>
      <TouchableOpacity
        testID="navigate-to-job-detail"
        onPress={() => navigation.navigate('JobDetail', { jobId: '1' })}
      >
        <Text>Go to Job Detail</Text>
      </TouchableOpacity>
      <TouchableOpacity
        testID="navigate-to-customer-detail"
        onPress={() => navigation.navigate('CustomerDetail', { customerId: '1' })}
      >
        <Text>Go to Customer Detail</Text>
      </TouchableOpacity>
    </View>
  );
}

function MockJobsScreen() {
  return (
    <View testID="jobs-screen">
      <Text>Jobs Screen</Text>
    </View>
  );
}

function MockCustomersScreen() {
  return (
    <View testID="customers-screen">
      <Text>Customers Screen</Text>
    </View>
  );
}

function MockJobDetailScreen({ route }: any) {
  return (
    <View testID="job-detail-screen">
      <Text>Job {route.params.jobId}</Text>
    </View>
  );
}

function MockCustomerDetailScreen({ route }: any) {
  return (
    <View testID="customer-detail-screen">
      <Text>Customer {route.params.customerId}</Text>
    </View>
  );
}

function MainTabs() {
  return (
    <Tab.Navigator>
      <Tab.Screen name="Home" component={MockHomeScreen} />
      <Tab.Screen name="Jobs" component={MockJobsScreen} />
      <Tab.Screen name="Customers" component={MockCustomersScreen} />
    </Tab.Navigator>
  );
}

function AppNavigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator>
        <Stack.Screen name="Main" component={MainTabs} />
        <Stack.Screen name="JobDetail" component={MockJobDetailScreen} />
        <Stack.Screen name="CustomerDetail" component={MockCustomerDetailScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

describe('Navigation', () => {
  describe('Tab Navigation', () => {
    it('navigates to Jobs tab', () => {
      const { getByTestId } = render(<AppNavigator />);
      
      fireEvent.press(getByTestId('navigate-to-jobs'));
      
      expect(getByTestId('jobs-screen')).toBeTruthy();
    });

    it('navigates to Customers tab', () => {
      const { getByTestId } = render(<AppNavigator />);
      
      fireEvent.press(getByTestId('navigate-to-customers'));
      
      expect(getByTestId('customers-screen')).toBeTruthy();
    });
  });

  describe('Stack Navigation', () => {
    it('navigates to JobDetail with jobId parameter', () => {
      const { getByTestId } = render(<AppNavigator />);
      
      fireEvent.press(getByTestId('navigate-to-job-detail'));
      
      expect(getByTestId('job-detail-screen')).toBeTruthy();
      expect(screen.getByText('Job 1')).toBeTruthy();
    });

    it('navigates to CustomerDetail with customerId parameter', () => {
      const { getByTestId } = render(<AppNavigator />);
      
      fireEvent.press(getByTestId('navigate-to-customer-detail'));
      
      expect(getByTestId('customer-detail-screen')).toBeTruthy();
      expect(screen.getByText('Customer 1')).toBeTruthy();
    });
  });

  describe('Navigation Parameters', () => {
    it('passes jobId parameter correctly', () => {
      const { getByTestId } = render(<AppNavigator />);
      
      fireEvent.press(getByTestId('navigate-to-job-detail'));
      
      const jobDetail = getByTestId('job-detail-screen');
      expect(jobDetail).toBeTruthy();
      expect(screen.getByText('Job 1')).toBeTruthy();
    });

    it('passes customerId parameter correctly', () => {
      const { getByTestId } = render(<AppNavigator />);
      
      fireEvent.press(getByTestId('navigate-to-customer-detail'));
      
      const customerDetail = getByTestId('customer-detail-screen');
      expect(customerDetail).toBeTruthy();
      expect(screen.getByText('Customer 1')).toBeTruthy();
    });
  });
});

