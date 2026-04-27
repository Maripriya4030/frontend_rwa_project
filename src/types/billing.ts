// =============================================================================
// types/billing.ts — TypeScript interfaces for Module 2: Maintenance Billing
//
// Mirrors the C# DTOs in RwaPortal/Dtos/Billing/
// =============================================================================

export type BillStatus = "pending" | "paid" | "overdue" | "partial";

/** One row in the billing table — from GET /api/billing */
export interface Bill {
  id: string;
  flatNumber: string;
  blockName: string;
  ownerName: string;
  maintenanceAmount: number;
  waterCharges: number;
  parkingCharges: number;
  sinkingFund: number;
  lateFee: number;
  totalAmount: number;
  dueDate: string;         // ISO date string e.g. "2026-04-05"
  status: BillStatus;
  remindersSent: number;
  lastReminderDate: string | null;
}

export interface BillSummary {
  totalBilled: number;
  totalCollected: number;
  totalPending: number;
  totalOverdue: number;
  collectionRate: number;  // percentage 0-100
}

export interface BillsPagination {
  currentPage: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

/** Full response from GET /api/billing */
export interface BillsResponse {
  data: Bill[];
  pagination: BillsPagination;
  summary: BillSummary;
}

/** Body for POST /api/billing/generate */
export interface GenerateBillsRequest {
  billingMonth: number;      // 1-12
  billingYear: number;
  maintenanceRate: number;   // ₹ per sq.ft
  waterCharges: number;      // flat rate per flat
  sinkingFundRate: number;   // ₹ per sq.ft
}

/** Response from POST /api/billing/generate */
export interface GenerateBillsResponse {
  message: string;
  totalBills: number;
  totalAmount: number;
  billingMonth: string;      // e.g. "March 2026"
}

// Result union types
export type BillsResult =
  | { success: true;  data: BillsResponse }
  | { success: false; error: string };

export type GenerateResult =
  | { success: true;  data: GenerateBillsResponse }
  | { success: false; error: string };

export type SimpleResult =
  | { success: true;  message: string }
  | { success: false; error: string };
