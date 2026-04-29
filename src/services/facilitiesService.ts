// =============================================================================
// services/facilitiesService.ts — Facility Booking API calls
//
// Facilities:  GET/POST/PUT  /api/facilities
// Bookings:    GET/POST/PATCH /api/bookings
// Guests:      POST/DELETE   /api/bookings/{id}/guests
// =============================================================================

import { apiFetch, extractError } from "./apiFetch";
import type {
  Facility,
  FacilityStats,
  AvailabilityResponse,
  AvailabilitySlot,
  CostEstimate,
  CostEstimateRequest,
  Booking,
  BookingGuest,
  CreateFacilityRequest,
  MaintenanceModeRequest,
  CreateBookingRequest,
  ApproveBookingRequest,
  CancelBookingRequest,
  AddGuestRequest,
  BookingListFilters,
  FacilitiesResult,
  FacilityResult,
  FacilityStatsResult,
  AvailabilityResult,
  CostEstimateResult,
  BookingListResult,
  BookingResult,
  BookingCreateResult,
  GuestResult,
  SimpleResult,
} from "../types/facilities";

// ── Mappers ───────────────────────────────────────────────────────────────────

function mapFacility(raw: any): Facility {
  return {
    id:                        raw.id,
    name:                      raw.name                      ?? "",
    description:               raw.description               ?? "",
    category:                  raw.category                  ?? "general",
    capacity:                  raw.capacity                  ?? 0,
    bookingFeePerHour:         raw.bookingFeePerHour         ?? 0,
    peakHourMultiplier:        raw.peakHourMultiplier        ?? 1,
    peakHoursFrom:             raw.peakHoursFrom             ?? null,
    peakHoursTo:               raw.peakHoursTo               ?? null,
    securityDeposit:           raw.securityDeposit           ?? 0,
    guestChargePerHead:        raw.guestChargePerHead        ?? 0,
    maxGuestsAllowed:          raw.maxGuestsAllowed          ?? 0,
    availableFrom:             raw.availableFrom             ?? "06:00",
    availableTo:               raw.availableTo               ?? "22:00",
    maxAdvanceBookingDays:     raw.maxAdvanceBookingDays     ?? 30,
    minAdvanceBookingHours:    raw.minAdvanceBookingHours    ?? 1,
    maxBookingsPerMonth:       raw.maxBookingsPerMonth       ?? 0,
    minGapBetweenBookingsDays: raw.minGapBetweenBookingsDays ?? 0,
    requiresApproval:          raw.requiresApproval          ?? false,
    isActive:                  raw.isActive                  ?? true,
    isUnderMaintenance:        raw.isUnderMaintenance        ?? false,
    maintenanceNote:           raw.maintenanceNote           ?? null,
    maintenanceUntil:          raw.maintenanceUntil          ?? null,
    createdAt:                 raw.createdAt,
  };
}

function mapBookingGuest(raw: any): BookingGuest {
  return {
    id:       raw.id,
    name:     raw.name     ?? "",
    phone:    raw.phone    ?? "",
    relation: raw.relation ?? "",
  };
}

function mapBooking(raw: any): Booking {
  return {
    id:                 raw.id,
    facilityId:         raw.facilityId         ?? "",
    facilityName:       raw.facilityName       ?? "",
    facilityCategory:   raw.facilityCategory   ?? "",
    bookedByUserId:     raw.bookedByUserId      ?? "",
    bookedByName:       raw.bookedByName        ?? "",
    bookedByPhone:      raw.bookedByPhone       ?? "",
    bookingDate:        raw.bookingDate,
    startTime:          raw.startTime,
    endTime:            raw.endTime,
    guestCount:         raw.guestCount          ?? 0,
    purpose:            raw.purpose             ?? "",
    notes:              raw.notes               ?? null,
    baseAmount:         raw.baseAmount          ?? 0,
    guestAmount:        raw.guestAmount         ?? 0,
    securityDeposit:    raw.securityDeposit     ?? 0,
    totalAmount:        raw.totalAmount         ?? 0,
    paymentStatus:      raw.paymentStatus       ?? "pending",
    refundAmount:       raw.refundAmount        ?? 0,
    status:             raw.status,
    approvedByName:     raw.approvedByName      ?? null,
    approvedAt:         raw.approvedAt          ?? null,
    rejectionReason:    raw.rejectionReason     ?? null,
    cancellationReason: raw.cancellationReason  ?? null,
    cancelledAt:        raw.cancelledAt         ?? null,
    createdAt:          raw.createdAt,
    guests:             (raw.guests ?? []).map(mapBookingGuest),
  };
}

function mapSlot(raw: any): AvailabilitySlot {
  return {
    startTime:            raw.startTime,
    endTime:              raw.endTime,
    isAvailable:          raw.isAvailable          ?? true,
    estimatedCostPerHour: raw.estimatedCostPerHour ?? 0,
    isPeakHour:           raw.isPeakHour            ?? false,
  };
}

