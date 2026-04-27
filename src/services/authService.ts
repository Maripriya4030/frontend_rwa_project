// =============================================================================
// services/authService.ts — HTTP calls to the ASP.NET Core Auth API
//
// WHY a separate service file (not fetch inside the component)?
//   Components should only care about rendering; network logic lives here.
//   When we add RTK Query (Module 8), we replace this file — components stay
//   unchanged.
//
// WHY relative URL "/api/..." instead of "http://localhost:7000/api/..."?
//   The Vite dev server is configured as a PROXY (see vite.config.ts):
//     - Browser requests  → http://localhost:5173/api/auth/login
//     - Vite forwards     → http://localhost:7000/api/auth/login  (server-side)
//   Because the forwarding is server-to-server, the browser never crosses
//   origins, so CORS headers are not needed for development.
//   In production, set VITE_API_BASE_URL to the deployed API URL and
//   remove the proxy — the relative path becomes an absolute URL automatically.
// =============================================================================

import type { AuthUser, LoginRequest, LoginResult, RegisterRequest, RegisterResult } from "../types/auth";

// Empty string = relative URL (uses Vite proxy in dev).
// In production: set VITE_API_BASE_URL=https://api.yourdomain.com in the CI env.
const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

/**
 * POST /api/auth/login
 *
 * Returns a discriminated union so callers don't need try/catch:
 *   const result = await login(creds);
 *   if (!result.success) { setError(result.error); return; }
 *   tokenStorage.save(result.data.accessToken, result.data.refreshToken);
 */
export async function login(credentials: LoginRequest): Promise<LoginResult> {
  try {
    const response = await fetch(`${API_BASE}/api/auth/login`, {
      method: "POST",
      headers: {
        // WHY Content-Type: application/json?
        //   ASP.NET Core's [FromBody] only deserialises the body when this
        //   header is present. Omitting it → 415 Unsupported Media Type.
        "Content-Type": "application/json",
      },
      body: JSON.stringify(credentials),
    });

    if (!response.ok) {
      // AuthController returns: Unauthorized(new { message = ex.Message })
      //                    or:  StatusCode(423, new { message = ex.Message })
      // So we read { message } — NOT ASP.NET Core ProblemDetails ({ title, detail }).
      const body = await response.json().catch(() => null);
      const message = body?.message ?? "Login failed. Please try again.";

      // 423 = account locked — give a more specific hint
      if (response.status === 423) {
        return { success: false, error: message };
      }

      return { success: false, error: message };
    }

    const data = await response.json();
    return { success: true, data };
  } catch {
    // Fetch throws only on network failure (offline, CORS blocked, DNS error)
    return {
      success: false,
      error: "Cannot reach the server. Is the backend running on port 7000?",
    };
  }
}

/**
 * POST /api/auth/seed-admin  (no auth required)
 *
 * Creates the first superadmin when the users table is empty.
 * The backend should reject this if any user already exists.
 */
export interface SeedAdminRequest {
  firstName:   string;
  lastName:    string;
  email:       string;
  phoneNumber: string;
  password:    string;
}

export async function seedAdmin(data: SeedAdminRequest): Promise<RegisterResult> {
  try {
    const response = await fetch(`${API_BASE}/api/auth/seed-admin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      return { success: false, error: body?.message ?? "Setup failed." };
    }

    const result = await response.json();
    return { success: true, data: result };
  } catch {
    return {
      success: false,
      error: "Cannot reach the server. Is the backend running on port 7000?",
    };
  }
}

/**
 * POST /api/auth/register  (requires admin JWT in Authorization header)
 *
 * WHY pass the token as a parameter instead of reading from tokenStorage?
 *   Makes the function testable and explicit — the caller decides which token
 *   to use rather than having the service silently reach into localStorage.
 */
export async function register(
  data: RegisterRequest,
  accessToken: string
): Promise<RegisterResult> {
  try {
    const response = await fetch(`${API_BASE}/api/auth/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // WHY Bearer prefix?
        //   ASP.NET Core's JwtBearerDefaults scheme expects "Bearer <token>".
        //   Without it, UseAuthentication() ignores the header → 401.
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      return { success: false, error: body?.message ?? "Registration failed." };
    }

    const result = await response.json();
    return { success: true, data: result };
  } catch {
    return {
      success: false,
      error: "Cannot reach the server. Is the backend running on port 7000?",
    };
  }
}

// =============================================================================
// Token helpers
//
// WHY localStorage?
//   Simplest for a closed apartment portal (desktop-oriented, admin users).
//   For a public-facing app we would use httpOnly cookies (immune to XSS).
//
// Keys are prefixed with "rwa_" to avoid collisions with other apps on the
// same localhost origin during development.
// =============================================================================

const ACCESS_KEY  = "rwa_access_token";
const REFRESH_KEY = "rwa_refresh_token";
const USER_KEY    = "rwa_user";

export const tokenStorage = {
  /** Save both tokens after a successful login or token refresh */
  save(accessToken: string, refreshToken: string) {
    localStorage.setItem(ACCESS_KEY, accessToken);
    localStorage.setItem(REFRESH_KEY, refreshToken);
  },
  getAccessToken:  () => localStorage.getItem(ACCESS_KEY),
  getRefreshToken: () => localStorage.getItem(REFRESH_KEY),
  /** Call on logout — removes both tokens so the user is fully signed out */
  clear() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

/** Persists the AuthUser object so it survives hard refresh */
export const userStorage = {
  save(user: AuthUser) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  load(): AuthUser | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch { return null; }
  },
  clear() {
    localStorage.removeItem(USER_KEY);
  },
};

/** True if the JWT is missing or its exp timestamp has passed (5 s grace) */
export function isTokenExpired(token: string): boolean {
  const payload = decodeJwt(token);
  if (!payload?.exp) return true;
  return Date.now() >= (payload.exp - 5) * 1000;
}

// ── JWT helpers ───────────────────────────────────────────────────────────────

/** Decode the JWT payload without verifying (client-side only — never trust for auth) */
function decodeJwt(token: string): Record<string, any> | null {
  try {
    const payload = token.split(".")[1];
    return JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return null;
  }
}

/** Get the current user's role from the stored JWT ("resident", "president", etc.) */
export function getCurrentUserRole(): string {
  const token = tokenStorage.getAccessToken();
  if (!token) return "";
  const payload = decodeJwt(token);
  // .NET JWT uses ClaimTypes.Role → "http://schemas.microsoft.com/ws/2008/06/identity/claims/role"
  return (
    payload?.["http://schemas.microsoft.com/ws/2008/06/identity/claims/role"] ??
    payload?.role ??
    ""
  );
}

/** Returns true if the current user is an admin/committee role */
export function isAdminRole(): boolean {
  const role = getCurrentUserRole();
  return ["superadmin", "president", "secretary", "treasurer", "committee_member"].includes(role);
}
