// =============================================================================
// services/facilitiesService.ts — Module 7 API calls
//
// Complete API List — role-based:
//   GET    /api/facilities                  all roles
//   POST   /api/facilities                  SA PR SE — create facility
//   PUT    /api/facilities/{id}             SA PR SE — edit facility config
//   PATCH  /api/facilities/{id}/toggle      SA PR SE — enable / disable
//   GET    /api/bookings?facilityId=&date=  all roles (residents: own only)
//   POST   /api/bookings                    RE TE + admins — book a slot
//   PATCH  /api/bookings/{id}/approve       SA PR SE — approve / reject
//   DELETE /api/bookings/{id}              owner or admin — cancel
// =============================================================================

import { apiFetch, extractError } from "./apiFetch";
import type {
  FacilitiesResult,
  FacilityResult,
  BookingsResult,
  BookingResult,
  SimpleResult,
  CreateBookingRequest,
  ApproveBookingRequest,
  Facility,
} from "../types/facilities";

// ── Facilities ────────────────────────────────────────────────────────────────

/** GET /api/facilities — all active facilities */
export async function getFacilities(): Promise<FacilitiesResult> {
  try {
    const res = await apiFetch("/api/facilities");
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: await res.json() };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** POST /api/facilities — SA PR SE create facility */
export async function createFacility(
  payload: Omit<Facility, "id">,
): Promise<FacilityResult> {
  try {
    const res = await apiFetch("/api/facilities", {
      method: "POST",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: await res.json() };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** PUT /api/facilities/{id} — SA PR SE edit facility */
export async function updateFacility(
  id:      string,
  payload: Omit<Facility, "id">,
): Promise<FacilityResult> {
  try {
    const res = await apiFetch(`/api/facilities/${id}`, {
      method: "PUT",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: await res.json() };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** PATCH /api/facilities/{id}/toggle — SA PR SE enable/disable facility */
export async function toggleFacility(id: string): Promise<SimpleResult> {
  try {
    const res = await apiFetch(`/api/facilities/${id}/toggle`, { method: "PATCH" });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Facility updated." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── Bookings ──────────────────────────────────────────────────────────────────

/** GET /api/bookings?facilityId=&date= */
export async function getBookings(
  facilityId?: string,
  date?:       string,
): Promise<BookingsResult> {
  const p = new URLSearchParams();
  if (facilityId) p.set("facilityId", facilityId);
  if (date)       p.set("date", date);
  try {
    const res = await apiFetch(`/api/bookings${p.size ? `?${p}` : ""}`);
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: await res.json() };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** POST /api/bookings — RE TE + admins book a slot */
export async function createBooking(
  payload: CreateBookingRequest,
): Promise<BookingResult> {
  try {
    const res = await apiFetch("/api/bookings", {
      method: "POST",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: await res.json() };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** PATCH /api/bookings/{id}/approve — SA PR SE approve/reject a booking */
export async function approveBooking(
  id:      string,
  payload: ApproveBookingRequest,
): Promise<SimpleResult> {
  try {
    const res = await apiFetch(`/api/bookings/${id}/approve`, {
      method: "PATCH",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Booking updated." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** DELETE /api/bookings/{id} — owner or admin cancel */
export async function cancelBooking(id: string): Promise<SimpleResult> {
  try {
    const res = await apiFetch(`/api/bookings/${id}`, { method: "DELETE" });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Booking cancelled." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}
