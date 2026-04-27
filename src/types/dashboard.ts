// =============================================================================
// types/dashboard.ts — Interfaces for the Dashboard page (Screen 2)
//
// Mirrors the response from GET /api/dashboard
// Data varies by role:
//   Admin/Treasurer  → financial KPIs + all complaints + collection trend
//   Resident/Tenant  → own dues + own complaints + events + notices
//   Guard            → visitor count today only
// =============================================================================

/** Top-row KPI cards */
export interface DashboardKpis {
  // Financial (admin/treasurer)
  totalCollection:       number;
  collectionChange:      number;   // % vs last month, positive = up
  pendingDues:           number;
  pendingFlatsCount:     number;
  // Operations
  openComplaints:        number;
  complaintsWeekChange:  number;   // negative = fewer than last week (good)
  todayVisitors:         number;
  visitorsChange:        number;   // vs yesterday
  // Resident-specific
  ownPendingDues:        number;
  ownOpenComplaints:     number;
}

/** One bar in the Monthly Collection Trend chart */
export interface CollectionTrendPoint {
  month:      string;   // "Oct", "Nov", …
  percentage: number;   // 0-100 collection rate
  amount:     number;   // ₹ collected
}

export type ComplaintStatus =
  | "open" | "assigned" | "in_progress" | "resolved" | "closed";

export type ComplaintPriority = "critical" | "high" | "medium" | "low";

/** Row in the Recent Complaints widget */
export interface RecentComplaint {
  id:          string;
  title:       string;
  flatNumber:  string;
  category:    string;
  priority:    ComplaintPriority;
  status:      ComplaintStatus;
  timeAgo:     string;   // e.g. "2 hrs ago"
}

/** Row in the Upcoming Events widget */
export interface UpcomingEvent {
  id:    string;
  title: string;
  date:  string;   // ISO date string
  time:  string;   // e.g. "10:00 AM"
  venue: string;
}

export type NoticeCategory =
  | "urgent" | "finance" | "facility" | "security" | "general";

/** Row in the Notice Board widget */
export interface NoticeItem {
  id:       string;
  title:    string;
  preview:  string;
  category: NoticeCategory;
  postedBy: string;
  postedAt: string;   // e.g. "1 hour ago"
}

/** Full response from GET /api/dashboard */
export interface DashboardData {
  kpis:             DashboardKpis;
  collectionTrend:  CollectionTrendPoint[];
  recentComplaints: RecentComplaint[];
  upcomingEvents:   UpcomingEvent[];
  notices:          NoticeItem[];
}

export type DashboardResult =
  | { success: true;  data: DashboardData }
  | { success: false; error: string };
