// =============================================================================
// types/vendors.ts — Vendor & Staff module types
// =============================================================================

export interface Vendor {
  id: string;
  name: string;
  category: string;
  phone: string;
  email: string | null;
  address: string | null;
  contactPerson: string | null;
  gstNumber: string | null;
  averageRating: number;
  totalRatings: number;
  totalWorkOrders: number;
  isActive: boolean;
  isBlacklisted: boolean;
  blacklistReason: string | null;
  createdAt: string;
}

export interface VendorStats {
  total: number;
  active: number;
  blacklisted: number;
  pendingWorkOrders: number;
  completedThisMonth: number;
  totalRevenueThisMonth: number;
}

export interface WorkOrderInvoice {
  id: string;
  invoiceNumber: string | null;
  amount: number;
  gstAmount: number;
  totalAmount: number;
  status: string;
  submittedAt: string;
  paidAt: string | null;
  remarks: string | null;
}

export interface WorkOrder {
  id: string;
  vendorId: string;
  vendorName: string;
  vendorCategory: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  estimatedCost: number;
  actualCost: number | null;
  qualityRating: number | null;
  scheduledDate: string;
  completedAt: string | null;
  approvedBy: string | null;
  createdBy: string;
  createdAt: string;
  invoice: WorkOrderInvoice | null;
}

export interface VendorVisit {
  id: string;
  vendorId: string;
  vendorName: string;
  workOrderId: string | null;
  workOrderTitle: string | null;
  purpose: string;
  checkInTime: string;
  checkOutTime: string | null;
  durationMinutes: number | null;
  loggedByName: string;
}

// ── Request types ─────────────────────────────────────────────────────────────

export interface CreateVendorRequest {
  vendorName: string;
  category: string;
  phone: string;
  contactPerson?: string;
  email?: string;
  address?: string;
  gstin?: string;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
}

export interface BlacklistVendorRequest {
  reason: string;
}

export interface RateVendorRequest {
  rating: number;
  comment?: string;
}

export interface CreateWorkOrderRequest {
  vendorId: string;
  workType: string;
  description: string;
  priority: string;
  estimatedCost: number;
  scheduledDate: string;
}

export interface CompleteWorkOrderRequest {
  actualCost: number;
  qualityRating: number;
  notes?: string;
}

export interface SubmitInvoiceRequest {
  invoiceNumber: string;
  invoiceDate: string;
  subTotal: number;
  gstPercent: number;
  paymentTerms?: string;
}

export interface LogVendorVisitRequest {
  vendorId: string;
  workOrderId?: string;
  technicianName: string;
  technicianPhone?: string;
  gateNumber?: string;
}

// ── Result types ──────────────────────────────────────────────────────────────

export type VendorListResult =
  | { success: true; data: Vendor[]; total: number }
  | { success: false; error: string };

export type VendorResult =
  | { success: true; data: Vendor }
  | { success: false; error: string };

export type VendorStatsResult =
  | { success: true; data: VendorStats }
  | { success: false; error: string };

export type WorkOrderListResult =
  | { success: true; data: WorkOrder[]; total: number }
  | { success: false; error: string };

export type WorkOrderResult =
  | { success: true; data: WorkOrder }
  | { success: false; error: string };

export type VendorVisitListResult =
  | { success: true; data: VendorVisit[] }
  | { success: false; error: string };

export type VendorVisitResult =
  | { success: true; data: VendorVisit }
  | { success: false; error: string };

export type VendorSimpleResult =
  | { success: true; message: string }
  | { success: false; error: string };
