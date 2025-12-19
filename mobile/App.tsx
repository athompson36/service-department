/**
 * Main App Component
 */

import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { useComplianceNotifications } from './src/hooks/useComplianceNotifications';
import { usePushNotifications } from './src/hooks/usePushNotifications';
import { offlineErrorHandler } from './src/services/offlineErrorHandler';
import { offlineService } from './src/services/offlineService';
import LoginScreen from './src/screens/LoginScreen';
import HomeScreen from './src/screens/HomeScreen';
import JobsScreen from './src/screens/JobsScreen';
import JobDetailScreen from './src/screens/JobDetailScreen';
import CreateJobScreen from './src/screens/CreateJobScreen';
import CustomersScreen from './src/screens/CustomersScreen';
import CustomerDetailScreen from './src/screens/CustomerDetailScreen';
import CreateCustomerScreen from './src/screens/CreateCustomerScreen';
import QuotesScreen from './src/screens/QuotesScreen';
import QuoteDetailScreen from './src/screens/QuoteDetailScreen';
import GenerateQuoteScreen from './src/screens/GenerateQuoteScreen';
import InvoicesScreen from './src/screens/InvoicesScreen';
import InvoiceDetailScreen from './src/screens/InvoiceDetailScreen';
import ApprovalsScreen from './src/screens/ApprovalsScreen';
import PartsScreen from './src/screens/PartsScreen';
import PartDetailScreen from './src/screens/PartDetailScreen';
import SuppliersScreen from './src/screens/SuppliersScreen';
import SupplierDetailScreen from './src/screens/SupplierDetailScreen';
import SupplierPartsScreen from './src/screens/SupplierPartsScreen';
import CreatePurchaseOrderScreen from './src/screens/CreatePurchaseOrderScreen';
import PurchaseOrdersScreen from './src/screens/PurchaseOrdersScreen';
import PurchaseOrderDetailScreen from './src/screens/PurchaseOrderDetailScreen';
import JobMaterialsScreen from './src/screens/JobMaterialsScreen';
import AddMaterialScreen from './src/screens/AddMaterialScreen';
import ScheduleScreen from './src/screens/ScheduleScreen';
import ScheduleJobScreen from './src/screens/ScheduleJobScreen';
import IntakeFormScreen from './src/screens/IntakeFormScreen';
import GenerateIntakeLinkScreen from './src/screens/GenerateIntakeLinkScreen';
import BillingProfilesScreen from './src/screens/BillingProfilesScreen';
import BillingProfileDetailScreen from './src/screens/BillingProfileDetailScreen';
import CreateBillingProfileScreen from './src/screens/CreateBillingProfileScreen';
import SupplierInvoicesScreen from './src/screens/SupplierInvoicesScreen';
import SupplierInvoiceDetailScreen from './src/screens/SupplierInvoiceDetailScreen';
import CreateSupplierInvoiceScreen from './src/screens/CreateSupplierInvoiceScreen';
import PaymentScheduleScreen from './src/screens/PaymentScheduleScreen';
import SchedulePaymentScreen from './src/screens/SchedulePaymentScreen';
import PaymentHistoryScreen from './src/screens/PaymentHistoryScreen';
import ComplianceItemsScreen from './src/screens/ComplianceItemsScreen';
import ComplianceItemDetailScreen from './src/screens/ComplianceItemDetailScreen';
import PDFViewerScreen from './src/screens/PDFViewerScreen';
import EmployeesScreen from './src/screens/EmployeesScreen';
import EmployeeDetailScreen from './src/screens/EmployeeDetailScreen';
import CreateEmployeeScreen from './src/screens/CreateEmployeeScreen';
import AIAgentsSettingsScreen from './src/screens/AIAgentsSettingsScreen';
import ReceiptsScreen from './src/screens/ReceiptsScreen';
import UploadReceiptScreen from './src/screens/UploadReceiptScreen';
import ReceiptDetailScreen from './src/screens/ReceiptDetailScreen';
import MasterAIChat from './src/components/MasterAIChat';
import { OfflineIndicator } from './src/components/OfflineIndicator';
import { QueuedErrorsIndicator } from './src/components/QueuedErrorsIndicator';
import { ActivityIndicator, View, StyleSheet } from 'react-native';
import React from 'react';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

