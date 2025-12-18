/**
 * Employee Detail Screen
 * View employee details, licenses, time cards, and job assignments
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';
import { employeeService, Employee, EmployeeLicense, TimeCard, JobAssignment } from '../services/employeeService';
import { useAuth } from '../context/AuthContext';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function EmployeeDetailScreen() {
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const { employeeId } = route.params as { employeeId: string };
  const { isAdmin, user } = useAuth();

  const [employee, setEmployee] = useState<Employee | null>(null);
  const [licenses, setLicenses] = useState<EmployeeLicense[]>([]);
  const [timeCards, setTimeCards] = useState<TimeCard[]>([]);
  const [assignments, setAssignments] = useState<JobAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'licenses' | 'timecards' | 'assignments'>('overview');

  useEffect(() => {
    loadEmployee();
  }, [employeeId]);

  const loadEmployee = async () => {
    try {
      const [emp, lic, tc, assign] = await Promise.all([
        employeeService.getEmployee(employeeId),
        employeeService.getLicenses(employeeId),
        employeeService.getTimeCards(employeeId, {
          startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        }),
        employeeService.getJobAssignments(employeeId),
      ]);
      setEmployee(emp);
      setLicenses(lic);
      setTimeCards(tc);
      setAssignments(assign);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to load employee');
      navigation.goBack();
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadEmployee();
  };

  const handleClockIn = async () => {
    try {
      await employeeService.clockIn(employeeId);
      Alert.alert('Success', 'Clocked in successfully');
      loadEmployee();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to clock in');
    }
  };

  const handleClockOut = async (timeCardId: string) => {
    try {
      await employeeService.clockOut(employeeId, timeCardId);
      Alert.alert('Success', 'Clocked out successfully');
      loadEmployee();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error?.message || 'Failed to clock out');
    }
  };

  const getActiveTimeCard = () => {
    return timeCards.find(tc => !tc.clockOutAt);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  if (!employee) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Employee not found</Text>
      </View>
    );
  }

  const activeTimeCard = getActiveTimeCard();
  const canEdit = isAdmin || user?.id === employeeId;

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.name}>{employee.name}</Text>
          <Text style={styles.email}>{employee.email}</Text>
          {employee.employeeId && (
            <Text style={styles.employeeId}>ID: {employee.employeeId}</Text>
          )}
        </View>
        <View style={[styles.roleBadge, { backgroundColor: employee.role === 'admin' ? '#FF3B30' : '#007AFF' }]}>
          <Text style={styles.roleText}>{employee.role.toUpperCase()}</Text>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'overview' && styles.tabActive]}
          onPress={() => setActiveTab('overview')}
        >
          <Text style={[styles.tabText, activeTab === 'overview' && styles.tabTextActive]}>Overview</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'licenses' && styles.tabActive]}
          onPress={() => setActiveTab('licenses')}
        >
          <Text style={[styles.tabText, activeTab === 'licenses' && styles.tabTextActive]}>Licenses</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'timecards' && styles.tabActive]}
          onPress={() => setActiveTab('timecards')}
        >
          <Text style={[styles.tabText, activeTab === 'timecards' && styles.tabTextActive]}>Time Cards</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'assignments' && styles.tabActive]}
          onPress={() => setActiveTab('assignments')}
        >
          <Text style={[styles.tabText, activeTab === 'assignments' && styles.tabTextActive]}>Jobs</Text>
        </TouchableOpacity>
      </View>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <View>
          {/* Payroll Info */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Payroll Information</Text>
            {employee.payType && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Pay Type:</Text>
                <Text style={styles.infoValue}>{employee.payType}</Text>
              </View>
            )}
            {employee.hourlyRate && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Hourly Rate:</Text>
                <Text style={styles.infoValue}>${employee.hourlyRate.toFixed(2)}/hr</Text>
              </View>
            )}
            {employee.salary && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Salary:</Text>
                <Text style={styles.infoValue}>${employee.salary.toFixed(2)}</Text>
              </View>
            )}
            {employee.hireDate && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Hire Date:</Text>
                <Text style={styles.infoValue}>{new Date(employee.hireDate).toLocaleDateString()}</Text>
              </View>
            )}
          </View>

          {/* Contact Info */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Contact Information</Text>
            {employee.phone && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Phone:</Text>
                <Text style={styles.infoValue}>{employee.phone}</Text>
              </View>
            )}
            {employee.addressLine1 && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Address:</Text>
                <Text style={styles.infoValue}>
                  {employee.addressLine1}
                  {employee.addressLine2 && `\n${employee.addressLine2}`}
                  {employee.city && `\n${employee.city}, ${employee.state} ${employee.postalCode}`}
                </Text>
              </View>
            )}
            {employee.emergencyContactName && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Emergency Contact:</Text>
                <Text style={styles.infoValue}>
                  {employee.emergencyContactName}
                  {employee.emergencyContactPhone && ` - ${employee.emergencyContactPhone}`}
                </Text>
              </View>
            )}
          </View>

          {/* Quick Stats */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Quick Stats</Text>
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{licenses.length}</Text>
                <Text style={styles.statLabel}>Licenses</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{timeCards.length}</Text>
                <Text style={styles.statLabel}>Time Cards (30d)</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{assignments.length}</Text>
                <Text style={styles.statLabel}>Job Assignments</Text>
              </View>
            </View>
          </View>
        </View>
      )}

      {/* Licenses Tab */}
      {activeTab === 'licenses' && (
        <View>
          {isAdmin && (
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => navigation.navigate('CreateEmployee', { employeeId })}
            >
              <Text style={styles.addButtonText}>+ Add License</Text>
            </TouchableOpacity>
          )}
          {licenses.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>No licenses found</Text>
            </View>
          ) : (
            licenses.map((license) => (
              <View key={license.id} style={styles.licenseItem}>
                <View style={styles.licenseHeader}>
                  <Text style={styles.licenseType}>{license.licenseType}</Text>
                  {new Date(license.expirationDate) < new Date() && (
                    <Text style={styles.expiredLabel}>EXPIRED</Text>
                  )}
                </View>
                <Text style={styles.licenseNumber}>{license.licenseNumber}</Text>
                {license.issuingState && (
                  <Text style={styles.licenseDetail}>State: {license.issuingState}</Text>
                )}
                <Text style={styles.licenseDetail}>
                  Expires: {new Date(license.expirationDate).toLocaleDateString()}
                </Text>
              </View>
            ))
          )}
        </View>
      )}

      {/* Time Cards Tab */}
      {activeTab === 'timecards' && (
        <View>
          {/* Clock In/Out */}
          {canEdit && (
            <View style={styles.section}>
              {activeTimeCard ? (
                <TouchableOpacity
                  style={styles.clockButton}
                  onPress={() => handleClockOut(activeTimeCard.id)}
                >
                  <Text style={styles.clockButtonText}>Clock Out</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[styles.clockButton, styles.clockInButton]}
                  onPress={handleClockIn}
                >
                  <Text style={styles.clockButtonText}>Clock In</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {timeCards.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>No time cards found</Text>
            </View>
          ) : (
            timeCards.map((tc) => (
              <View key={tc.id} style={styles.timeCardItem}>
                <View style={styles.timeCardHeader}>
                  <Text style={styles.timeCardDate}>
                    {new Date(tc.clockInAt).toLocaleDateString()}
                  </Text>
                  {tc.isApproved ? (
                    <Text style={styles.approvedLabel}>APPROVED</Text>
                  ) : (
                    <Text style={styles.pendingLabel}>PENDING</Text>
                  )}
                </View>
                <Text style={styles.timeCardTime}>
                  {new Date(tc.clockInAt).toLocaleTimeString()} -{' '}
                  {tc.clockOutAt ? new Date(tc.clockOutAt).toLocaleTimeString() : 'Active'}
                </Text>
                {tc.totalMinutes && (
                  <Text style={styles.timeCardHours}>
                    {Math.floor(tc.totalMinutes / 60)}h {tc.totalMinutes % 60}m
                  </Text>
                )}
                {tc.job && (
                  <Text style={styles.timeCardJob}>
                    Job: {tc.job.jobNumber || 'N/A'}
                  </Text>
                )}
              </View>
            ))
          )}
        </View>
      )}

      {/* Assignments Tab */}
      {activeTab === 'assignments' && (
        <View>
          {assignments.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>No job assignments found</Text>
            </View>
          ) : (
            assignments.map((assignment) => (
              <TouchableOpacity
                key={assignment.id}
                style={styles.assignmentItem}
                onPress={() => navigation.navigate('JobDetail', { jobId: assignment.jobId })}
              >
                <Text style={styles.assignmentJob}>
                  {assignment.job?.jobNumber || 'N/A'}
                </Text>
                {assignment.job?.customer && (
                  <Text style={styles.assignmentCustomer}>
                    {assignment.job.customer.name}
                  </Text>
                )}
                {assignment.role && (
                  <Text style={styles.assignmentRole}>Role: {assignment.role}</Text>
                )}
                <Text style={styles.assignmentDate}>
                  Assigned: {new Date(assignment.assignedAt).toLocaleDateString()}
                </Text>
              </TouchableOpacity>
            ))
          )}
        </View>
      )}

      {/* Actions */}
      {isAdmin && (
        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => navigation.navigate('CreateEmployee', { employeeId })}
          >
            <Text style={styles.actionButtonText}>Edit Employee</Text>
          </TouchableOpacity>
        </View>
      )}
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
  header: {
    backgroundColor: '#fff',
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  name: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  email: {
    fontSize: 16,
    color: '#666',
    marginBottom: 4,
  },
  employeeId: {
    fontSize: 14,
    color: '#999',
  },
  roleBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  roleText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: '#007AFF',
  },
  tabText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  tabTextActive: {
    color: '#007AFF',
    fontWeight: '600',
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
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  infoLabel: {
    fontSize: 16,
    color: '#666',
  },
  infoValue: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
    flex: 1,
    textAlign: 'right',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#007AFF',
  },
  statLabel: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  addButton: {
    backgroundColor: '#007AFF',
    padding: 16,
    margin: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  addButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  empty: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
  },
  licenseItem: {
    backgroundColor: '#fff',
    padding: 16,
    marginHorizontal: 12,
    marginTop: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  licenseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  licenseType: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  expiredLabel: {
    fontSize: 12,
    color: '#FF3B30',
    fontWeight: '600',
  },
  licenseNumber: {
    fontSize: 16,
    color: '#666',
    marginBottom: 4,
  },
  licenseDetail: {
    fontSize: 14,
    color: '#999',
  },
  clockButton: {
    backgroundColor: '#FF3B30',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  clockInButton: {
    backgroundColor: '#34C759',
  },
  clockButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  timeCardItem: {
    backgroundColor: '#fff',
    padding: 16,
    marginHorizontal: 12,
    marginTop: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  timeCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  timeCardDate: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  approvedLabel: {
    fontSize: 12,
    color: '#34C759',
    fontWeight: '600',
  },
  pendingLabel: {
    fontSize: 12,
    color: '#FF9500',
    fontWeight: '600',
  },
  timeCardTime: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  timeCardHours: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
    marginTop: 4,
  },
  timeCardJob: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  assignmentItem: {
    backgroundColor: '#fff',
    padding: 16,
    marginHorizontal: 12,
    marginTop: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  assignmentJob: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  assignmentCustomer: {
    fontSize: 16,
    color: '#666',
    marginBottom: 4,
  },
  assignmentRole: {
    fontSize: 14,
    color: '#999',
    marginBottom: 4,
  },
  assignmentDate: {
    fontSize: 12,
    color: '#999',
  },
  actions: {
    padding: 20,
  },
  actionButton: {
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  errorText: {
    fontSize: 16,
    color: '#FF3B30',
  },
});









