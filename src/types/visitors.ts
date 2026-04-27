// =============================================================================
// types/visitors.ts — Visitor Management Module
// =============================================================================

// ── Visitor Log ───────────────────────────────────────────────────────────────

export type VisitorStatus   = "waiting_approval" | "inside" | "exited" | "rejected";
export type ApprovalType    = "pre_approved" | "frequent_visitor" | "approved_at_gate" | "guard_override";
export type VisitorPurpose  = "guest" | "delivery" | "service" | "other";

export interface Visitor {
  id:             string;
  visitorName:    string;
  visitorPhone:   string;
  visitorCompany: string | null;
  purpose:        string;
  photoUrl:       string | null;
  flatNumber:     string;
  blockName:      string;
  ownerName:      string;
  checkedInBy:    string;
  status:         VisitorStatus;
  approvalType:   ApprovalType | null;
  vehicleNumber:  string | null;
  checkedInAt:    string;   // ISO
  checkedOutAt:   string | null;
  isInside:       boolean;
}

export interface VisitorListResponse {
  data:       Visitor[];
  totalItems: number;
  totalPages: number;
  page:       number;
  pageSize:   number;
}

// ── Entry Request (Guard) ─────────────────────────────────────────────────────

export interface LogEntryRequest {
  visitorName:    string;
  visitorPhone:   string;
  purpose:        VisitorPurpose;
  visitorCompany?: string;
  flatId:         string;
  vehicleNumber?: string;
  preApprovalId?: string;
  photoUrl?:      string;
}

// ── Pre-Approvals ─────────────────────────────────────────────────────────────

export interface PreApproval {
  id:           string;
  visitorName:  string;
  visitorPhone: string;
  purpose:      string;
  flatNumber:   string;
  expectedDate: string;   // "YYYY-MM-DD"
  expectedFrom: string | null;  // "HH:mm:ss"
  expectedTo:   string | null;
  otpCode:      string | null;
  isUsed:       boolean;
  isCancelled:  boolean;
  createdAt:    string;
}

export interface CreatePreApprovalRequest {
  flatId?:      string;    // optional — admins pass this; residents leave empty
  visitorName:  string;
  visitorPhone: string;
  purpose:      string;
  expectedDate: string;    // "YYYY-MM-DD"
  expectedFrom?: string;   // "HH:mm:ss"
  expectedTo?:   string;
}

export interface VerifyOtpRequest {
  visitorPhone: string;
  otp:          string;
}

export interface OtpVerifyResponse {
  valid:         boolean;
  preApprovalId: string;
  visitorName:   string;
  flatNumber:    string;
  purpose:       string;
}

// ── Frequent Visitors ─────────────────────────────────────────────────────────

export type Relationship = "family" | "friend" | "domestic_help" | "driver" | "other";

export interface FrequentVisitor {
  id:           string;
  visitorName:  string;
  visitorPhone: string;
  relationship: Relationship;
  photoUrl:     string | null;
  isActive:     boolean;
  createdAt:    string;
}

export interface UpsertFrequentVisitorRequest {
  visitorName:  string;
  visitorPhone: string;
  relationship: Relationship;
  photoUrl?:    string;
}

// ── Blacklist ─────────────────────────────────────────────────────────────────

export interface BlacklistEntry {
  id:            string;
  visitorPhone:  string;
  visitorName:   string;
  reason:        string;
  blacklistedBy: string;
  isActive:      boolean;
  blacklistedAt: string;
}

export interface BlacklistRequest {
  visitorPhone: string;
  visitorName:  string;
  reason:       string;
}

export interface BlacklistCheckResponse {
  isBlacklisted: boolean;
  reason?:       string;
  visitorName?:  string;
  blacklistedAt?: string;
}

// ── Analytics ─────────────────────────────────────────────────────────────────

export interface VisitorAnalytics {
  totalToday:      number;
  currentlyInside: number;
  waitingApproval: number;
  totalThisWeek:   number;
  totalThisMonth:  number;
  byPurpose:       Record<string, number>;
  byStatus:        Record<string, number>;
}

// ── Result Unions ─────────────────────────────────────────────────────────────

export type VisitorResult =
  | { success: true;  data: Visitor }
  | { success: false; error: string };

export type VisitorListResult =
  | { success: true;  data: VisitorListResponse }
  | { success: false; error: string };

export type VisitorArrayResult =
  | { success: true;  data: Visitor[] }
  | { success: false; error: string };

export type PreApprovalResult =
  | { success: true;  data: PreApproval }
  | { success: false; error: string };

export type PreApprovalListResult =
  | { success: true;  data: PreApproval[] }
  | { success: false; error: string };

export type OtpVerifyResult =
  | { success: true;  data: OtpVerifyResponse }
  | { success: false; error: string };

export type FrequentVisitorResult =
  | { success: true;  data: FrequentVisitor }
  | { success: false; error: string };

export type FrequentVisitorListResult =
  | { success: true;  data: FrequentVisitor[] }
  | { success: false; error: string };

export type BlacklistResult =
  | { success: true;  data: BlacklistEntry }
  | { success: false; error: string };

export type BlacklistListResult =
  | { success: true;  data: BlacklistEntry[] }
  | { success: false; error: string };

export type BlacklistCheckResult =
  | { success: true;  data: BlacklistCheckResponse }
  | { success: false; error: string };

export type AnalyticsResult =
  | { success: true;  data: VisitorAnalytics }
  | { success: false; error: string };

export type SimpleResult =
  | { success: true;  message: string }
  | { success: false; error: string };
