/**
 * Navigation types for React Navigation
 */

import { NavigatorScreenParams } from '@react-navigation/native';

export type RootStackParamList = {
  Main: NavigatorScreenParams<MainTabParamList>;
  Login: undefined;
  JobDetail: { jobId: string };
  CreateJob: { jobId?: string; customerId?: string } | undefined;
  EditJob: { jobId: string };
  CustomerDetail: { customerId: string };
  CreateCustomer: { customerId?: string } | undefined;
  EditCustomer: { customerId: string } | { customerId?: string } | undefined;
  Quotes: undefined;
  QuoteDetail: { quoteId: string };
  GenerateQuote: { jobId: string };
  Invoices: undefined;
  InvoiceDetail: { invoiceId: string };
  Approvals: undefined;
  Parts: undefined;
  PartDetail: { partId: string };
  Suppliers: undefined;
  SupplierDetail: { supplierId: string };
  SupplierParts: { supplierId: string };
  CreatePurchaseOrder: { supplierId?: string; jobId?: string; preSelectedPartId?: string; poId?: string };
  PurchaseOrders: undefined;
  PurchaseOrderDetail: { poId: string };
  JobMaterials: { jobId: string };
  AddMaterial: { jobId: string; materialId?: string };
  Schedule: undefined;
  ScheduleJob: { jobId: string };
  IntakeForm: { intakeId?: string } | undefined;
  GenerateIntakeLink: undefined;
  BillingProfiles: { customerId?: string } | undefined;
  BillingProfileDetail: { profileId: string; customerId: string };
  CreateBillingProfile: { customerId: string; profileId?: string };
  SupplierInvoices: undefined;
  SupplierInvoiceDetail: { invoiceId: string };
  CreateSupplierInvoice: { supplierId?: string; poId?: string } | undefined;
  PaymentSchedule: undefined;
  SchedulePayment: undefined;
  PaymentHistory: undefined;
  ComplianceItems: undefined;
  ComplianceItemDetail: { itemId: string };
  PDFViewer: { url: string; title?: string };
  Employees: undefined;
  EmployeeDetail: { employeeId: string };
  CreateEmployee: { employeeId?: string } | undefined;
  TimeCards: { employeeId: string };
  AIAgentsSettings: undefined;
  Receipts: undefined;
  UploadReceipt: undefined;
  ReceiptDetail: { receiptId: string };
};

export type MainTabParamList = {
  Home: undefined;
  Jobs: undefined;
  Customers: undefined;
};

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}

