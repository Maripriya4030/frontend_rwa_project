// =============================================================================
// services/paymentsService.ts — Module 3 API calls
//
// All endpoints: GET /api/payments, POST /api/payments/razorpay/*,
//               POST /api/payments/manual, GET /api/payments/{id}/receipt
// =============================================================================

import { apiFetch, extractError } from "./apiFetch";
import { tokenStorage } from "./authService";
import type {
  PaymentsResult,
  OrderResult,
  PaymentResult,
  RazorpayVerifyRequest,
  ManualPaymentRequest,
} from "../types/payments";

export interface PaymentFilters {
  flatId?: string;
  year?: number;
  status?: string;
  page?: number;
  pageSize?: number;
}

/** GET /api/payments — payment history (admin: all flats; resident: own) */
export async function getPayments(filters: PaymentFilters = {}): Promise<PaymentsResult> {
  const params = new URLSearchParams();
  if (filters.flatId)   params.set("flatId",   filters.flatId);
  if (filters.year)     params.set("year",     String(filters.year));
  if (filters.status)   params.set("status",   filters.status);
  if (filters.page)     params.set("page",     String(filters.page));
  if (filters.pageSize) params.set("pageSize", String(filters.pageSize));

  try {
    const res = await apiFetch(`/api/payments?${params.toString()}`);
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, data };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** POST /api/payments/razorpay/create-order — get Razorpay order details */
export async function createRazorpayOrder(billId: string): Promise<OrderResult> {
  try {
    const res = await apiFetch("/api/payments/razorpay/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ billId }),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, data };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** POST /api/payments/razorpay/verify — confirm payment after Razorpay callback */
export async function verifyRazorpayPayment(
  payload: RazorpayVerifyRequest,
): Promise<PaymentResult> {
  try {
    const res = await apiFetch("/api/payments/razorpay/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, data };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** POST /api/payments/manual — record cash/cheque payment (Treasurer) */
export async function recordManualPayment(
  payload: ManualPaymentRequest,
): Promise<PaymentResult> {
  try {
    const res = await apiFetch("/api/payments/manual", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, data };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** GET /api/payments/{id}/receipt — download PDF receipt
 *
 *  WHY raw fetch instead of apiFetch?
 *    The browser needs to receive a binary (PDF) response.
 *    apiFetch is designed for JSON — using it here would inject
 *    Content-Type: application/json on the GET request, which some
 *    servers reject for non-JSON endpoints.  We still attach the
 *    Bearer token manually via tokenStorage.
 *
 *  WHY appendChild / removeChild?
 *    Firefox silently ignores a.click() on detached anchor elements.
 *    Appending to the DOM before clicking and removing afterwards is
 *    the cross-browser-safe pattern.
 */
export async function downloadReceipt(paymentId: string): Promise<void> {
  const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";
  const token    = tokenStorage.getAccessToken();
  try {
    const res = await fetch(`${API_BASE}/api/payments/${paymentId}/receipt`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      alert("Could not download receipt. Please try again.");
      return;
    }
    const blob = await res.blob();
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = `receipt-${paymentId}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  } catch {
    alert("Network error while downloading receipt.");
  }
}
