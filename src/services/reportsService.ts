// =============================================================================
// services/reportsService.ts — Module 8 API calls
//
// Endpoints (per Complete API List):
//   GET /api/reports/collection-summary?month=YYYY-MM   SA PR SE TR
//   GET /api/reports/overdue                            SA PR SE TR
//   GET /api/reports/fund-summary                       SA PR SE TR
//   GET /api/reports/complaints                         SA PR SE
//   GET /api/reports/visitors                           SA PR SE
//   GET /api/reports/pnl?months=N                       SA PR SE TR
//   GET /api/reports/audit-logs                         SA only
// =============================================================================

import { apiFetch, extractError } from "./apiFetch";
import type {
  CollectionSummaryResult,
  OverdueListResult,
  FundSummaryResult,
  ComplaintStatsResult,
  VisitorStatsResult,
  PnlResult,
  AuditLogsResult,
} from "../types/reports";

/** GET /api/reports/collection-summary?month=YYYY-MM */
export async function getCollectionSummary(
  month?: string,
): Promise<CollectionSummaryResult> {
  try {
    const q = month ? `?month=${encodeURIComponent(month)}` : "";
    const res = await apiFetch(`/api/reports/collection-summary${q}`);
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: await res.json() };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** GET /api/reports/overdue */
export async function getOverdueList(): Promise<OverdueListResult> {
  try {
    const res = await apiFetch("/api/reports/overdue");
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: await res.json() };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** GET /api/reports/fund-summary */
export async function getFundSummary(): Promise<FundSummaryResult> {
  try {
    const res = await apiFetch("/api/reports/fund-summary");
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: await res.json() };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** GET /api/reports/complaints */
export async function getComplaintStats(): Promise<ComplaintStatsResult> {
  try {
    const res = await apiFetch("/api/reports/complaints");
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: await res.json() };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** GET /api/reports/visitors */
export async function getVisitorStats(): Promise<VisitorStatsResult> {
  try {
    const res = await apiFetch("/api/reports/visitors");
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: await res.json() };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** GET /api/reports/pnl?months=N */
export async function getPnl(months = 6): Promise<PnlResult> {
  try {
    const res = await apiFetch(`/api/reports/pnl?months=${months}`);
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: await res.json() };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** GET /api/reports/audit-logs — superadmin only */
export async function getAuditLogs(): Promise<AuditLogsResult> {
  try {
    const res = await apiFetch("/api/reports/audit-logs");
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: await res.json() };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}
