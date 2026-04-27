// =============================================================================
// types/auth.ts — TypeScript interfaces for Module 1 (Authentication)
//
// WHY define types here (not inline)?
//   One source of truth — if the backend C# DTOs change, we update this file
//   and TypeScript flags every broken callsite automatically.
//
// These types mirror the C# DTOs in RwaPortal/Dtos/Auth/:
//   LoginRequest.cs  → LoginRequest
//   AuthResponse.cs  → LoginResponse + AuthUser
// =============================================================================

/** Payload sent to POST /api/auth/login — mirrors C# LoginRequest.cs */
export interface LoginRequest {
  email: string;
  password: string;
}

/**
 * User object returned inside every successful auth response.
 * Mirrors C# AuthUserDto in AuthResponse.cs.
 *
 * WHY firstName + lastName (not name)?
 *   The backend stores them separately so we can address users formally
 *   (e.g. "Dear Mr. Sharma") vs casually ("Hi Raj").
 */
export interface AuthUser {
  id: string;          // Guid from C# — arrives as a lowercase UUID string
  email: string;
  firstName: string;
  lastName: string;
  /** Role string from the DB — e.g. "superadmin", "president", "resident", "tenant" */
  role: string;
}

/**
 * Successful response from POST /api/auth/login.
 * Mirrors C# AuthResponse.cs.
 *
 * WHY accessToken (not just token)?
 *   Distinguishes it from the refreshToken clearly.
 *   The access token is short-lived (expiresIn = 900s = 15 min).
 *   The refresh token is long-lived (7 days) and used to silently renew the access token.
 */
export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;   // seconds until accessToken expires (900 = 15 min)
  user: AuthUser;
}

/**
 * Error shape returned by AuthController on failure.
 * The controller returns: return Unauthorized(new { message = ex.Message });
 * — so the JSON is simply { "message": "..." }, NOT ASP.NET ProblemDetails.
 */
export interface ApiError {
  message: string;
}

/** Discriminated union so callers never need try/catch */
export type LoginResult =
  | { success: true; data: LoginResponse }
  | { success: false; error: string };

// =============================================================================
// Register types — mirrors RegisterRequest.cs and RegisterResponse.cs
// =============================================================================

/**
 * Payload sent to POST /api/auth/register.
 * Requires a valid admin JWT in the Authorization header.
 * roleId maps to the seeded roles table:
 *   1=superadmin, 2=president, 3=secretary, 4=treasurer,
 *   5=committee_member, 6=resident, 7=tenant, 8=guard
 */
export interface RegisterRequest {
  email: string;
  phoneNumber: string;
  password: string;
  firstName: string;
  lastName: string;
  roleId: number;
}

/** Response from POST /api/auth/register (201 Created) — mirrors RegisterResponse.cs */
export interface RegisterResponse {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  message: string;
}

export type RegisterResult =
  | { success: true; data: RegisterResponse }
  | { success: false; error: string };
