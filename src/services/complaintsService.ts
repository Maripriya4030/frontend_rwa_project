// =============================================================================
// services/complaintsService.ts — Module 4 API calls
//
// Field mapping (backend → frontend):
//   subject        → title
//   raisedByName   → ownerName
//   assignedToName → assignedTo
//   totalItems     → total  (in list response)
//
// Field mapping (frontend → backend):
//   title  → subject     (POST body)
//   note   → resolutionNote  (PUT body)
//   assignedTo (text) → prepended to resolutionNote (Guid not available)
// =============================================================================

import { apiFetch, extractError } from "./apiFetch";
import type {
  ComplaintsResult,
  ComplaintResult,
  SimpleResult,
  CreateComplaintRequest,
  UpdateStatusRequest,
  Complaint,
} from "../types/complaints";

export interface ComplaintFilters {
  status?:   string;
  priority?: string;
  category?: string;
  page?:     number;
  pageSize?: number;
}

// ── Response mapper ───────────────────────────────────────────────────────────
function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins  = Math.floor(diff / 60000);
  if (mins < 1)   return "just now";
  if (mins < 60)  return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)   return `${hrs} hr${hrs > 1 ? "s" : ""} ago`;
  const days = Math.floor(hrs / 24);
  return `${days} day${days > 1 ? "s" : ""} ago`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapComplaint(raw: any): Complaint {
  return {
    id:          String(raw.id ?? ""),
    title:       raw.subject ?? raw.title ?? "",           // backend → subject
    description: raw.description ?? "",
    category:    raw.category ?? "other",
    priority:    raw.priority ?? "medium",
    status:      raw.status ?? "open",
    flatNumber:  raw.flatNumber ?? "",
    blockName:   raw.blockName ?? "",                      // not in backend, safe default
    ownerName:   raw.raisedByName ?? raw.ownerName ?? "",  // backend → raisedByName
    assignedTo:  raw.assignedToName ?? raw.assignedTo ?? null,
    createdAt:   raw.createdAt ?? new Date().toISOString(),
    updatedAt:   raw.updatedAt ?? new Date().toISOString(),
    resolvedAt:  raw.resolvedAt ?? null,
    timeAgo:     relativeTime(raw.createdAt ?? new Date().toISOString()),
    comments:    Array.isArray(raw.comments) ? raw.comments : [],
  };
}

// ── GET /api/complaints ───────────────────────────────────────────────────────
export async function getComplaints(
  filters: ComplaintFilters = {},
): Promise<ComplaintsResult> {
  const p = new URLSearchParams();
  if (filters.status)   p.set("status",   filters.status);
  if (filters.priority) p.set("priority", filters.priority);
  if (filters.category) p.set("category", filters.category);
  if (filters.page)     p.set("page",     String(filters.page));
  if (filters.pageSize) p.set("pageSize", String(filters.pageSize));

  try {
    const res = await apiFetch(`/api/complaints?${p.toString()}`);
    if (!res.ok) return { success: false, error: await extractError(res) };

    const json = await res.json();
    // Backend returns: { data: ComplaintDto[], totalItems, totalPages, page, pageSize }
    // Frontend expects: { data: Complaint[], total, page, pageSize }
    return {
      success: true,
      data: {
        data:     (json.data ?? []).map(mapComplaint),
        total:    json.totalItems ?? json.total ?? 0,
        page:     json.page     ?? 1,
        pageSize: json.pageSize ?? 20,
      },
    };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── GET /api/complaints/{id} ──────────────────────────────────────────────────
export async function getComplaint(id: string): Promise<ComplaintResult> {
  try {
    const res = await apiFetch(`/api/complaints/${id}`);
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: mapComplaint(await res.json()) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── POST /api/complaints ──────────────────────────────────────────────────────
// Backend expects: { subject, description, category, priority }
export async function createComplaint(
  payload: CreateComplaintRequest,
): Promise<ComplaintResult> {
  try {
    const body = {
      subject:     payload.title,        // frontend "title" → backend "subject"
      description: payload.description,
      category:    payload.category,
      priority:    payload.priority,
    };
    const res = await apiFetch("/api/complaints", {
      method: "POST",
      body:   JSON.stringify(body),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: mapComplaint(await res.json()) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── PUT /api/complaints/{id} ──────────────────────────────────────────────────
// Backend expects: { status, resolutionNote? }
// assignedTo is a free-text name; backend needs a Guid for assignedToUserId,
// so we fold it into resolutionNote when provided.
export async function updateComplaint(
  id:      string,
  payload: UpdateStatusRequest,
): Promise<SimpleResult> {
  try {
    const noteParts: string[] = [];
    if (payload.assignedTo) noteParts.push(`Assigned to: ${payload.assignedTo}`);
    if (payload.note)       noteParts.push(payload.note);

    const body: Record<string, unknown> = {
      status: payload.status,
    };
    if (noteParts.length > 0) body.resolutionNote = noteParts.join(" — ");

    const res = await apiFetch(`/api/complaints/${id}`, {
      method: "PUT",
      body:   JSON.stringify(body),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, message: "Complaint updated successfully." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── DELETE /api/complaints/{id} ───────────────────────────────────────────────
export async function deleteComplaint(id: string): Promise<SimpleResult> {
  try {
    const res = await apiFetch(`/api/complaints/${id}`, { method: "DELETE" });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Complaint deleted." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}