// Wrapper component that calls the compliance notifications hook
// This must be inside NavigationContainer, so we wrap MainTabs
function MainTabsWithNotifications() {
  // Set up compliance reminder notifications (must be inside NavigationContainer)
  useComplianceNotifications();
  
  // Set up push notifications
  usePushNotifications();
  
  // Initialize offline services
  React.useEffect(() => {
    offlineService.init();
    offlineErrorHandler.init();
    
    return () => {
      offlineService.cleanup();
      offlineErrorHandler.cleanup();
    };
  }, []);
  
  return <MainTabs />;
}

function MainTabs() {
  return (
    <Tab.Navigator>
      <Tab.Screen 
        name="Home" 
        component={HomeScreen}
        options={{ title: 'Home', headerShown: Boolean(false) }}
      />
      <Tab.Screen 
        name="Jobs" 
        component={JobsScreen}
        options={{ title: 'Jobs' }}
      />
      <Tab.Screen 
        name="Customers" 
        component={CustomersScreen}
        options={{ title: 'Customers' }}
      />
    </Tab.Navigator>
  );
}

function AppNavigator() {
  const { isAuthenticated, isLoading } = useAuth();

  if (Boolean(isLoading)) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {Boolean(isAuthenticated) && <MasterAIChat />}
      <OfflineIndicator />
      <QueuedErrorsIndicator />
      <Stack.Navigator screenOptions={{ headerShown: Boolean(true) }}>
        {Boolean(isAuthenticated) ? (
          <>
            <Stack.Screen 
              name="Main" 
              component={MainTabsWithNotifications}
              options={{ headerShown: Boolean(false) }}
            />
            <Stack.Screen 
              name="JobDetail" 
              component={JobDetailScreen}
              options={{ title: 'Job Details' }}
            />
            <Stack.Screen 
              name="CreateJob" 
              component={CreateJobScreen}
              options={{ title: 'Create Job' }}
            />
            <Stack.Screen 
              name="EditJob" 
              component={CreateJobScreen} // Reuse create screen for edit
              options={{ title: 'Edit Job' }}
            />
            <Stack.Screen 
              name="CustomerDetail" 
              component={CustomerDetailScreen}
              options={{ title: 'Customer Details' }}
            />
            <Stack.Screen 
              name="CreateCustomer" 
              component={CreateCustomerScreen}
              options={{ title: 'Create Customer' }}
            />
            <Stack.Screen 
              name="EditCustomer" 
              component={CreateCustomerScreen} // Reuse create screen for edit
              options={{ title: 'Edit Customer' }}
            />
            <Stack.Screen 
              name="Quotes" 
              component={QuotesScreen}
              options={{ title: 'Quotes' }}
            />
            <Stack.Screen 
              name="QuoteDetail" 
              component={QuoteDetailScreen}
              options={{ title: 'Quote Details' }}
            />
            <Stack.Screen 
              name="GenerateQuote" 
              component={GenerateQuoteScreen}
              options={{ title: 'Generate Quote' }}
            />
            <Stack.Screen 
              name="Invoices" 
              component={InvoicesScreen}
              options={{ title: 'Invoices' }}
            />
            <Stack.Screen 
              name="InvoiceDetail" 
              component={InvoiceDetailScreen}
              options={{ title: 'Invoice Details' }}
            />
            <Stack.Screen 
              name="Approvals" 
              component={ApprovalsScreen}
              options={{ title: 'Pending Approvals' }}
            />
            <Stack.Screen 
              name="Parts" 
              component={PartsScreen}
              options={{ title: 'Parts' }}
            />
            <Stack.Screen 
              name="PartDetail" 
              component={PartDetailScreen}
              options={{ title: 'Part Details' }}
            />
            <Stack.Screen 
              name="Suppliers" 
              component={SuppliersScreen}
              options={{ title: 'Suppliers' }}
            />
            <Stack.Screen 
              name="SupplierDetail" 
              component={SupplierDetailScreen}
              options={{ title: 'Supplier Details' }}
            />
            <Stack.Screen 
              name="SupplierParts" 
              component={SupplierPartsScreen}
              options={{ title: 'Supplier Parts' }}
            />
            <Stack.Screen 
              name="CreatePurchaseOrder" 
              component={CreatePurchaseOrderScreen}
              options={{ title: 'Create Purchase Order' }}
            />
            <Stack.Screen 
              name="PurchaseOrders" 
              component={PurchaseOrdersScreen}
              options={{ title: 'Purchase Orders' }}
            />
            <Stack.Screen 
              name="PurchaseOrderDetail" 
              component={PurchaseOrderDetailScreen}
              options={{ title: 'Purchase Order Details' }}
            />
            <Stack.Screen 
              name="JobMaterials" 
              component={JobMaterialsScreen}
              options={{ title: 'Job Materials' }}
            />
            <Stack.Screen 
              name="AddMaterial" 
              component={AddMaterialScreen}
              options={{ title: 'Add Material' }}
            />
            <Stack.Screen 
              name="Schedule" 
              component={ScheduleScreen}
              options={{ title: 'Schedule' }}
            />
            <Stack.Screen 
              name="ScheduleJob" 
              component={ScheduleJobScreen}
              options={{ title: 'Schedule Job' }}
            />
            <Stack.Screen 
              name="IntakeForm" 
              component={IntakeFormScreen}
              options={{ title: 'Customer Intake' }}
            />
            <Stack.Screen 
              name="GenerateIntakeLink" 
              component={GenerateIntakeLinkScreen}
              options={{ title: 'Generate Intake Link' }}
            />
            <Stack.Screen 
              name="BillingProfiles" 
              component={BillingProfilesScreen}
              options={{ title: 'Billing Profiles' }}
            />
            <Stack.Screen 
              name="BillingProfileDetail" 
              component={BillingProfileDetailScreen}
              options={{ title: 'Billing Profile Details' }}
            />
            <Stack.Screen 
              name="CreateBillingProfile" 
              component={CreateBillingProfileScreen}
              options={{ title: 'Billing Profile' }}
            />
            <Stack.Screen 
              name="SupplierInvoices" 
              component={SupplierInvoicesScreen}
              options={{ title: 'Supplier Invoices' }}
            />
            <Stack.Screen 
              name="SupplierInvoiceDetail" 
              component={SupplierInvoiceDetailScreen}
              options={{ title: 'Supplier Invoice Details' }}
            />
            <Stack.Screen 
              name="CreateSupplierInvoice" 
              component={CreateSupplierInvoiceScreen}
              options={{ title: 'Create Supplier Invoice' }}
            />
            <Stack.Screen 
              name="PaymentSchedule" 
              component={PaymentScheduleScreen}
              options={{ title: 'Payment Schedule' }}
            />
            <Stack.Screen 
              name="SchedulePayment" 
              component={SchedulePaymentScreen}
              options={{ title: 'Schedule Payments' }}
            />
            <Stack.Screen 
              name="PaymentHistory" 
              component={PaymentHistoryScreen}
              options={{ title: 'Payment History' }}
            />
            <Stack.Screen 
              name="ComplianceItems" 
              component={ComplianceItemsScreen}
              options={{ title: 'Compliance Items' }}
            />
            <Stack.Screen 
              name="ComplianceItemDetail" 
              component={ComplianceItemDetailScreen}
              options={{ title: 'Compliance Item Detail' }}
            />
            <Stack.Screen 
              name="PDFViewer" 
              component={PDFViewerScreen}
              options={{ title: 'PDF Viewer', presentation: 'modal' }}
            />
            <Stack.Screen 
              name="Employees" 
              component={EmployeesScreen}
              options={{ title: 'Employees' }}
            />
            <Stack.Screen 
              name="EmployeeDetail" 
              component={EmployeeDetailScreen}
              options={{ title: 'Employee Details' }}
            />
            <Stack.Screen 
              name="CreateEmployee" 
              component={CreateEmployeeScreen}
              options={{ title: 'Employee' }}
            />
            <Stack.Screen 
              name="AIAgentsSettings" 
              component={AIAgentsSettingsScreen}
              options={{ title: 'AI Agents Settings' }}
            />
            <Stack.Screen 
              name="Receipts" 
              component={ReceiptsScreen}
              options={{ title: 'Receipts' }}
            />
            <Stack.Screen 
              name="UploadReceipt" 
              component={UploadReceiptScreen}
              options={{ title: 'Upload Receipt' }}
            />
            <Stack.Screen 
              name="ReceiptDetail" 
              component={ReceiptDetailScreen}
              options={{ title: 'Receipt Details' }}
            />
          </>
        ) : (
          <Stack.Screen
            name="Login"
            component={LoginScreen}
            options={{ headerShown: Boolean(false) }}
          />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppNavigator />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
});
