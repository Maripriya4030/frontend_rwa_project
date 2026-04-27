// =============================================================================
// types/complaints.ts — Module 4: Complaints Management
// Mirrors C# DTOs in RwaPortal/Dtos/Complaints/
// =============================================================================

export type ComplaintStatus   = "open" | "assigned" | "in_progress" | "resolved" | "closed";
export type ComplaintPriority = "critical" | "high" | "medium" | "low";
export type ComplaintCategory =
  | "plumbing" | "electrical" | "elevator" | "security"
  | "housekeeping" | "noise" | "parking" | "internet" | "other";

export interface ComplaintComment {
  id:          string;
  authorName:  string;
  authorRole:  string;
  content:     string;
  createdAt:   string;   // ISO
}

export interface Complaint {
  id:           string;
  title:        string;
  description:  string;
  category:     ComplaintCategory;
  priority:     ComplaintPriority;
  status:       ComplaintStatus;
  flatNumber:   string;
  blockName:    string;
  ownerName:    string;
  assignedTo:   string | null;
  createdAt:    string;   // ISO
  updatedAt:    string;   // ISO
  resolvedAt:   string | null;
  timeAgo:      string;   // "2 hrs ago"
  comments:     ComplaintComment[];
}

export interface ComplaintsResponse {
  data:       Complaint[];
  total:      number;
  page:       number;
  pageSize:   number;
}

/** POST /api/complaints */
export interface CreateComplaintRequest {
  title:        string;
  description:  string;
  category:     ComplaintCategory;
  priority:     ComplaintPriority;
}

/** PATCH /api/complaints/{id}/status */
export interface UpdateStatusRequest {
  status:      ComplaintStatus;
  assignedTo?: string;
  note?:       string;
}

/** POST /api/complaints/{id}/comments */
export interface AddCommentRequest {
  content: string;
}

// Result unions
export type ComplaintsResult =
  | { success: true;  data: ComplaintsResponse }
  | { success: false; error: string };

export type ComplaintResult =
  | { success: true;  data: Complaint }
  | { success: false; error: string };

export type SimpleResult =
  | { success: true;  message: string }
  | { success: false; error: string };
