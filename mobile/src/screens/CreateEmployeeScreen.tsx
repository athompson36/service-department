/**
 * Create/Edit Employee Screen
 * Form to create or edit employee with payroll and licensing information
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Switch,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';
import { employeeService, CreateEmployeeData } from '../services/employeeService';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Platform } from 'react-native';
import { useAuth } from '../context/AuthContext';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function CreateEmployeeScreen() {
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const { isAdmin } = useAuth();
  const { employeeId } = (route.params as { employeeId?: string }) || {};
  const isEditMode = !!employeeId;

  const [loading, setLoading] = useState(false);
  const [loadingEmployee, setLoadingEmployee] = useState(isEditMode);

  // Basic Info
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'admin' | 'staff'>('staff');
  const [employeeIdField, setEmployeeIdField] = useState('');

  // Payroll Info
  const [payType, setPayType] = useState<'hourly' | 'salary'>('hourly');
  const [hourlyRate, setHourlyRate] = useState('');
  const [salary, setSalary] = useState('');
  const [hireDate, setHireDate] = useState<Date | null>(null);
  const [showHireDatePicker, setShowHireDatePicker] = useState(false);

  // Address
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [postalCode, setPostalCode] = useState('');

  // Emergency Contact
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');

  // Status
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (!isAdmin) {
      Alert.alert('Access Denied', 'Only administrators can manage employees.');
      navigation.goBack();
      return;
    }

    if (isEditMode && employeeId) {
      loadEmployee();
    }
  }, [employeeId, isEditMode]);

  const loadEmployee = async () => {
    if (!employeeId) return;
    setLoadingEmployee(true);
    try {
      const employee = await employeeService.getEmployee(employeeId);
      setEmail(employee.email);
      setName(employee.name);
      setPhone(employee.phone || '');
      setRole(employee.role);
      setEmployeeIdField(employee.employeeId || '');
      setPayType(employee.payType || 'hourly');
      setHourlyRate(employee.hourlyRate?.toString() || '');
      setSalary(employee.salary?.toString() || '');
      setHireDate(employee.hireDate ? new Date(employee.hireDate) : null);
      setAddressLine1(employee.addressLine1 || '');
      setAddressLine2(employee.addressLine2 || '');
      setCity(employee.city || '');
      setState(employee.state || '');
      setPostalCode(employee.postalCode || '');
      setEmergencyContactName(employee.emergencyContactName || '');
      setEmergencyContactPhone(employee.emergencyContactPhone || '');
      setIsActive(employee.isActive);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load employee');
      navigation.goBack();
    } finally {
      setLoadingEmployee(false);
    }
  };

  const handleSave = async () => {
    if (!email || !name) {
      Alert.alert('Validation Error', 'Email and name are required');
      return;
    }

    setLoading(true);
    try {
      const data: CreateEmployeeData & { isActive?: boolean } = {
        email,
        name,
        phone: phone || undefined,
        role,
        employeeId: employeeIdField || undefined,
        payType,
        hourlyRate: payType === 'hourly' && hourlyRate ? parseFloat(hourlyRate) : undefined,
        salary: payType === 'salary' && salary ? parseFloat(salary) : undefined,
        hireDate: hireDate ? hireDate.toISOString() : undefined,
        addressLine1: addressLine1 || undefined,
        addressLine2: addressLine2 || undefined,
        city: city || undefined,
        state: state || undefined,
        postalCode: postalCode || undefined,
        emergencyContactName: emergencyContactName || undefined,
        emergencyContactPhone: emergencyContactPhone || undefined,
      };

      if (isEditMode && employeeId) {
        data.isActive = isActive;
        await employeeService.updateEmployee(employeeId, data);
        Alert.alert('Success', 'Employee updated successfully', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      } else {
        const result = await employeeService.createEmployee(data);
        Alert.alert(
          'Employee Created',
          `Employee created successfully.\n\nAPI Key: ${result.apiKey}\n\nSave this key securely - it will not be shown again.`,
          [
            { text: 'OK', onPress: () => navigation.goBack() },
          ]
        );
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to save employee');
    } finally {
      setLoading(false);
    }
  };

  if (loadingEmployee) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading employee...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      {/* Basic Information */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Basic Information</Text>
        <TextInput
          style={styles.input}
          placeholder="Email *"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          editable={!isEditMode}
        />
        <TextInput
          style={styles.input}
          placeholder="Full Name *"
          value={name}
          onChangeText={setName}
        />
        <TextInput
          style={styles.input}
          placeholder="Phone"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />
        <TextInput
          style={styles.input}
          placeholder="Employee ID"
          value={employeeIdField}
          onChangeText={setEmployeeIdField}
        />
        <View style={styles.roleContainer}>
          <Text style={styles.label}>Role:</Text>
          <TouchableOpacity
            style={[styles.roleButton, role === 'admin' && styles.roleButtonActive]}
            onPress={() => setRole('admin')}
          >
            <Text style={[styles.roleButtonText, role === 'admin' && styles.roleButtonTextActive]}>
              Admin
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.roleButton, role === 'staff' && styles.roleButtonActive]}
            onPress={() => setRole('staff')}
          >
            <Text style={[styles.roleButtonText, role === 'staff' && styles.roleButtonTextActive]}>
              Staff
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Payroll Information */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Payroll Information</Text>
        <View style={styles.payTypeContainer}>
          <Text style={styles.label}>Pay Type:</Text>
          <TouchableOpacity
            style={[styles.payTypeButton, payType === 'hourly' && styles.payTypeButtonActive]}
            onPress={() => setPayType('hourly')}
          >
            <Text style={[styles.payTypeButtonText, payType === 'hourly' && styles.payTypeButtonTextActive]}>
              Hourly
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.payTypeButton, payType === 'salary' && styles.payTypeButtonActive]}
            onPress={() => setPayType('salary')}
          >
            <Text style={[styles.payTypeButtonText, payType === 'salary' && styles.payTypeButtonTextActive]}>
              Salary
            </Text>
          </TouchableOpacity>
        </View>
        {payType === 'hourly' ? (
          <TextInput
            style={styles.input}
            placeholder="Hourly Rate"
            value={hourlyRate}
            onChangeText={setHourlyRate}
            keyboardType="decimal-pad"
          />
        ) : (
          <TextInput
            style={styles.input}
            placeholder="Annual Salary"
            value={salary}
            onChangeText={setSalary}
            keyboardType="decimal-pad"
          />
        )}
        <TouchableOpacity
          style={styles.datePicker}
          onPress={() => setShowHireDatePicker(true)}
        >
          <Text style={styles.datePickerText}>
            {hireDate ? hireDate.toLocaleDateString() : 'Hire Date (optional)'}
          </Text>
        </TouchableOpacity>
        {showHireDatePicker && (
          <DateTimePicker
            value={hireDate || new Date()}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={(event, selectedDate) => {
              if (Platform.OS === 'android') {
                setShowHireDatePicker(false);
              }
              if (selectedDate) {
                setHireDate(selectedDate);
              }
              if (Platform.OS === 'ios') {
                // Keep picker open on iOS
              }
            }}
            maximumDate={new Date()}
          />
        )}
        {Platform.OS === 'ios' && showHireDatePicker && (
          <TouchableOpacity
            style={styles.doneButton}
            onPress={() => setShowHireDatePicker(false)}
          >
            <Text style={styles.doneButtonText}>Done</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Address */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Address</Text>
        <TextInput
          style={styles.input}
          placeholder="Address Line 1"
          value={addressLine1}
          onChangeText={setAddressLine1}
        />
        <TextInput
          style={styles.input}
          placeholder="Address Line 2"
          value={addressLine2}
          onChangeText={setAddressLine2}
        />
        <View style={styles.row}>
          <TextInput
            style={[styles.input, styles.halfInput]}
            placeholder="City"
            value={city}
            onChangeText={setCity}
          />
          <TextInput
            style={[styles.input, styles.halfInput]}
            placeholder="State"
            value={state}
            onChangeText={setState}
          />
        </View>
        <TextInput
          style={styles.input}
          placeholder="Postal Code"
          value={postalCode}
          onChangeText={setPostalCode}
        />
      </View>

      {/* Emergency Contact */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Emergency Contact</Text>
        <TextInput
          style={styles.input}
          placeholder="Contact Name"
          value={emergencyContactName}
          onChangeText={setEmergencyContactName}
        />
        <TextInput
          style={styles.input}
          placeholder="Contact Phone"
          value={emergencyContactPhone}
          onChangeText={setEmergencyContactPhone}
          keyboardType="phone-pad"
        />
      </View>

      {/* Status (Edit Mode Only) */}
      {isEditMode && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Status</Text>
          <View style={styles.switchContainer}>
            <Text style={styles.switchLabel}>Active</Text>
            <Switch
              value={isActive}
              onValueChange={setIsActive}
              trackColor={{ false: '#767577', true: '#34C759' }}
            />
          </View>
        </View>
      )}

      {/* Save Button */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.saveButton, loading && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveButtonText}>
              {isEditMode ? 'Update Employee' : 'Create Employee'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  section: {
    backgroundColor: '#fff',
    padding: 20,
    marginTop: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e0e0e0',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  input: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#333',
    marginBottom: 12,
  },
  label: {
    fontSize: 16,
    color: '#666',
    marginBottom: 8,
  },
  roleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
  },
  roleButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  roleButtonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  roleButtonText: {
    fontSize: 16,
    color: '#666',
    fontWeight: '500',
  },
  roleButtonTextActive: {
    color: '#fff',
  },
  payTypeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  payTypeButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  payTypeButtonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  payTypeButtonText: {
    fontSize: 16,
    color: '#666',
    fontWeight: '500',
  },
  payTypeButtonTextActive: {
    color: '#fff',
  },
  datePicker: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 12,
  },
  datePickerText: {
    fontSize: 16,
    color: '#333',
  },
  doneButton: {
    backgroundColor: '#007AFF',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  doneButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  halfInput: {
    flex: 1,
  },
  switchContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  switchLabel: {
    fontSize: 16,
    color: '#333',
  },
  footer: {
    padding: 20,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  saveButton: {
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

