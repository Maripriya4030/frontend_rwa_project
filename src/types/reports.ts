// =============================================================================
// types/reports.ts — Module 8: Reports & Analytics
// Mirrors C# report DTOs in RwaPortal/Controllers/ReportController.cs
// =============================================================================

// ── Billing / Collection ──────────────────────────────────────────────────────

export interface CollectionSummary {
  month:          string;           // "YYYY-MM"
  totalBilled:    number;           // ₹
  totalCollected: number;           // ₹
  outstanding:    number;           // ₹
  collectionRate: number;           // 0–100 (%)
  overdueCount:   number;
}

export interface OverdueFlat {
  flatId:       string;
  flatNumber:   string;
  blockName:    string;
  ownerName:    string;
  amountDue:    number;
  dueDate:      string;             // ISO date
  monthsOverdue: number;
}

// ── Fund / Financials ─────────────────────────────────────────────────────────

export interface FundSummary {
  totalIncome:   number;
  totalExpense:  number;
  netBalance:    number;
  lastUpdated:   string;            // ISO
}

export interface PnlMonth {
  month:          string;           // "YYYY-MM"
  income:         number;
  expense:        number;
  net:            number;
  collectionRate: number;
}

// ── Complaints ────────────────────────────────────────────────────────────────

export interface ComplaintStats {
  total:               number;
  open:                number;
  inProgress:          number;
  resolved:            number;
  avgResolutionHours:  number;
}

// ── Visitors ─────────────────────────────────────────────────────────────────

export interface VisitorStats {
  totalThisMonth:  number;
  expectedToday:   number;
  checkedInToday:  number;
  checkedOutToday: number;
}

// ── Audit ─────────────────────────────────────────────────────────────────────

export interface AuditLog {
  id:        string;
  userId:    string;
  userEmail: string;
  action:    string;
  ipAddress: string | null;
  createdAt: string;              // ISO
}

// ── Result unions ─────────────────────────────────────────────────────────────

export type CollectionSummaryResult =
  | { success: true;  data: CollectionSummary }
  | { success: false; error: string };

export type OverdueListResult =
  | { success: true;  data: OverdueFlat[] }
  | { success: false; error: string };

export type FundSummaryResult =
  | { success: true;  data: FundSummary }
  | { success: false; error: string };

export type ComplaintStatsResult =
  | { success: true;  data: ComplaintStats }
  | { success: false; error: string };

export type VisitorStatsResult =
  | { success: true;  data: VisitorStats }
  | { success: false; error: string };

export type PnlResult =
  | { success: true;  data: PnlMonth[] }
  | { success: false; error: string };

export type AuditLogsResult =
  | { success: true;  data: AuditLog[] }
  | { success: false; error: string };
