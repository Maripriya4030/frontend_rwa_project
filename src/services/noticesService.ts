// =============================================================================
// services/noticesService.ts — Notices & Events API calls
//
// NOTICES  /api/notices
//   GET    /api/notices                      all roles
//   GET    /api/notices/stats                admin/committee
//   GET    /api/notices/{id}                 all (auto marks as read)
//   POST   /api/notices                      SA PR SE
//   PUT    /api/notices/{id}                 SA PR SE
//   DELETE /api/notices/{id}                 SA PR SE
//   POST   /api/notices/{id}/mark-read       all
//   GET    /api/notices/{id}/read-stats      admin/committee
//   POST   /api/notices/{id}/send-reminder   admin/committee
//
// EVENTS   /api/events
//   GET    /api/events                       all
//   GET    /api/events/{id}                  all
//   POST   /api/events                       SA PR SE CM
//   PUT    /api/events/{id}                  admin/committee + organizer
//   POST   /api/events/{id}/rsvp             all
//   DELETE /api/events/{id}/rsvp             all
//   GET    /api/events/{id}/attendees        admin/committee
//   PUT    /api/events/{id}/cancel           SA PR SE
//
// Backend field name ↔ frontend type mappings:
//   body         → content
//   postedByName → postedBy
// =============================================================================

import { apiFetch, extractError } from "./apiFetch";
import type {
  Notice,
  NoticeStats,
  ReadStat,
  NoticesResult,
  NoticeResult,
  NoticeStatsResult,
  ReadStatsResult,
  CreateNoticeRequest,
  Event,
  CreateEventRequest,
  RsvpRequest,
  EventAttendee,
  EventsResult,
  EventResult,
  AttendeesResult,
  SimpleResult,
} from "../types/notices";

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Convert "YYYY-MM-DD" (from date input) to "YYYY-MM-DDT00:00:00Z" for C# DateTime? */
function toIsoDate(val: string | null | undefined): string | null {
  if (!val) return null;
  // Already has time component — return as-is
  if (val.includes("T")) return val;
  return `${val}T00:00:00Z`;
}

