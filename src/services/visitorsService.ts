// =============================================================================
// services/visitorsService.ts — Visitor Management API calls
//
// GUARD endpoints:
//   POST  /api/visitors/entry                    log visitor entry
//   PUT   /api/visitors/{id}/exit                log visitor exit
//   GET   /api/visitors/expected-today           pre-approvals for today
//   POST  /api/visitors/verify-otp               verify OTP at gate
//   GET   /api/visitors/check-blacklist?phone=   check if phone is blacklisted
//
// RESIDENT / TENANT endpoints:
//   POST   /api/visitors/pre-approve             create pre-approval (generates OTP)
//   GET    /api/visitors/my-preapprovals         list own pre-approvals
//   DELETE /api/visitors/pre-approve/{id}        cancel pre-approval
//   POST   /api/visitors/frequent                add frequent visitor
//   GET    /api/visitors/frequent                list frequent visitors
//   PUT    /api/visitors/frequent/{id}           update frequent visitor
//   DELETE /api/visitors/frequent/{id}           remove frequent visitor
//   GET    /api/visitors/my-logs                 own flat visitor history
//   GET    /api/visitors/inside                  currently inside own flat
//   POST   /api/visitors/approve-at-gate/{id}    approve waiting visitor
//   POST   /api/visitors/reject-at-gate/{id}     reject waiting visitor
//
// ADMIN endpoints:
//   GET    /api/visitors/logs                    all logs with filters + paging
//   GET    /api/visitors/analytics               summary stats
//   POST   /api/visitors/blacklist               add to blacklist
//   GET    /api/visitors/blacklist               list blacklist entries
//   DELETE /api/visitors/blacklist/{id}          remove from blacklist
// =============================================================================

import { apiFetch, extractError } from "./apiFetch";
import { isAdminRole } from "./authService";
import type {
  Visitor,
  VisitorListResult,
  VisitorArrayResult,
  VisitorResult,
  LogEntryRequest,
  PreApproval,
  PreApprovalResult,
  PreApprovalListResult,
  CreatePreApprovalRequest,
  OtpVerifyResult,
  VerifyOtpRequest,
  FrequentVisitor,
  FrequentVisitorResult,
  FrequentVisitorListResult,
  UpsertFrequentVisitorRequest,
  BlacklistEntry,
  BlacklistResult,
  BlacklistListResult,
  BlacklistCheckResult,
  BlacklistRequest,
  AnalyticsResult,
  SimpleResult,
} from "../types/visitors";

// ── Guard: Log Entry ──────────────────────────────────────────────────────────

