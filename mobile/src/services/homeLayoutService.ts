/**
 * Home Layout Service
 * Manages custom home screen layout and menu item configuration
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

export interface MenuItem {
  id: string;
  title: string;
  icon: string;
  screen: string;
  color: string;
  tab: boolean;
  visible: boolean;
  order: number;
}

const STORAGE_KEY = '@service_department:home_layout';
const DEFAULT_ITEMS: MenuItem[] = [
  { id: 'jobs', title: 'Jobs', icon: '📋', screen: 'Jobs', color: '#007AFF', tab: true, visible: true, order: 0 },
  { id: 'customers', title: 'Customers', icon: '👥', screen: 'Customers', color: '#34C759', tab: true, visible: true, order: 1 },
  { id: 'quotes', title: 'Quotes', icon: '💰', screen: 'Quotes', color: '#FF9500', tab: false, visible: true, order: 2 },
  { id: 'invoices', title: 'Invoices', icon: '📄', screen: 'Invoices', color: '#5856D6', tab: false, visible: true, order: 3 },
  { id: 'purchase-orders', title: 'Purchase Orders', icon: '🛒', screen: 'PurchaseOrders', color: '#FF9500', tab: false, visible: true, order: 4 },
  { id: 'supplier-invoices', title: 'Supplier Invoices', icon: '🧾', screen: 'SupplierInvoices', color: '#FF9500', tab: false, visible: true, order: 5 },
  { id: 'payment-schedule', title: 'Payment Schedule', icon: '💳', screen: 'PaymentSchedule', color: '#34C759', tab: false, visible: true, order: 6 },
  { id: 'schedule-payments', title: 'Schedule Payments', icon: '📅', screen: 'SchedulePayment', color: '#007AFF', tab: false, visible: true, order: 7 },
  { id: 'payment-history', title: 'Payment History', icon: '📊', screen: 'PaymentHistory', color: '#5856D6', tab: false, visible: true, order: 8 },
  { id: 'compliance', title: 'Compliance', icon: '📋', screen: 'ComplianceItems', color: '#FF9500', tab: false, visible: true, order: 9 },
  { id: 'materials', title: 'Materials', icon: '🔧', screen: 'Parts', color: '#FF2D55', tab: false, visible: true, order: 10 },
  { id: 'schedule', title: 'Schedule', icon: '📅', screen: 'Schedule', color: '#AF52DE', tab: false, visible: true, order: 11 },
  { id: 'intake', title: 'Intake', icon: '📝', screen: 'IntakeForm', color: '#FF9500', tab: false, visible: true, order: 12 },
  { id: 'send-intake-link', title: 'Send Intake Link', icon: '📲', screen: 'GenerateIntakeLink', color: '#34C759', tab: false, visible: true, order: 13 },
  { id: 'approvals', title: 'Approvals', icon: '✅', screen: 'Approvals', color: '#FF3B30', tab: false, visible: true, order: 14 },
  { id: 'receipts', title: 'Receipts', icon: '🧾', screen: 'Receipts', color: '#34C759', tab: false, visible: true, order: 15 },
  { id: 'employees', title: 'Employees', icon: '👷', screen: 'Employees', color: '#007AFF', tab: false, visible: true, order: 16 },
  { id: 'ai-agents', title: 'AI Agents', icon: '🤖', screen: 'AIAgentsSettings', color: '#AF52DE', tab: false, visible: true, order: 17 },
];

export const homeLayoutService = {
  /**
   * Get saved layout or return default
   */
  async getLayout(isAdmin: boolean): Promise<MenuItem[]> {
    try {
      const saved = await AsyncStorage.getItem(STORAGE_KEY);
      if (saved) {
        const items: MenuItem[] = JSON.parse(saved);
        // Filter admin-only items if not admin
        return items
          .filter(item => {
            if (!isAdmin && (item.id === 'approvals' || item.id === 'employees' || item.id === 'ai-agents')) {
              return false;
            }
            return item.visible;
          })
          .sort((a, b) => a.order - b.order);
      }
    } catch (error) {
      console.error('Error loading home layout:', error);
    }

    // Return default layout filtered by role
    return DEFAULT_ITEMS
      .filter(item => {
        if (!isAdmin && (item.id === 'approvals' || item.id === 'employees' || item.id === 'ai-agents')) {
          return false;
        }
        return item.visible;
      })
      .sort((a, b) => a.order - b.order);
  },

  /**
   * Save custom layout
   */
  async saveLayout(items: MenuItem[]): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (error) {
      console.error('Error saving home layout:', error);
      throw error;
    }
  },

  /**
   * Reset to default layout
   */
  async resetLayout(): Promise<void> {
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.error('Error resetting home layout:', error);
      throw error;
    }
  },

  /**
   * Get default items (for reference)
   */
  getDefaultItems(): MenuItem[] {
    return [...DEFAULT_ITEMS];
  },
};