function relativeTime(iso: string): string {
  const diffMs   = Date.now() - new Date(iso).getTime();
  const diffMins = Math.floor(diffMs / 60_000);
  if (diffMins < 1)  return "just now";
  if (diffMins < 60) return `${diffMins} min${diffMins !== 1 ? "s" : ""} ago`;
  const hrs = Math.floor(diffMins / 60);
  if (hrs < 24)      return `${hrs} hr${hrs !== 1 ? "s" : ""} ago`;
  const days = Math.floor(hrs / 24);
  return `${days} day${days !== 1 ? "s" : ""} ago`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapNotice(raw: any): Notice {
  return {
    id:             raw.id,
    title:          raw.title          ?? "",
    content:        raw.body           ?? raw.content ?? "",
    category:       raw.category       ?? "general",
    priority:       raw.priority       ?? "normal",
    postedBy:       raw.postedByName   ?? raw.postedBy ?? "",
    postedByRole:   raw.postedByRole   ?? "",
    createdAt:      raw.createdAt      ?? new Date().toISOString(),
    expiresAt:      raw.expiresAt      ?? null,
    timeAgo:        relativeTime(raw.createdAt ?? new Date().toISOString()),
    isRead:         raw.hasCurrentUserRead ?? raw.isRead ?? false,
    readCount:      raw.readCount      ?? 0,
    isDraft:        raw.isDraft        ?? false,
    targetAudience: raw.targetAudience ?? "all",
    attachmentUrls: raw.attachmentUrls ?? null,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapEvent(raw: any): Event {
  return {
    id:               raw.id,
    title:            raw.title            ?? "",
    description:      raw.description      ?? "",
    eventType:        raw.eventType        ?? "other",
    eventDate:        raw.eventDate        ?? "",
    startTime:        raw.startTime        ?? "",
    endTime:          raw.endTime          ?? "",
    venue:            raw.venue            ?? "",
    coverImageUrl:    raw.coverImageUrl    ?? null,
    maxCapacity:      raw.maxCapacity      ?? null,
    allowGuests:      raw.allowGuests      ?? false,
    trackDietaryPrefs: raw.trackDietaryPrefs ?? false,
    rsvpDeadline:     raw.rsvpDeadline     ?? null,
    contactPhone:     raw.contactPhone     ?? null,
    status:           raw.status           ?? "published",
    rsvpCount:        raw.rsvpCount        ?? 0,
    myRsvp:           raw.myRsvp           ?? null,
    createdBy:        raw.createdBy        ?? "",
    createdAt:        raw.createdAt        ?? new Date().toISOString(),
  };
}

// =============================================================================
// NOTICES
// =============================================================================

/** GET /api/notices — active notices, optional filters */
export async function getNotices(params?: {
  category?:     string;
  priority?:     string;
  includeDrafts?: boolean;
}): Promise<NoticesResult> {
  const p = new URLSearchParams();
  if (params?.category)                     p.set("category",     params.category);
  if (params?.priority)                     p.set("priority",     params.priority);
  if (params?.includeDrafts)                p.set("includeDrafts", "true");

  try {
    const res = await apiFetch(`/api/notices${p.size ? `?${p}` : ""}`);
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw: unknown[] = await res.json();
    return { success: true, data: raw.map(mapNotice) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** GET /api/notices/stats — admin/committee only */
export async function getNoticeStats(): Promise<NoticeStatsResult> {
  try {
    const res = await apiFetch("/api/notices/stats");
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw = await res.json();
    // Backend NoticeStatsDto uses totalActive/totalDraft/totalExpired
    const data: NoticeStats = {
      total:      (raw.totalActive ?? 0) + (raw.totalDraft ?? 0),
      byCategory: raw.byCategory ?? {},
      byPriority: raw.byPriority ?? {},
    };
    return { success: true, data };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** GET /api/notices/{id} — detail + auto marks as read */
export async function getNotice(id: string): Promise<NoticeResult> {
  try {
    const res = await apiFetch(`/api/notices/${id}`);
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: mapNotice(await res.json()) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** POST /api/notices — SA PR SE create notice */
export async function createNotice(payload: CreateNoticeRequest): Promise<NoticeResult> {
  const body = {
    title:           payload.title,
    body:            payload.content,         // backend expects "body"
    category:        payload.category,
    priority:        payload.priority        ?? "normal",
    targetAudience:  payload.targetAudience  ?? "all",
    targetBlockIds:  payload.targetBlockIds  ?? null,
    targetFlatIds:   payload.targetFlatIds   ?? null,
    isDraft:         payload.isDraft         ?? false,
    attachmentUrls:  payload.attachmentUrls  ?? null,
    expiresAt:       toIsoDate(payload.expiresAt),
  };
  try {
    const res = await apiFetch("/api/notices", {
      method: "POST",
      body:   JSON.stringify(body),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    // Backend returns { id, message } — build a minimal notice so callers can reload
    const raw = await res.json();
    return { success: true, data: mapNotice({ ...body, id: raw.id, body: body.body, createdAt: new Date().toISOString() }) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** PUT /api/notices/{id} — SA PR SE update notice */
export async function updateNotice(
  id:      string,
  payload: Partial<CreateNoticeRequest>,
): Promise<NoticeResult> {
  const body: Record<string, unknown> = {};
  if (payload.title          !== undefined) body.title          = payload.title;
  if (payload.content        !== undefined) body.body           = payload.content;
  if (payload.category       !== undefined) body.category       = payload.category;
  if (payload.priority       !== undefined) body.priority       = payload.priority;
  if (payload.targetAudience !== undefined) body.targetAudience = payload.targetAudience;
  if (payload.targetBlockIds !== undefined) body.targetBlockIds = payload.targetBlockIds;
  if (payload.targetFlatIds  !== undefined) body.targetFlatIds  = payload.targetFlatIds;
  if (payload.isDraft        !== undefined) body.isDraft        = payload.isDraft;
  if (payload.attachmentUrls !== undefined) body.attachmentUrls = payload.attachmentUrls;
  if (payload.expiresAt      !== undefined) body.expiresAt      = toIsoDate(payload.expiresAt);

  try {
    const res = await apiFetch(`/api/notices/${id}`, {
      method: "PUT",
      body:   JSON.stringify(body),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    // Backend returns { message } on update — re-use existing data shape
    const raw = await res.json();
    return { success: true, data: mapNotice({ id, ...body, createdAt: new Date().toISOString(), message: raw.message }) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** DELETE /api/notices/{id} — SA PR SE deactivate notice */
export async function deleteNotice(id: string): Promise<SimpleResult> {
  try {
    const res = await apiFetch(`/api/notices/${id}`, { method: "DELETE" });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Notice deleted." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** POST /api/notices/{id}/mark-read — all roles */
export async function markNoticeRead(id: string): Promise<SimpleResult> {
  try {
    const res = await apiFetch(`/api/notices/${id}/mark-read`, { method: "POST" });
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, message: "Marked as read." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** GET /api/notices/{id}/read-stats — admin/committee only */
export async function getReadStats(id: string): Promise<ReadStatsResult> {
  try {
    const res = await apiFetch(`/api/notices/${id}/read-stats`);
    if (!res.ok) return { success: false, error: await extractError(res) };
    // Backend returns { total, readers: [...] }
    const raw = await res.json();
    const readers = Array.isArray(raw) ? raw : (raw.readers ?? []);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: ReadStat[] = readers.map((r: any) => ({
      userId:   r.userId   ?? "",
      userName: r.userName ?? "",
      readAt:   r.readAt   ?? "",
    }));
    return { success: true, data };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** POST /api/notices/{id}/send-reminder — admin/committee only */
export async function sendReminder(id: string): Promise<SimpleResult> {
  try {
    const res = await apiFetch(`/api/notices/${id}/send-reminder`, { method: "POST" });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Reminder sent." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// =============================================================================
// EVENTS
// =============================================================================

/** GET /api/events — all roles, optional filters */
export async function getEvents(params?: {
  eventType?:   string;
  status?:      string;
  upcomingOnly?: boolean;
}): Promise<EventsResult> {
  const p = new URLSearchParams();
  if (params?.eventType)                   p.set("eventType",   params.eventType);
  if (params?.status)                      p.set("status",      params.status);
  if (params?.upcomingOnly)                p.set("upcomingOnly", "true");

  try {
    const res = await apiFetch(`/api/events${p.size ? `?${p}` : ""}`);
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw: unknown[] = await res.json();
    return { success: true, data: raw.map(mapEvent) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** GET /api/events/{id} — event detail + current user's RSVP */
export async function getEvent(id: string): Promise<EventResult> {
  try {
    const res = await apiFetch(`/api/events/${id}`);
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: mapEvent(await res.json()) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** POST /api/events — SA PR SE CM create event */
export async function createEvent(payload: CreateEventRequest): Promise<EventResult> {
  try {
    const res = await apiFetch("/api/events", {
      method: "POST",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    // Backend returns { id, message } — build a minimal event so callers can reload
    const raw = await res.json();
    return { success: true, data: mapEvent({ ...payload, id: raw.id, createdAt: new Date().toISOString() }) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** PUT /api/events/{id} — admin/committee + organizer update event */
export async function updateEvent(
  id:      string,
  payload: Partial<CreateEventRequest>,
): Promise<EventResult> {
  try {
    const res = await apiFetch(`/api/events/${id}`, {
      method: "PUT",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    // Backend returns { message } — build a minimal event so callers can reload
    return { success: true, data: mapEvent({ ...payload, id, createdAt: new Date().toISOString() }) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** POST /api/events/{id}/rsvp — submit or update RSVP */
export async function rsvpEvent(id: string, payload: RsvpRequest): Promise<SimpleResult> {
  try {
    const res = await apiFetch(`/api/events/${id}/rsvp`, {
      method: "POST",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "RSVP submitted." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** DELETE /api/events/{id}/rsvp — cancel RSVP */
export async function cancelRsvp(id: string): Promise<SimpleResult> {
  try {
    const res = await apiFetch(`/api/events/${id}/rsvp`, { method: "DELETE" });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "RSVP cancelled." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** GET /api/events/{id}/attendees — admin/committee full attendee list */
export async function getEventAttendees(id: string): Promise<AttendeesResult> {
  try {
    const res = await apiFetch(`/api/events/${id}/attendees`);
    if (!res.ok) return { success: false, error: await extractError(res) };
    // Backend returns { totalAttending, totalNotAttending, totalGuests, attending, notAttending }
    const raw = await res.json();
    const allRsvps = Array.isArray(raw)
      ? raw
      : [...(raw.attending ?? []), ...(raw.notAttending ?? [])];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: EventAttendee[] = allRsvps.map((a: any) => ({
      userId:            a.userId            ?? "",
      userName:          a.userName          ?? "",
      attending:         a.attending         ?? true,
      guestCount:        a.guestCount        ?? 0,
      dietaryPreference: a.dietaryPreference ?? null,
      specialRequests:   a.specialRequests   ?? null,
      rsvpAt:            a.rsvpedAt          ?? a.rsvpAt ?? "",
    }));
    return { success: true, data };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** PUT /api/events/{id}/cancel — SA PR SE cancel event */
export async function cancelEvent(
  id:     string,
  reason: string,
): Promise<SimpleResult> {
  try {
    const res = await apiFetch(`/api/events/${id}/cancel`, {
      method: "PUT",
      body:   JSON.stringify({ cancellationReason: reason }),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Event cancelled." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}
