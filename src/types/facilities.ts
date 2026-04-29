// =============================================================================
// types/facilities.ts — Module: Facility Booking
// =============================================================================

export type FacilityCategory = "sports" | "social" | "wellness" | "outdoor" | "general";

export interface Facility {
  id:                       string;
  name:                     string;
  description:              string;
  category:                 FacilityCategory;
  capacity:                 number;
  bookingFeePerHour:        number;
  peakHourMultiplier:       number;
  peakHoursFrom:            string | null;
  peakHoursTo:              string | null;
  securityDeposit:          number;
  guestChargePerHead:       number;
  maxGuestsAllowed:         number;
  availableFrom:            string;
  availableTo:              string;
  maxAdvanceBookingDays:    number;
  minAdvanceBookingHours:   number;
  maxBookingsPerMonth:      number;
  minGapBetweenBookingsDays:number;
  requiresApproval:         boolean;
  isActive:                 boolean;
  isUnderMaintenance:       boolean;
  maintenanceNote:          string | null;
  maintenanceUntil:         string | null;
  createdAt:                string;
}

export interface FacilityStats {
  totalFacilities:       number;
  activeFacilities:      number;
  underMaintenance:      number;
  totalBookingsThisMonth:number;
  pendingApprovalCount:  number;
  cancelledThisMonth:    number;
  revenueThisMonth:      number;
  topUsed: Array<{
    facilityName: string;
    bookingCount: number;
    revenue:      number;
  }>;
}

export interface AvailabilitySlot {
  startTime:              string;
  endTime:                string;
  isAvailable:            boolean;
  estimatedCostPerHour:   number;
  isPeakHour:             boolean;
}

export interface AvailabilityResponse {
  facilityId:   string;
  facilityName: string;
  date:         string;
  isOpen:       boolean;
  closedReason: string | null;
  slots:        AvailabilitySlot[];
  bookedSlots:  Array<{ startTime: string; endTime: string }>;
}

export interface CostEstimateRequest {
  bookingDate: string;
  startTime:   string;
  endTime:     string;
  guestCount:  number;
}

export interface CostEstimate {
  durationHours:   number;
  baseAmount:      number;
  peakSurcharge:   number;
  guestAmount:     number;
  securityDeposit: number;
  totalAmount:     number;
  hasPeakHours:    boolean;
  breakdown:       string;
}

export interface BookingGuest {
  id?:      string;
  name:     string;
  phone:    string;
  relation: string;
}

export type BookingStatus =
  | "pending_approval" | "confirmed" | "rejected"
  | "cancelled"        | "completed";

export interface Booking {
  id:                string;
  facilityId:        string;
  facilityName:      string;
  facilityCategory:  string;
  bookedByUserId:    string;
  bookedByName:      string;
  bookedByPhone:     string;
  bookingDate:       string;
  startTime:         string;
  endTime:           string;
  guestCount:        number;
  purpose:           string;
  notes:             string | null;
  baseAmount:        number;
  guestAmount:       number;
  securityDeposit:   number;
  totalAmount:       number;
  paymentStatus:     string;
  refundAmount:      number;
  status:            BookingStatus;
  approvedByName:    string | null;
  approvedAt:        string | null;
  rejectionReason:   string | null;
  cancellationReason:string | null;
  cancelledAt:       string | null;
  createdAt:         string;
  guests:            BookingGuest[];
}

// ── Request types ─────────────────────────────────────────────────────────────

export interface CreateFacilityRequest {
  name:                      string;
  description?:              string;
  category:                  FacilityCategory;
  capacity:                  number;
  bookingFeePerHour:         number;
  peakHourMultiplier?:       number;
  peakHoursFrom?:            string;
  peakHoursTo?:              string;
  securityDeposit?:          number;
  guestChargePerHead?:       number;
  maxGuestsAllowed?:         number;
  availableFrom:             string;
  availableTo:               string;
  maxAdvanceBookingDays?:    number;
  minAdvanceBookingHours?:   number;
  maxBookingsPerMonth?:      number;
  minGapBetweenBookingsDays?:number;
  requiresApproval?:         boolean;
}

export interface MaintenanceModeRequest {
  underMaintenance:  boolean;
  maintenanceNote?:  string;
  maintenanceUntil?: string;
}

export interface CreateBookingRequest {
  facilityId:  string;
  bookingDate: string;
  startTime:   string;
  endTime:     string;
  guestCount:  number;
  purpose:     string;
  notes?:      string;
  guests?:     Array<{ name: string; phone: string; relation: string }>;
}

export interface ApproveBookingRequest {
  approve: boolean;
  reason?: string;
}

export interface CancelBookingRequest {
  reason: string;
}

export interface AddGuestRequest {
  name:     string;
  phone:    string;
  relation: string;
}

export interface BookingListFilters {
  facilityId?: string;
  userId?:     string;
  status?:     string;
  dateFrom?:   string;
  dateTo?:     string;
  page?:       number;
  pageSize?:   number;
}

// ── Result types ──────────────────────────────────────────────────────────────

export type FacilitiesResult =
  | { success: true;  data: Facility[] }
  | { success: false; error: string };

export type FacilityResult =
  | { success: true;  data: Facility }
  | { success: false; error: string };

export type FacilityStatsResult =
  | { success: true;  data: FacilityStats }
  | { success: false; error: string };

export type AvailabilityResult =
  | { success: true;  data: AvailabilityResponse }
  | { success: false; error: string };

export type CostEstimateResult =
  | { success: true;  data: CostEstimate }
  | { success: false; error: string };

export type BookingListResult =
  | { success: true;  data: Booking[]; total: number; page: number; pageSize: number }
  | { success: false; error: string };

export type BookingResult =
  | { success: true;  data: Booking }
  | { success: false; error: string };

export type BookingCreateResult =
  | { success: true; bookingId: string; status: BookingStatus; totalAmount: number; securityDeposit: number; message: string }
  | { success: false; error: string };

export type GuestResult =
  | { success: true;  data: BookingGuest }
  | { success: false; error: string };

export type SimpleResult =
  | { success: true;  message: string }
  | { success: false; error: string };
