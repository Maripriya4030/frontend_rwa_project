// =============================================================================
// types/notices.ts — Module 6: Notices, Events
//
// Backend field name ↔ frontend name mappings (handled by service layer):
//   body         ↔  content
//   postedByName ↔  postedBy
// =============================================================================

// ── Notices ──────────────────────────────────────────────────────────────────

export type NoticeCategory =
  | "general"
  | "urgent"
  | "maintenance"
  | "finance"
  | "security"
  | "community";

export type NoticePriority = "normal" | "urgent";

export type TargetAudience =
  | "all"
  | "owners_only"
  | "specific_blocks"
  | "specific_flats";

export interface Notice {
  id:             string;
  title:          string;
  content:        string;           // mapped from backend "body"
  category:       NoticeCategory;
  priority:       NoticePriority;
  postedBy:       string;           // mapped from backend "postedByName"
  postedByRole:   string;
  createdAt:      string;           // ISO
  expiresAt:      string | null;
  timeAgo:        string;           // computed client-side
  isRead:         boolean;
  readCount:      number;
  isDraft:        boolean;
  targetAudience: TargetAudience;
  attachmentUrls: string[] | null;
}

export interface CreateNoticeRequest {
  title:           string;
  content:         string;          // sent as "body" to backend
  category:        NoticeCategory;
  priority?:       NoticePriority;
  targetAudience?: TargetAudience;
  targetBlockIds?: string[] | null;
  targetFlatIds?:  string[] | null;
  isDraft?:        boolean;
  attachmentUrls?: string[] | null;
  expiresAt?:      string;          // "YYYY-MM-DD" or ISO
}

export interface NoticeStats {
  total:      number;
  byCategory: Record<string, number>;
  byPriority: Record<string, number>;
}

export interface ReadStat {
  userId:   string;
  userName: string;
  readAt:   string;
}

// ── Events ────────────────────────────────────────────────────────────────────

export type EventType =
  | "festival"
  | "meeting"
  | "workshop"
  | "social"
  | "sports"
  | "other";

export type EventStatus =
  | "published"
  | "rsvp_closed"
  | "completed"
  | "cancelled";

export type DietaryPreference = "veg" | "non_veg" | "jain";

export interface RsvpResponse {
  attending:         boolean;
  guestCount:        number;
  dietaryPreference: DietaryPreference | null;
  specialRequests:   string | null;
}

export interface Event {
  id:               string;
  title:            string;
  description:      string;
  eventType:        EventType;
  eventDate:        string;         // "YYYY-MM-DD"
  startTime:        string;         // "HH:mm:ss"
  endTime:          string;
  venue:            string;
  coverImageUrl:    string | null;
  maxCapacity:      number | null;
  allowGuests:      boolean;
  trackDietaryPrefs: boolean;
  rsvpDeadline:     string | null;  // ISO
  contactPhone:     string | null;
  status:           EventStatus;
  rsvpCount:        number;
  myRsvp:           RsvpResponse | null;
  createdBy:        string;
  createdAt:        string;
}

export interface CreateEventRequest {
  title:             string;
  description:       string;
  eventType:         EventType;
  eventDate:         string;
  startTime:         string;
  endTime:           string;
  venue:             string;
  coverImageUrl?:    string | null;
  maxCapacity?:      number | null;
  allowGuests?:      boolean;
  trackDietaryPrefs?: boolean;
  rsvpDeadline?:     string | null;
  contactPhone?:     string | null;
}

export interface RsvpRequest {
  attending:          boolean;
  guestCount?:        number;
  dietaryPreference?: DietaryPreference;
  specialRequests?:   string;
}

export interface EventAttendee {
  userId:            string;
  userName:          string;
  attending:         boolean;
  guestCount:        number;
  dietaryPreference: DietaryPreference | null;
  specialRequests:   string | null;
  rsvpAt:            string;
}

// ── Result unions ─────────────────────────────────────────────────────────────

export type NoticesResult =
  | { success: true;  data: Notice[] }
  | { success: false; error: string };

export type NoticeResult =
  | { success: true;  data: Notice }
  | { success: false; error: string };

export type NoticeStatsResult =
  | { success: true;  data: NoticeStats }
  | { success: false; error: string };

export type ReadStatsResult =
  | { success: true;  data: ReadStat[] }
  | { success: false; error: string };

export type EventsResult =
  | { success: true;  data: Event[] }
  | { success: false; error: string };

export type EventResult =
  | { success: true;  data: Event }
  | { success: false; error: string };

export type AttendeesResult =
  | { success: true;  data: EventAttendee[] }
  | { success: false; error: string };

export type SimpleResult =
  | { success: true;  message: string }
  | { success: false; error: string };

// Legacy — kept so any code importing RsvpStatus doesn't break
export type RsvpStatus = "yes" | "no";
