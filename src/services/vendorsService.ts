// =============================================================================
// services/vendorsService.ts — Vendor & Staff API calls
//
// Vendor APIs:     GET/POST/PUT/DELETE /api/vendors
// Work Order APIs: GET/POST/PUT        /api/work-orders
// Visit APIs:      GET/POST/PUT        /api/work-orders/vendor-visits
// Invoice APIs:    POST/PUT            /api/work-orders/{id}/invoice
// =============================================================================

import { apiFetch, extractError } from "./apiFetch";
import type {
  Vendor,
  VendorStats,
  WorkOrder,
  WorkOrderInvoice,
  VendorVisit,
  VendorListResult,
  VendorResult,
  VendorStatsResult,
  WorkOrderListResult,
  WorkOrderResult,
  VendorVisitListResult,
  VendorVisitResult,
  CreateVendorRequest,
  BlacklistVendorRequest,
  RateVendorRequest,
  CreateWorkOrderRequest,
  CompleteWorkOrderRequest,
  SubmitInvoiceRequest,
  LogVendorVisitRequest,
  VendorSimpleResult,
} from "../types/vendors";

// ── Mappers ───────────────────────────────────────────────────────────────────

function mapVendor(raw: any): Vendor {
  const status: string = raw.status ?? "";
  return {
    id:              raw.id,
    name:            raw.vendorName      ?? raw.name ?? "",
    category:        raw.category        ?? "",
    phone:           raw.phone           ?? "",
    email:           raw.email           ?? null,
    address:         raw.address         ?? null,
    contactPerson:   raw.contactPerson   ?? null,
    gstNumber:       raw.gstin           ?? raw.gstNumber ?? null,
    averageRating:   raw.averageRating   ?? 0,
    totalRatings:    raw.totalJobs       ?? raw.totalRatings ?? 0,
    totalWorkOrders: raw.totalJobs       ?? raw.totalWorkOrders ?? 0,
    isActive:        status ? status === "active" : (raw.isActive ?? true),
    isBlacklisted:   status ? status === "blacklisted" : (raw.isBlacklisted ?? false),
    blacklistReason: raw.blacklistReason ?? null,
    createdAt:       raw.createdAt,
  };
}

function mapInvoice(raw: any): WorkOrderInvoice {
  return {
    id:            raw.id,
    invoiceNumber: raw.invoiceNumber ?? null,
    amount:        raw.subTotal      ?? raw.amount ?? 0,
    gstAmount:     raw.gstAmount     ?? 0,
    totalAmount:   raw.totalAmount   ?? 0,
    status:        raw.status        ?? "submitted",
    submittedAt:   raw.createdAt     ?? raw.submittedAt,
    paidAt:        raw.paidAt        ?? null,
    remarks:       raw.notes         ?? raw.remarks ?? null,
  };
}

function mapWorkOrder(raw: any): WorkOrder {
  return {
    id:             raw.id,
    vendorId:       raw.vendorId,
    vendorName:     raw.vendorName          ?? "",
    vendorCategory: raw.vendorCategory      ?? raw.category ?? "",
    title:          raw.workType            ?? raw.title ?? "",
    description:    raw.description         ?? "",
    category:       raw.workType            ?? raw.category ?? "",
    priority:       raw.priority            ?? "medium",
    status:         raw.status              ?? "pending",
    estimatedCost:  raw.estimatedCost       ?? 0,
    actualCost:     raw.actualCost          ?? null,
    qualityRating:  raw.qualityRating       ?? null,
    scheduledDate:  raw.scheduledDate,
    completedAt:    raw.completedAt         ?? null,
    approvedBy:     raw.approvedByName      ?? raw.approvedBy ?? null,
    createdBy:      raw.createdByName       ?? raw.createdBy ?? "",
    createdAt:      raw.createdAt,
    invoice:        raw.invoice ? mapInvoice(raw.invoice) : null,
  };
}

function mapVisit(raw: any): VendorVisit {
  return {
    id:              raw.id,
    vendorId:        raw.vendorId,
    vendorName:      raw.vendorName         ?? "",
    workOrderId:     raw.workOrderId        ?? null,
    workOrderTitle:  raw.workOrderTitle     ?? null,
    purpose:         raw.technicianName     ?? raw.purpose ?? "",
    checkInTime:     raw.entryTime          ?? raw.checkInTime,
    checkOutTime:    raw.exitTime           ?? raw.checkOutTime ?? null,
    durationMinutes: raw.durationMinutes    ?? null,
    loggedByName:    raw.checkedInByName    ?? raw.loggedByName ?? "",
  };
}

