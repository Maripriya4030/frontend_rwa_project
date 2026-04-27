// =============================================================================
// types/flat.ts — TypeScript interfaces for flat & block data
//
// Mirrors the C# DTOs in RwaPortal/Dtos/Flat/:
//   BlockDto.cs           → Block
//   RegisterFlatRequest.cs → RegisterFlatRequest
//   FlatDto.cs            → FlatDetails
// =============================================================================

/** One entry in the block dropdown — from GET /api/blocks */
export interface Block {
  id: string;
  name: string;   // "Block A", "Tower 1", etc.
}

/**
 * Body sent to POST /api/flats — mirrors C# RegisterFlatRequest.cs
 *
 * WHY ownerId optional?
 *   Resident self-registration → omit it (backend uses JWT sub claim).
 *   Admin registering for someone else → include the target user's id.
 */
export interface RegisterFlatRequest {
  blockId: string;
  flatNumber: string;   // e.g. "A-101"
  flatType: string;     // "1BHK" | "2BHK" | "3BHK" | "4BHK" | "penthouse"
  areaSqft: number;
  parkingCharges: number;
  ownerId?: string;     // omit for self-registration
}

/** Response from POST /api/flats and GET /api/flats/my — mirrors C# FlatDto.cs */
export interface FlatDetails {
  id: string;
  flatNumber: string;
  flatType: string;
  areaSqft: number;
  parkingCharges: number;
  isActive: boolean;
  blockId: string;
  blockName: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  createdAt: string;   // ISO 8601 string from JSON — parse with new Date() when displaying
}

/** API result union — same pattern used in auth.ts */
export type FlatResult =
  | { success: true;  data: FlatDetails }
  | { success: false; error: string };

export type BlocksResult =
  | { success: true;  data: Block[] }
  | { success: false; error: string };
