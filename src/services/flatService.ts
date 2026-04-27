// =============================================================================
// services/flatService.ts — HTTP calls to the Flat & Block API
//
// Endpoints:
//   GET  /api/blocks      → fetch all blocks for the dropdown
//   POST /api/flats       → register a flat
//   GET  /api/flats/my    → fetch the current resident's own flat
//
// WHY a separate flatService (not inside authService)?
//   authService owns identity/token concerns.
//   flatService owns flat-management concerns.
//   Keeping them separate means adding a FlatService test file
//   doesn't pull in JWT or login logic.
// =============================================================================

import type { RegisterFlatRequest, FlatResult, BlocksResult, Block } from "../types/flat";
import { tokenStorage } from "./authService";

type BlockResult = { success: true; data: Block } | { success: false; error: string };

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

// ---------------------------------------------------------------------------
// Shared helper — builds headers with the saved JWT
// WHY a helper (not inline)?
//   Every flat endpoint needs Authorization: Bearer <token>.
//   One helper means we never forget the header on a new endpoint.
// ---------------------------------------------------------------------------
function authHeaders(): HeadersInit {
  const token = tokenStorage.getAccessToken() ?? "";
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

// ---------------------------------------------------------------------------
// Shared error extractor — backend returns { message: "..." } on failure
// ---------------------------------------------------------------------------
async function extractError(response: Response): Promise<string> {
  const body = await response.json().catch(() => null);
  return body?.message ?? "Something went wrong. Please try again.";
}

// ---------------------------------------------------------------------------
// POST /api/blocks — superadmin/president/secretary only
// ---------------------------------------------------------------------------
export async function createBlock(name: string): Promise<BlockResult> {
  try {
    const response = await fetch(`${API_BASE}/api/blocks`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ name }),
    });
    if (!response.ok) {
      return { success: false, error: await extractError(response) };
    }
    const data = await response.json();
    return { success: true, data };
  } catch {
    return { success: false, error: "Cannot reach the server." };
  }
}

// ---------------------------------------------------------------------------
// GET /api/blocks
// ---------------------------------------------------------------------------
export async function getBlocks(): Promise<BlocksResult> {
  try {
    const response = await fetch(`${API_BASE}/api/blocks`, {
      headers: authHeaders(),
    });

    if (!response.ok) {
      return { success: false, error: await extractError(response) };
    }

    const data = await response.json();
    return { success: true, data };
  } catch {
    return { success: false, error: "Cannot reach the server." };
  }
}

// ---------------------------------------------------------------------------
// POST /api/flats
// Resident self-registers → omit ownerId (backend picks it from JWT).
// Admin registers for someone else → include ownerId.
// ---------------------------------------------------------------------------
export async function registerFlat(payload: RegisterFlatRequest): Promise<FlatResult> {
  try {
    const response = await fetch(`${API_BASE}/api/flats`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      return { success: false, error: await extractError(response) };
    }

    const data = await response.json();
    return { success: true, data };
  } catch {
    return { success: false, error: "Cannot reach the server." };
  }
}

// ---------------------------------------------------------------------------
// GET /api/flats/my
// Returns 404 if the logged-in resident has no flat yet.
// The frontend uses this on startup to decide whether to show the
// registration form or the dashboard.
// ---------------------------------------------------------------------------
export async function getMyFlat(): Promise<FlatResult> {
  try {
    const response = await fetch(`${API_BASE}/api/flats/my`, {
      headers: authHeaders(),
    });

    if (response.status === 404) {
      return { success: false, error: "no_flat" };   // sentinel — not a real error
    }

    if (!response.ok) {
      return { success: false, error: await extractError(response) };
    }

    const data = await response.json();
    return { success: true, data };
  } catch {
    return { success: false, error: "Cannot reach the server." };
  }
}