/** POST /api/visitors/entry — Guard logs a new visitor */
export async function logVisitorEntry(
  payload: LogEntryRequest,
): Promise<VisitorResult> {
  try {
    const res = await apiFetch("/api/visitors/entry", {
      method: "POST",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw = await res.json();
    return { success: true, data: mapVisitor(raw) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** PUT /api/visitors/{id}/exit — Guard marks visitor as exited */
export async function logVisitorExit(id: string): Promise<SimpleResult> {
  try {
    const res = await apiFetch(`/api/visitors/${id}/exit`, { method: "PUT" });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Visitor exited." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── Guard: Expected Today ─────────────────────────────────────────────────────

/** GET /api/visitors/expected-today — All pre-approvals for today */
export async function getExpectedToday(): Promise<PreApprovalListResult> {
  try {
    const res = await apiFetch("/api/visitors/expected-today");
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw: any[] = await res.json();
    return { success: true, data: raw.map(mapPreApproval) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── Guard: Verify OTP ─────────────────────────────────────────────────────────

/** POST /api/visitors/verify-otp — Verify OTP at gate */
export async function verifyVisitorOtp(
  payload: VerifyOtpRequest,
): Promise<OtpVerifyResult> {
  try {
    const res = await apiFetch("/api/visitors/verify-otp", {
      method: "POST",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: await res.json() };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── Guard: Check Blacklist ────────────────────────────────────────────────────

/** GET /api/visitors/check-blacklist?phone= — Check if a phone is blacklisted */
export async function checkBlacklist(phone: string): Promise<BlacklistCheckResult> {
  try {
    const res = await apiFetch(
      `/api/visitors/check-blacklist?phone=${encodeURIComponent(phone)}`,
    );
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: await res.json() };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── Resident: Pre-Approvals ───────────────────────────────────────────────────

// "HH:mm" from <input type="time"> → "HH:mm:ss" required by the backend
function toHms(t: string | undefined): string | undefined {
  if (!t) return undefined;
  return t.split(":").length === 2 ? `${t}:00` : t;
}

/** POST /api/visitors/pre-approve — Create a pre-approval; returns OTP
 *  Admin/committee users MUST include flatId in the payload.
 *  Residents/tenants leave flatId empty — their own flat is used automatically.
 */
export async function createPreApproval(
  payload: CreatePreApprovalRequest,
): Promise<PreApprovalResult> {
  // Guard: admin roles must supply flatId
  if (isAdminRole() && !payload.flatId) {
    return {
      success: false,
      error: "Please select a flat before creating a pre-approval.",
    };
  }

  try {
    const res = await apiFetch("/api/visitors/pre-approve", {
      method: "POST",
      body:   JSON.stringify({
        ...payload,
        expectedFrom: toHms(payload.expectedFrom),
        expectedTo:   toHms(payload.expectedTo),
      }),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw = await res.json();
    return { success: true, data: mapPreApproval(raw) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** GET /api/visitors/my-preapprovals?includeExpired= */
export async function getMyPreApprovals(
  includeExpired = false,
): Promise<PreApprovalListResult> {
  try {
    const res = await apiFetch(
      `/api/visitors/my-preapprovals?includeExpired=${includeExpired}`,
    );
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw: any[] = await res.json();
    return { success: true, data: raw.map(mapPreApproval) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── Admin: Pre-Approve on Behalf ─────────────────────────────────────────────

export interface PreApproveOnBehalfRequest {
  flatId:        string;
  visitorName:   string;
  visitorPhone:  string;
  purpose:       string;
  expectedDate:  string;
  expectedFrom?: string;
  expectedTo?:   string;
}

/** POST /api/visitors/pre-approve-on-behalf — Secretary/admin books for a resident */
export async function createPreApprovalOnBehalf(
  payload: PreApproveOnBehalfRequest,
): Promise<PreApprovalResult> {
  try {
    const res = await apiFetch("/api/visitors/pre-approve-on-behalf", {
      method: "POST",
      body:   JSON.stringify({
        ...payload,
        expectedFrom: toHms(payload.expectedFrom),
        expectedTo:   toHms(payload.expectedTo),
      }),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw = await res.json();
    return { success: true, data: mapPreApproval(raw) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** DELETE /api/visitors/pre-approve/{id} — Cancel a pre-approval */
export async function cancelPreApproval(id: string): Promise<SimpleResult> {
  try {
    const res = await apiFetch(`/api/visitors/pre-approve/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Pre-approval cancelled." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── Resident: Frequent Visitors ───────────────────────────────────────────────

/** POST /api/visitors/frequent — Add a frequent visitor */
export async function addFrequentVisitor(
  payload: UpsertFrequentVisitorRequest,
): Promise<FrequentVisitorResult> {
  try {
    const res = await apiFetch("/api/visitors/frequent", {
      method: "POST",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw = await res.json();
    return { success: true, data: mapFrequentVisitor(raw) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** GET /api/visitors/frequent — List own flat's frequent visitors */
export async function getFrequentVisitors(): Promise<FrequentVisitorListResult> {
  try {
    const res = await apiFetch("/api/visitors/frequent");
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw: any[] = await res.json();
    return { success: true, data: raw.map(mapFrequentVisitor) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** PUT /api/visitors/frequent/{id} — Update a frequent visitor */
export async function updateFrequentVisitor(
  id: string,
  payload: UpsertFrequentVisitorRequest,
): Promise<FrequentVisitorResult> {
  try {
    const res = await apiFetch(`/api/visitors/frequent/${id}`, {
      method: "PUT",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw = await res.json();
    return { success: true, data: mapFrequentVisitor(raw) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** DELETE /api/visitors/frequent/{id} — Remove a frequent visitor */
export async function removeFrequentVisitor(id: string): Promise<SimpleResult> {
  try {
    const res = await apiFetch(`/api/visitors/frequent/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Frequent visitor removed." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── Resident: Visitor Logs ────────────────────────────────────────────────────

/** GET /api/visitors/my-logs — Own flat's visitor history (paginated) */
export async function getMyVisitorLogs(
  page = 1,
  pageSize = 20,
): Promise<VisitorListResult> {
  try {
    const res = await apiFetch(
      `/api/visitors/my-logs?page=${page}&pageSize=${pageSize}`,
    );
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw = await res.json();
    return {
      success: true,
      data: {
        data:       (raw.data ?? []).map(mapVisitor),
        totalItems: raw.totalItems ?? 0,
        totalPages: raw.totalPages ?? 1,
        page:       raw.page ?? page,
        pageSize:   raw.pageSize ?? pageSize,
      },
    };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** GET /api/visitors/inside — Visitors currently inside own flat */
export async function getVisitorsInsideMyFlat(): Promise<VisitorArrayResult> {
  try {
    const res = await apiFetch("/api/visitors/inside");
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw: any[] = await res.json();
    return { success: true, data: raw.map(mapVisitor) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── Resident: Approve / Reject at Gate ───────────────────────────────────────

/** POST /api/visitors/approve-at-gate/{id} */
export async function approveVisitorAtGate(id: string): Promise<SimpleResult> {
  try {
    const res = await apiFetch(`/api/visitors/approve-at-gate/${id}`, {
      method: "POST",
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Visitor approved." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** POST /api/visitors/reject-at-gate/{id} */
export async function rejectVisitorAtGate(id: string): Promise<SimpleResult> {
  try {
    const res = await apiFetch(`/api/visitors/reject-at-gate/${id}`, {
      method: "POST",
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Visitor rejected." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── Admin: All Logs ───────────────────────────────────────────────────────────

export interface AdminLogFilters {
  flatId?:   string;
  status?:   string;
  purpose?:  string;
  fromDate?: string;  // ISO date
  toDate?:   string;
  page?:     number;
  pageSize?: number;
}

/** GET /api/visitors/logs — All visitor logs with filters */
export async function getAllVisitorLogs(
  filters: AdminLogFilters = {},
): Promise<VisitorListResult> {
  const p = new URLSearchParams();
  if (filters.flatId)   p.set("flatId",   filters.flatId);
  if (filters.status)   p.set("status",   filters.status);
  if (filters.purpose)  p.set("purpose",  filters.purpose);
  if (filters.fromDate) p.set("fromDate", filters.fromDate);
  if (filters.toDate)   p.set("toDate",   filters.toDate);
  p.set("page",     String(filters.page     ?? 1));
  p.set("pageSize", String(filters.pageSize ?? 20));

  try {
    const res = await apiFetch(`/api/visitors/logs?${p.toString()}`);
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw = await res.json();
    return {
      success: true,
      data: {
        data:       (raw.data ?? []).map(mapVisitor),
        totalItems: raw.totalItems ?? 0,
        totalPages: raw.totalPages ?? 1,
        page:       raw.page ?? 1,
        pageSize:   raw.pageSize ?? 20,
      },
    };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── Admin: Analytics ──────────────────────────────────────────────────────────

/** GET /api/visitors/analytics */
export async function getVisitorAnalytics(): Promise<AnalyticsResult> {
  try {
    const res = await apiFetch("/api/visitors/analytics");
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: await res.json() };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── Admin: Blacklist ──────────────────────────────────────────────────────────

/** POST /api/visitors/blacklist — Add a visitor to the blacklist */
export async function addToBlacklist(
  payload: BlacklistRequest,
): Promise<BlacklistResult> {
  try {
    const res = await apiFetch("/api/visitors/blacklist", {
      method: "POST",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw = await res.json();
    return { success: true, data: mapBlacklist(raw) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** GET /api/visitors/blacklist — All active blacklist entries */
export async function getBlacklist(): Promise<BlacklistListResult> {
  try {
    const res = await apiFetch("/api/visitors/blacklist");
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw: any[] = await res.json();
    return { success: true, data: raw.map(mapBlacklist) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** DELETE /api/visitors/blacklist/{id} — Remove from blacklist */
export async function removeFromBlacklist(id: string): Promise<SimpleResult> {
  try {
    const res = await apiFetch(`/api/visitors/blacklist/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Removed from blacklist." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── Mappers ───────────────────────────────────────────────────────────────────

function mapVisitor(raw: any): Visitor {
  return {
    id:             raw.id,
    visitorName:    raw.visitorName,
    visitorPhone:   raw.visitorPhone,
    visitorCompany: raw.visitorCompany ?? null,
    purpose:        raw.purpose,
    photoUrl:       raw.photoUrl ?? null,
    flatNumber:     raw.flatNumber,
    blockName:      raw.blockName ?? "",
    ownerName:      raw.ownerName ?? "",
    checkedInBy:    raw.checkedInBy ?? "",
    status:         raw.status,
    approvalType:   raw.approvalType ?? null,
    vehicleNumber:  raw.vehicleNumber ?? null,
    checkedInAt:    raw.checkedInAt,
    checkedOutAt:   raw.checkedOutAt ?? null,
    isInside:       raw.status === "inside",
  };
}

function mapPreApproval(raw: any): PreApproval {
  return {
    id:           raw.id,
    visitorName:  raw.visitorName,
    visitorPhone: raw.visitorPhone,
    purpose:      raw.purpose,
    flatNumber:   raw.flatNumber,
    expectedDate: raw.expectedDate,
    expectedFrom: raw.expectedFrom ?? null,
    expectedTo:   raw.expectedTo ?? null,
    otpCode:      raw.otpCode ?? null,
    isUsed:       raw.isUsed ?? false,
    isCancelled:  raw.isCancelled ?? false,
    createdAt:    raw.createdAt,
  };
}

function mapFrequentVisitor(raw: any): FrequentVisitor {
  return {
    id:           raw.id,
    visitorName:  raw.visitorName,
    visitorPhone: raw.visitorPhone,
    relationship: raw.relationship,
    photoUrl:     raw.photoUrl ?? null,
    isActive:     raw.isActive ?? true,
    createdAt:    raw.createdAt,
  };
}

function mapBlacklist(raw: any): BlacklistEntry {
  return {
    id:            raw.id,
    visitorPhone:  raw.visitorPhone,
    visitorName:   raw.visitorName,
    reason:        raw.reason,
    blacklistedBy: raw.blacklistedBy ?? "",
    isActive:      raw.isActive ?? true,
    blacklistedAt: raw.blacklistedAt,
  };
}
