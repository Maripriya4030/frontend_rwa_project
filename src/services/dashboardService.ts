// =============================================================================
// services/dashboardService.ts — GET /api/dashboard
//
// Uses apiFetch so the access token is auto-refreshed on 401.
//
// WHY map the response here?
//   The backend returns role-specific DTOs (AdminDashboardDto / ResidentDashboardDto)
//   with a flat billing summary.  The DashboardPage component expects a unified
//   DashboardData shape with kpis, collectionTrend, recentComplaints, etc.
//   We normalise the response here so the component never has to know which
//   backend DTO was returned.  Fields the backend doesn't provide yet default to
//   0 / [] so the UI degrades gracefully rather than crashing.
// =============================================================================

import { apiFetch, extractError } from "./apiFetch";
import type { DashboardData, DashboardResult } from "../types/dashboard";

const ADMIN_ROLES = new Set([
  "superadmin", "president", "secretary", "treasurer", "committee_member",
]);

// ---------------------------------------------------------------------------
// Map AdminDashboardDto → DashboardData
// ---------------------------------------------------------------------------
function mapAdminResponse(raw: any): DashboardData {
  const b = raw.billing ?? {};
  return {
    kpis: {
      totalCollection:      Number(b.totalCollected  ?? 0),
      collectionChange:     0,   // not yet returned by backend
      pendingDues:          Number((b.totalPending ?? 0) + (b.totalOverdue ?? 0)),
      pendingFlatsCount:    Number((b.pendingCount  ?? 0) + (b.overdueCount ?? 0)),
      openComplaints:       0,   // not yet returned by backend
      complaintsWeekChange: 0,
      todayVisitors:        0,
      visitorsChange:       0,
      ownPendingDues:       0,
      ownOpenComplaints:    0,
    },
    collectionTrend:  raw.collectionTrend  ?? [],
    recentComplaints: raw.recentComplaints ?? [],
    upcomingEvents:   raw.upcomingEvents   ?? [],
    notices:          raw.notices          ?? [],
  };
}

// ---------------------------------------------------------------------------
// Map ResidentDashboardDto → DashboardData
// ---------------------------------------------------------------------------
function mapResidentResponse(raw: any): DashboardData {
  const b = raw.billing ?? {};
  return {
    kpis: {
      totalCollection:      0,
      collectionChange:     0,
      pendingDues:          0,
      pendingFlatsCount:    0,
      openComplaints:       0,
      complaintsWeekChange: 0,
      todayVisitors:        0,
      visitorsChange:       0,
      ownPendingDues:       Number(b.totalPending ?? 0),
      ownOpenComplaints:    0,
    },
    collectionTrend:  [],
    recentComplaints: raw.recentComplaints ?? [],
    upcomingEvents:   raw.upcomingEvents   ?? [],
    notices:          raw.notices          ?? [],
  };
}

export async function getDashboard(): Promise<DashboardResult> {
  try {
    const res = await apiFetch("/api/dashboard");

    if (!res.ok) {
      return { success: false, error: await extractError(res) };
    }

    const raw = await res.json();

    // Backend sets `role` on both DTOs — use it to pick the right mapper.
    const data: DashboardData = ADMIN_ROLES.has(raw.role)
      ? mapAdminResponse(raw)
      : mapResidentResponse(raw);

    return { success: true, data };
  } catch {
    return { success: false, error: "Cannot reach the server." };
  }
}