function listAndTotal(raw: any): { items: any[]; total: number } {
  const items: any[] = Array.isArray(raw)
    ? raw
    : (raw.data ?? raw.items ?? []);
  const total: number = Array.isArray(raw)
    ? raw.length
    : (raw.totalItems ?? raw.total ?? items.length);
  return { items, total };
}

// ── Vendor: List ──────────────────────────────────────────────────────────────

export interface VendorListFilters {
  search?:         string;
  category?:       string;
  isActive?:       boolean;
  isBlacklisted?:  boolean;
  page?:           number;
  pageSize?:       number;
}

/** GET /api/vendors */
export async function getVendors(
  filters: VendorListFilters = {},
): Promise<VendorListResult> {
  const p = new URLSearchParams();
  if (filters.search)                      p.set("search",        filters.search);
  if (filters.category)                    p.set("category",      filters.category);
  if (filters.isActive    !== undefined)   p.set("isActive",      String(filters.isActive));
  if (filters.isBlacklisted !== undefined) p.set("isBlacklisted", String(filters.isBlacklisted));
  p.set("page",     String(filters.page     ?? 1));
  p.set("pageSize", String(filters.pageSize ?? 20));

  try {
    const res = await apiFetch(`/api/vendors?${p.toString()}`);
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw = await res.json();
    const { items, total } = listAndTotal(raw);
    return { success: true, data: items.map(mapVendor), total };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** GET /api/vendors/stats — Admin only */
export async function getVendorStats(): Promise<VendorStatsResult> {
  try {
    const res = await apiFetch("/api/vendors/stats");
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw = await res.json();

    // Handle many possible field-name conventions from the backend
    const pick = (...keys: string[]): number => {
      for (const k of keys) {
        const v = raw[k];
        if (typeof v === "number") return v;
      }
      return 0;
    };

    return {
      success: true,
      data: {
        total: pick(
          "total", "totalVendors", "vendorCount", "count", "totalCount",
        ),
        active: pick(
          "active", "activeVendors", "activeCount", "totalActive",
        ),
        blacklisted: pick(
          "blacklisted", "blacklistedVendors", "blacklistedCount", "totalBlacklisted",
        ),
        pendingWorkOrders: pick(
          "pendingWorkOrders", "pendingWOs", "pending", "pendingCount", "totalPending",
        ),
        completedThisMonth: pick(
          "completedThisMonth", "completedCount", "completedWOs", "monthlyCompleted",
        ),
        totalRevenueThisMonth: pick(
          "totalRevenueThisMonth", "revenueThisMonth", "monthlyRevenue",
          "totalRevenue", "revenue",
        ),
      },
    };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** POST /api/vendors */
export async function createVendor(
  payload: CreateVendorRequest,
): Promise<VendorResult> {
  try {
    const res = await apiFetch("/api/vendors", {
      method: "POST",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: mapVendor(await res.json()) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** PUT /api/vendors/{id} */
export async function updateVendor(
  id: string,
  payload: CreateVendorRequest,
): Promise<VendorResult> {
  try {
    const res = await apiFetch(`/api/vendors/${id}`, {
      method: "PUT",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: mapVendor(await res.json()) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** PATCH /api/vendors/{id}/deactivate — Toggle active/inactive */
export async function toggleVendorActive(id: string): Promise<VendorSimpleResult> {
  try {
    const res = await apiFetch(`/api/vendors/${id}/deactivate`, { method: "PATCH" });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Status updated." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** POST /api/vendors/{id}/blacklist */
export async function blacklistVendor(
  id: string,
  payload: BlacklistVendorRequest,
): Promise<VendorSimpleResult> {
  try {
    const res = await apiFetch(`/api/vendors/${id}/blacklist`, {
      method: "POST",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Vendor blacklisted." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** DELETE /api/vendors/{id}/blacklist */
export async function removeVendorFromBlacklist(
  id: string,
): Promise<VendorSimpleResult> {
  try {
    const res = await apiFetch(`/api/vendors/${id}/blacklist`, { method: "DELETE" });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Removed from blacklist." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** POST /api/vendors/{id}/rate */
export async function rateVendor(
  id: string,
  payload: RateVendorRequest,
): Promise<VendorSimpleResult> {
  try {
    const res = await apiFetch(`/api/vendors/${id}/rate`, {
      method: "POST",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Rating submitted." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── Work Orders ───────────────────────────────────────────────────────────────

export interface WorkOrderFilters {
  vendorId?:  string;
  status?:    string;
  priority?:  string;
  page?:      number;
  pageSize?:  number;
}

/** GET /api/work-orders */
export async function getWorkOrders(
  filters: WorkOrderFilters = {},
): Promise<WorkOrderListResult> {
  const p = new URLSearchParams();
  if (filters.vendorId) p.set("vendorId", filters.vendorId);
  if (filters.status)   p.set("status",   filters.status);
  if (filters.priority) p.set("priority", filters.priority);
  p.set("page",     String(filters.page     ?? 1));
  p.set("pageSize", String(filters.pageSize ?? 20));

  try {
    const res = await apiFetch(`/api/work-orders?${p.toString()}`);
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw = await res.json();
    const { items, total } = listAndTotal(raw);
    return { success: true, data: items.map(mapWorkOrder), total };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** GET /api/work-orders/{id} */
export async function getWorkOrderDetail(
  id: string,
): Promise<WorkOrderResult> {
  try {
    const res = await apiFetch(`/api/work-orders/${id}`);
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: mapWorkOrder(await res.json()) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** POST /api/work-orders */
export async function createWorkOrder(
  payload: CreateWorkOrderRequest,
): Promise<WorkOrderResult> {
  try {
    const res = await apiFetch("/api/work-orders", {
      method: "POST",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: mapWorkOrder(await res.json()) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** PUT /api/work-orders/{id}/approve */
export async function approveWorkOrder(id: string): Promise<VendorSimpleResult> {
  try {
    const res = await apiFetch(`/api/work-orders/${id}/approve`, { method: "PUT" });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Work order approved." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** PUT /api/work-orders/{id}/cancel */
export async function cancelWorkOrder(id: string): Promise<VendorSimpleResult> {
  try {
    const res = await apiFetch(`/api/work-orders/${id}/cancel`, { method: "PUT" });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Work order cancelled." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** PUT /api/work-orders/{id}/complete */
export async function completeWorkOrder(
  id: string,
  payload: CompleteWorkOrderRequest,
): Promise<VendorSimpleResult> {
  try {
    const res = await apiFetch(`/api/work-orders/${id}/complete`, {
      method: "PUT",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Work order marked complete." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── Invoice ───────────────────────────────────────────────────────────────────

/** POST /api/work-orders/{id}/invoice */
export async function submitInvoice(
  id: string,
  payload: SubmitInvoiceRequest,
): Promise<VendorSimpleResult> {
  try {
    const res = await apiFetch(`/api/work-orders/${id}/invoice`, {
      method: "POST",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Invoice submitted." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** PUT /api/work-orders/{id}/invoice/verify */
export async function verifyInvoice(id: string): Promise<VendorSimpleResult> {
  try {
    const res = await apiFetch(`/api/work-orders/${id}/invoice/verify`, {
      method: "PUT",
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Invoice verified." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** PUT /api/work-orders/{id}/invoice/approve */
export async function approveInvoice(id: string): Promise<VendorSimpleResult> {
  try {
    const res = await apiFetch(`/api/work-orders/${id}/invoice/approve`, {
      method: "PUT",
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Invoice approved." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** PUT /api/work-orders/{id}/invoice/pay */
export async function payInvoice(id: string): Promise<VendorSimpleResult> {
  try {
    const res = await apiFetch(`/api/work-orders/${id}/invoice/pay`, {
      method: "PUT",
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Invoice marked as paid." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── Vendor Visits ─────────────────────────────────────────────────────────────

/** GET /api/work-orders/vendor-visits/today */
export async function getTodayVendorVisits(): Promise<VendorVisitListResult> {
  try {
    const res = await apiFetch("/api/work-orders/vendor-visits/today");
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw = await res.json();
    const { items } = listAndTotal(raw);
    return { success: true, data: items.map(mapVisit) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** POST /api/work-orders/vendor-visits */
export async function logVendorEntry(
  payload: LogVendorVisitRequest,
): Promise<VendorVisitResult> {
  try {
    const res = await apiFetch("/api/work-orders/vendor-visits", {
      method: "POST",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: mapVisit(await res.json()) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** PUT /api/work-orders/vendor-visits/{visitId}/exit */
export async function logVendorExit(visitId: string): Promise<VendorSimpleResult> {
  try {
    const res = await apiFetch(
      `/api/work-orders/vendor-visits/${visitId}/exit`,
      { method: "PUT" },
    );
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Vendor exit logged." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}
