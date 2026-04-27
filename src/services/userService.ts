import { tokenStorage } from "./authService";
import type { UsersResult } from "../types/user";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

function authHeaders(): HeadersInit {
  const token = tokenStorage.getAccessToken() ?? "";
  return { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
}

/** GET /api/users — returns up to 200 users for owner assignment dropdown */
export async function getUsers(): Promise<UsersResult> {
  try {
    const response = await fetch(`${API_BASE}/api/users?pageSize=200&isActive=true`, {
      headers: authHeaders(),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      return { success: false, error: body?.message ?? "Failed to load users." };
    }
    const json = await response.json();
    return { success: true, data: json.data };
  } catch {
    return { success: false, error: "Cannot reach the server." };
  }
}
