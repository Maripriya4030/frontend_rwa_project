// =============================================================================
// types/facilities.ts — Module 7: Facility Booking
// Mirrors C# DTOs in RwaPortal/Dtos/Facility/
// =============================================================================

export interface Facility {
  id:            string;
  name:          string;
  description:   string;
  capacity:      number;
  bookingFee:    number;        // ₹ per slot (0 = free)
  availableFrom: string;        // "HH:mm"
  availableTo:   string;        // "HH:mm"
}

export interface Booking {
  id:           string;
  facilityId:   string;         // populated client-side when needed
  facilityName: string;
  bookedByName: string;
  bookingDate:  string;         // "YYYY-MM-DD"  (DateOnly serialises as string)
  startTime:    string;         // "HH:mm:ss"   (TimeOnly serialises as string)
  endTime:      string;
  status:       "confirmed" | "cancelled" | "pending";
  notes:        string | null;
  createdAt:    string;         // ISO
}

export interface CreateBookingRequest {
  facilityId:  string;
  bookingDate: string;          // "YYYY-MM-DD"
  startTime:   string;          // "HH:mm:ss" or "HH:mm"
  endTime:     string;
  notes?:      string;
}

export interface ApproveBookingRequest {
  approve: boolean;
  reason?: string;
}

// Result unions
export type FacilitiesResult =
  | { success: true;  data: Facility[] }
  | { success: false; error: string };

export type FacilityResult =
  | { success: true;  data: Facility }
  | { success: false; error: string };

export type BookingsResult =
  | { success: true;  data: Booking[] }
  | { success: false; error: string };

export type BookingResult =
  | { success: true;  data: Booking }
  | { success: false; error: string };

export type SimpleResult =
  | { success: true;  message: string }
  | { success: false; error: string };
