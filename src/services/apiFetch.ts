// =============================================================================
// services/apiFetch.ts — Authenticated fetch wrapper with JWT token refresh
//
// Flow (per Workflow Guide §3 — Login Flow C):
//   1. Attach Authorization: Bearer <accessToken> to every request
//   2. If response is 401 → POST /api/auth/refresh with refreshToken
//   3. On refresh success  → save new tokens, retry original request once
//   4. On refresh failure  → call onUnauthorized() (App logs user out)
//
// Usage:
//   import { apiFetch } from "./apiFetch";
//   const res = await apiFetch("/api/billing?month=4&year=2026");
// =============================================================================

import { tokenStorage } from "./authService";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

// Registered by App.tsx — called when refresh token is also expired
let unauthorizedHandler: (() => void) | null = null;

export function registerUnauthorizedHandler(fn: () => void) {
  unauthorizedHandler = fn;
}

// ---------------------------------------------------------------------------
// Refresh the access token silently in the background
// ---------------------------------------------------------------------------
async function attemptTokenRefresh(): Promise<string | null> {
  const refreshToken = tokenStorage.getRefreshToken();
  if (!refreshToken) return null;

  try {
    const res = await fetch(`${API_BASE}/api/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });

    if (!res.ok) return null;

    const data = await res.json();
    tokenStorage.save(data.accessToken, data.refreshToken);
    return data.accessToken;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Main wrapper — use instead of raw fetch() for all authenticated endpoints
// ---------------------------------------------------------------------------
export async function apiFetch(
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  const buildHeaders = (token: string): HeadersInit => {
    const base: Record<string, string> = { Authorization: `Bearer ${token}` };
    // Only inject Content-Type when the request has a body (POST / PUT / PATCH).
    // GET / HEAD / DELETE requests with no body must NOT carry Content-Type — some
    // servers reject them, and it causes issues with blob/PDF downloads.
    if (init.body != null) {
      base["Content-Type"] = "application/json";
    }
    return { ...base, ...(init.headers as Record<string, string> | undefined ?? {}) };
  };

  // First attempt
  const token = tokenStorage.getAccessToken() ?? "";
  let response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: buildHeaders(token),
  });

  // On 401 — try to refresh once, then retry
  if (response.status === 401) {
    const newToken = await attemptTokenRefresh();

    if (newToken) {
      response = await fetch(`${API_BASE}${path}`, {
        ...init,
        headers: buildHeaders(newToken),
      });
    } else {
      // Refresh token also expired → force logout
      unauthorizedHandler?.();
    }
  }

  return response;
}

// ---------------------------------------------------------------------------
// Convenience helper — extracts { message } from error responses
// ---------------------------------------------------------------------------
export async function extractError(res: Response): Promise<string> {
  const body = await res.json().catch(() => null);
  return body?.message ?? "Something went wrong. Please try again.";
}
