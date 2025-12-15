/**
 * TypeScript types for the mobile app
 */

export interface User {
  id: string;
  email: string;
  name: string;
  phone?: string;
  role: 'admin' | 'staff';
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  name: string;
  phone?: string;
  primaryEmail?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Job {
  id: string;
  jobNumber?: string;
  customerId: string;
  status: 'lead' | 'estimating' | 'scheduled' | 'working' | 'complete' | 'invoiced' | 'paid' | 'cancelled';
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  jobSiteAddressLine1: string;
  jobSiteAddressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  notes?: string;
  scheduledFor?: string;
  scheduledDuration?: number;
  estimatedTravelTime?: number;
  calendarEventId?: string;
  calendarSyncStatus?: 'pending' | 'synced' | 'error' | null;
  materials?: any[]; // JobMaterial[]
  createdAt: string;
  updatedAt: string;
  customer?: Customer;
}

export interface Quote {
  id: string;
  quoteNumber: string;
  jobId: string;
  billingProfileId?: string;
  status: 'draft' | 'pending_approval' | 'approved' | 'sent' | 'accepted' | 'rejected' | 'expired';
  version: number;
  subtotal: number;
  tax: number;
  total: number;
  lineItemsJson?: any;
  showLineItems: boolean;
  laborHours?: number;
  laborRate?: number;
  laborTotal?: number;
  materialMarkup?: number;
  serviceFee?: number;
  minimumCharge?: number;
  expiresAt?: string;
  sentAt?: string;
  approvedAt?: string;
  acceptedAt?: string;
  rejectedAt?: string;
  notes?: string;
  aiInterpretationJson?: any;
  createdAt: string;
  updatedAt: string;
  job?: Job;
  billingProfile?: any;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  jobId: string;
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'void';
  subtotal: number;
  total: number;
  createdAt: string;
  updatedAt: string;
  job?: Job;
}

export interface ApiResponse<T> {
  data: T;
  message?: string;
}

export interface Part {
  id: string;
  name: string;
  description?: string;
  partNumber?: string;
  category?: string;
  defaultUnit?: string;
  isCommon: boolean;
  isTruckStock: boolean;
  metadataJson?: any;
  createdAt: string;
  updatedAt: string;
  _count?: {
    supplierParts: number;
    jobMaterials: number;
  };
}

export interface Supplier {
  id: string;
  name: string;
  contactName?: string;
  phone?: string;
  email?: string;
  address?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SupplierPart {
  id: string;
  partId: string;
  supplierId: string;
  supplierSku: string;
  supplierDescription?: string;
  lastCost?: number;
  pricingJson?: any;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  part?: Part;
  supplier?: Supplier;
}

export interface JobMaterial {
  id: string;
  jobId: string;
  partId: string;
  quantity: number;
  unit?: string;
  source: 'TRUCK_STOCK' | 'PURCHASE_ORDER' | 'OTHER';
  purchaseOrderId?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  part?: Part;
  purchaseOrder?: {
    id: string;
    poNumber: string;
    supplier?: {
      id: string;
      name: string;
    };
  };
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  jobId?: string;
  status: 'draft' | 'issued' | 'received' | 'cancelled';
  issuedAt?: string;
  expectedAt?: string;
  receivedAt?: string;
  totalCost?: number;
  createdAt: string;
  updatedAt: string;
  supplier?: Supplier;
  job?: Job;
  jobMaterials?: JobMaterial[];
}

export interface ApiError {
  error: {
    code: string;
    message: string;
  };
}

