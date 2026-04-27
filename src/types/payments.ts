// =============================================================================
// types/payments.ts — TypeScript interfaces for Module 3: Payments & Financial
//
// Mirrors the C# DTOs in RwaPortal/Dtos/Payments/
// =============================================================================

export type PaymentMethod = "razorpay" | "upi" | "cash" | "cheque" | "bank_transfer";
export type PaymentStatus = "paid" | "pending" | "overdue" | "late";

/** One row in the payment history table */
export interface PaymentRecord {
  id: string;
  billId: string;
  flatId: string;
  flatNumber: string;
  blockName: string;
  ownerName: string;
  month: string;              // "Mar 2026"
  amount: number;
  dueDate: string;            // ISO date "2026-04-05"
  paidDate: string | null;    // ISO date or null if unpaid
  method: PaymentMethod | null;
  receiptNumber: string | null;  // "#REC-445"
  status: PaymentStatus;
}

/** Payment summary stats for resident or admin */
export interface PaymentSummary {
  totalPaid: number;
  outstanding: number;
  onTimeRate: number;         // percentage 0–100
  financialYear: string;      // "FY 2025-26"
}

/** Full response from GET /api/payments */
export interface PaymentsResponse {
  payments: PaymentRecord[];
  summary: PaymentSummary;
  total: number;
  page: number;
  pageSize: number;
}

/** Response from POST /api/payments/razorpay/create-order */
export interface RazorpayOrder {
  orderId: string;            // rzp_order_xxx
  amount: number;             // in paise
  currency: string;           // "INR"
  keyId: string;              // Razorpay publishable key
  billId: string;
  flatNumber: string;
  ownerName: string;
  email: string;
  phone: string;
}

/** Body for POST /api/payments/razorpay/verify */
export interface RazorpayVerifyRequest {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  billId: string;
}

/** Body for POST /api/payments/manual */
export interface ManualPaymentRequest {
  billId: string;
  amount: number;
  method: "cash" | "cheque" | "bank_transfer";
  paymentDate: string;        // ISO date "YYYY-MM-DD"
  referenceNumber?: string;
  notes?: string;
}

/** Response from manual or verify */
export interface PaymentConfirmation {
  message: string;
  receiptNumber: string;
  paymentId: string;
}

// Result union types
export type PaymentsResult =
  | { success: true;  data: PaymentsResponse }
  | { success: false; error: string };

export type OrderResult =
  | { success: true;  data: RazorpayOrder }
  | { success: false; error: string };

export type PaymentResult =
  | { success: true;  data: PaymentConfirmation }
  | { success: false; error: string };