function pagedBookings(raw: any): { data: Booking[]; total: number; page: number; pageSize: number } {
  const items: any[] = Array.isArray(raw) ? raw : (raw.data ?? raw.items ?? []);
  return {
    data:     items.map(mapBooking),
    total:    Array.isArray(raw) ? raw.length : (raw.total ?? raw.totalItems ?? items.length),
    page:     Array.isArray(raw) ? 1          : (raw.page ?? 1),
    pageSize: Array.isArray(raw) ? items.length : (raw.pageSize ?? 20),
  };
}

// "HH:mm" → "HH:mm:ss"
export function toTimeSec(t: string): string {
  return t.split(":").length === 2 ? `${t}:00` : t;
}

// ── Facilities ────────────────────────────────────────────────────────────────

/** GET /api/facilities?category=&active= */
export async function getFacilities(
  category?: string,
  active?: boolean,
): Promise<FacilitiesResult> {
  const p = new URLSearchParams();
  if (category)          p.set("category", category);
  if (active !== undefined) p.set("active", String(active));

  try {
    const res = await apiFetch(`/api/facilities${p.size ? `?${p}` : ""}`);
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw = await res.json();
    const items: any[] = Array.isArray(raw) ? raw : (raw.data ?? raw.items ?? []);
    return { success: true, data: items.map(mapFacility) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** GET /api/facilities/{id} */
export async function getFacility(id: string): Promise<FacilityResult> {
  try {
    const res = await apiFetch(`/api/facilities/${id}`);
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: mapFacility(await res.json()) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** GET /api/facilities/stats */
export async function getFacilityStats(): Promise<FacilityStatsResult> {
  try {
    const res = await apiFetch("/api/facilities/stats");
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw = await res.json();
    return {
      success: true,
      data: {
        totalFacilities:        raw.totalFacilities        ?? 0,
        activeFacilities:       raw.activeFacilities       ?? 0,
        underMaintenance:       raw.underMaintenance       ?? 0,
        totalBookingsThisMonth: raw.totalBookingsThisMonth ?? 0,
        pendingApprovalCount:   raw.pendingApprovalCount   ?? 0,
        cancelledThisMonth:     raw.cancelledThisMonth     ?? 0,
        revenueThisMonth:       raw.revenueThisMonth       ?? 0,
        topUsed: (raw.topUsed ?? []).map((t: any) => ({
          facilityName: t.facilityName ?? "",
          bookingCount: t.bookingCount ?? 0,
          revenue:      t.revenue      ?? 0,
        })),
      },
    };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** POST /api/facilities — create */
export async function createFacility(
  payload: CreateFacilityRequest,
): Promise<FacilityResult> {
  try {
    const res = await apiFetch("/api/facilities", {
      method: "POST",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: mapFacility(await res.json()) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** PUT /api/facilities/{id} — update */
export async function updateFacility(
  id:      string,
  payload: Partial<CreateFacilityRequest>,
): Promise<FacilityResult> {
  try {
    const res = await apiFetch(`/api/facilities/${id}`, {
      method: "PUT",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: mapFacility(await res.json()) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** PATCH /api/facilities/{id}/toggle — activate/deactivate */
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

/** PATCH /api/facilities/{id}/maintenance — set maintenance mode */
export async function setMaintenanceMode(
  id:      string,
  payload: MaintenanceModeRequest,
): Promise<SimpleResult> {
  try {
    const res = await apiFetch(`/api/facilities/${id}/maintenance`, {
      method: "PATCH",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Maintenance mode updated." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── Availability ──────────────────────────────────────────────────────────────

/** GET /api/facilities/{id}/availability?date= */
export async function getAvailability(
  facilityId: string,
  date:        string,
): Promise<AvailabilityResult> {
  try {
    const res = await apiFetch(
      `/api/facilities/${facilityId}/availability?date=${encodeURIComponent(date)}`,
    );
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw = await res.json();
    return {
      success: true,
      data: {
        facilityId:   raw.facilityId   ?? facilityId,
        facilityName: raw.facilityName ?? "",
        date:         raw.date         ?? date,
        isOpen:       raw.isOpen       ?? true,
        closedReason: raw.closedReason ?? null,
        slots:        (raw.slots       ?? []).map(mapSlot),
        bookedSlots:  (raw.bookedSlots ?? []).map((b: any) => ({
          startTime: b.startTime,
          endTime:   b.endTime,
        })),
      },
    };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** POST /api/facilities/{id}/cost-estimate */
export async function getCostEstimate(
  facilityId: string,
  payload:    CostEstimateRequest,
): Promise<CostEstimateResult> {
  try {
    const body = {
      bookingDate: payload.bookingDate,
      startTime:   toTimeSec(payload.startTime),
      endTime:     toTimeSec(payload.endTime),
      guestCount:  payload.guestCount,
    };
    const res = await apiFetch(`/api/facilities/${facilityId}/cost-estimate`, {
      method: "POST",
      body:   JSON.stringify(body),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw = await res.json();
    return {
      success: true,
      data: {
        durationHours:   raw.durationHours   ?? 0,
        baseAmount:      raw.baseAmount      ?? 0,
        peakSurcharge:   raw.peakSurcharge   ?? 0,
        guestAmount:     raw.guestAmount     ?? 0,
        securityDeposit: raw.securityDeposit ?? 0,
        totalAmount:     raw.totalAmount     ?? 0,
        hasPeakHours:    raw.hasPeakHours    ?? false,
        breakdown:       raw.breakdown       ?? "",
      },
    };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── Bookings ──────────────────────────────────────────────────────────────────

/** GET /api/bookings — all bookings (admin) */
export async function getAllBookings(
  filters: BookingListFilters = {},
): Promise<BookingListResult> {
  const p = new URLSearchParams();
  if (filters.facilityId) p.set("facilityId", filters.facilityId);
  if (filters.userId)     p.set("userId",     filters.userId);
  if (filters.status)     p.set("status",     filters.status);
  if (filters.dateFrom)   p.set("dateFrom",   filters.dateFrom);
  if (filters.dateTo)     p.set("dateTo",     filters.dateTo);
  p.set("page",     String(filters.page     ?? 1));
  p.set("pageSize", String(filters.pageSize ?? 20));

  try {
    const res = await apiFetch(`/api/bookings?${p.toString()}`);
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw = await res.json();
    return { success: true, ...pagedBookings(raw) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** GET /api/bookings/my — own bookings */
export async function getMyBookings(
  status?:   string,
  page  = 1,
  pageSize = 20,
): Promise<BookingListResult> {
  const p = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (status) p.set("status", status);

  try {
    const res = await apiFetch(`/api/bookings/my?${p.toString()}`);
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw = await res.json();
    return { success: true, ...pagedBookings(raw) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** GET /api/bookings/today?facilityId= — today's bookings (admin/guard) */
export async function getTodayBookings(
  facilityId?: string,
): Promise<{ success: true; data: Booking[] } | { success: false; error: string }> {
  const p = new URLSearchParams();
  if (facilityId) p.set("facilityId", facilityId);

  try {
    const res = await apiFetch(`/api/bookings/today${p.size ? `?${p}` : ""}`);
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw = await res.json();
    const items: any[] = Array.isArray(raw) ? raw : (raw.data ?? []);
    return { success: true, data: items.map(mapBooking) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** GET /api/bookings/{id} */
export async function getBookingDetail(id: string): Promise<BookingResult> {
  try {
    const res = await apiFetch(`/api/bookings/${id}`);
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: mapBooking(await res.json()) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** POST /api/bookings — create booking */
export async function createBooking(
  payload: CreateBookingRequest,
): Promise<BookingCreateResult> {
  try {
    const body = {
      ...payload,
      startTime: toTimeSec(payload.startTime),
      endTime:   toTimeSec(payload.endTime),
    };
    const res = await apiFetch("/api/bookings", {
      method: "POST",
      body:   JSON.stringify(body),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw = await res.json();
    return {
      success:         true,
      bookingId:       raw.bookingId,
      status:          raw.status,
      totalAmount:     raw.totalAmount     ?? 0,
      securityDeposit: raw.securityDeposit ?? 0,
      message:         raw.message         ?? "Booking created.",
    };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** PATCH /api/bookings/{id}/approve — approve or reject */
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

/** PATCH /api/bookings/{id}/cancel — cancel with reason */
export async function cancelBooking(
  id:      string,
  payload: CancelBookingRequest,
): Promise<SimpleResult> {
  try {
    const res = await apiFetch(`/api/bookings/${id}/cancel`, {
      method: "PATCH",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Booking cancelled." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** PATCH /api/bookings/{id}/complete */
export async function completeBooking(id: string): Promise<SimpleResult> {
  try {
    const res = await apiFetch(`/api/bookings/${id}/complete`, { method: "PATCH" });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Booking marked as completed." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── Guests ────────────────────────────────────────────────────────────────────

/** POST /api/bookings/{id}/guests */
export async function addGuest(
  bookingId: string,
  payload:   AddGuestRequest,
): Promise<GuestResult> {
  try {
    const res = await apiFetch(`/api/bookings/${bookingId}/guests`, {
      method: "POST",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: mapBookingGuest(await res.json()) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** DELETE /api/bookings/{id}/guests/{guestId} */
export async function removeGuest(
  bookingId: string,
  guestId:   string,
): Promise<SimpleResult> {
  try {
    const res = await apiFetch(`/api/bookings/${bookingId}/guests/${guestId}`, {
      method: "DELETE",
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Guest removed." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}
