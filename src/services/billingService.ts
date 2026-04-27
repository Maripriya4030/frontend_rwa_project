// =============================================================================
// services/billingService.ts — HTTP calls to the Billing API
//
// Endpoints:
//   GET  /api/billing           → fetch bills with filters
//   POST /api/billing/generate  → generate bills for a month
//   POST /api/billing/reminders → send reminders for selected bills
//   GET  /api/billing/export    → download PDF (returns blob)
// =============================================================================

import type {
  BillsResult,
  GenerateResult,
  SimpleResult,
  GenerateBillsRequest,
} from "../types/billing";
import { tokenStorage } from "./authService";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

function authHeaders(): HeadersInit {
  const token = tokenStorage.getAccessToken() ?? "";
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

async function extractError(response: Response): Promise<string> {
  const body = await response.json().catch(() => null);
  return body?.message ?? "Something went wrong. Please try again.";
}

// ---------------------------------------------------------------------------
// Filter shape for GET /api/billing
// ---------------------------------------------------------------------------
export interface BillFilters {
  month: number;
  year: number;
  status: string;   // "all" | "pending" | "paid" | "overdue" | "partial"
  block: string;    // "all" | block name
  page: number;
  pageSize: number;
}

// ---------------------------------------------------------------------------
// GET /api/billing
// ---------------------------------------------------------------------------
export async function getBills(filters: BillFilters): Promise<BillsResult> {
  try {
    const params = new URLSearchParams();
    params.set("month", String(filters.month));
    params.set("year", String(filters.year));
    if (filters.status !== "all") params.set("status", filters.status);
    if (filters.block  !== "all") params.set("block",  filters.block);
    params.set("page",     String(filters.page));
    params.set("pageSize", String(filters.pageSize));

    const response = await fetch(`${API_BASE}/api/billing?${params}`, {
      headers: authHeaders(),
    });

    if (!response.ok) {
      return { success: false, error: await extractError(response) };
    }

    const data = await response.json();
    return { success: true, data };
  } catch {
    return { success: false, error: "Cannot reach the server." };
  }
}

// ---------------------------------------------------------------------------
// POST /api/billing/generate
// ---------------------------------------------------------------------------
export async function generateBills(
  payload: GenerateBillsRequest
): Promise<GenerateResult> {
  try {
    const response = await fetch(`${API_BASE}/api/billing/generate`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      return { success: false, error: await extractError(response) };
    }

    const data = await response.json();
    return { success: true, data };
  } catch {
    return { success: false, error: "Cannot reach the server." };
  }
}

// ---------------------------------------------------------------------------
// POST /api/billing/reminders
// ---------------------------------------------------------------------------
export async function sendReminders(billIds: string[]): Promise<SimpleResult> {
  try {
    const response = await fetch(`${API_BASE}/api/billing/reminders`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ billIds }),
    });

    if (!response.ok) {
      return { success: false, error: await extractError(response) };
    }

    const body = await response.json().catch(() => null);
    return { success: true, message: body?.message ?? "Reminders sent successfully." };
  } catch {
    return { success: false, error: "Cannot reach the server." };
  }
}

// ---------------------------------------------------------------------------
// GET /api/billing/export  → triggers PDF download in browser
// ---------------------------------------------------------------------------
export async function exportBillsPdf(filters: Pick<BillFilters, "month" | "year" | "status" | "block">): Promise<void> {
  const token = tokenStorage.getAccessToken() ?? "";
  const params = new URLSearchParams();
  params.set("month", String(filters.month));
  params.set("year",  String(filters.year));
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.block  !== "all") params.set("block",  filters.block);

  const response = await fetch(`${API_BASE}/api/billing/export?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) throw new Error("Export failed.");

  const blob = await response.blob();
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = `bills-${filters.month}-${filters.year}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}
