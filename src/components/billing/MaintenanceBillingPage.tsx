// =============================================================================
// billing/MaintenanceBillingPage.tsx — Module 2: Maintenance Billing
//
// Sections:
//   1. Page header + action buttons (Generate Bills / Send Reminders / Export PDF)
//   2. Filter bar  (Block, Status, Month/Year)
//   3. Summary cards (Total Billed / Collected / Pending / Overdue)
//   4. Bills table with checkboxes, status badges, pagination
//   5. Generate Bills modal (Treasurer/Admin only)
//   6. Bill detail slide-over panel
//
// Role-aware:
//   Admin/Treasurer — full controls (generate, bulk remind, export, checkboxes)
//   Resident/Tenant — simplified "My Bills" view (no generate, no bulk actions)
// =============================================================================

import { useEffect, useState, useCallback } from "react";
import { Button, Alert, Spinner } from "../shared";
import { getBlocks } from "../../services/flatService";
import {
  getBills,
  generateBills,
  sendReminders,
  exportBillsPdf,
} from "../../services/billingService";
import type { BillFilters } from "../../services/billingService";
import type {
  Bill,
  BillSummary,
  BillsPagination,
  GenerateBillsRequest,
} from "../../types/billing";
import type { Block, FlatDetails } from "../../types/flat";
import type { AuthUser } from "../../types/auth";
import "./billing.css";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

function formatINR(n: number): string {
  return "₹" + n.toLocaleString("en-IN");
}

function monthLabel(month: number, year: number): string {
  return `${MONTHS[month - 1]} ${year}`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric",
  });
}

// Admin roles — full billing controls
const ADMIN_ROLES = new Set([
  "superadmin", "president", "secretary", "treasurer", "committee_member",
]);

// ---------------------------------------------------------------------------
// Sub-component: Summary card
// ---------------------------------------------------------------------------
interface SummaryCardProps {
  label: string;
  amount: number;
  sub?: string;
  variant?: "default" | "collected" | "pending" | "overdue";
}

function SummaryCard({ label, amount, sub, variant = "default" }: SummaryCardProps) {
  return (
    <div className={`billing-summary__card billing-summary__card--${variant}`}>
      <span className="billing-summary__label">{label}</span>
      <span className="billing-summary__amount">{formatINR(amount)}</span>
      {sub && <span className="billing-summary__sub">{sub}</span>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-component: Bill detail slide-over
// ---------------------------------------------------------------------------
interface BillDetailProps {
  bill: Bill;
  onClose: () => void;
  onReminderSent: () => void;
}

function BillDetail({ bill, onClose, onReminderSent }: BillDetailProps) {
  const [sending, setSending]   = useState(false);
  const [sentMsg, setSentMsg]   = useState("");
  const [sentErr, setSentErr]   = useState("");

  async function handleSendReminder() {
    setSending(true);
    setSentErr("");
    const result = await sendReminders([bill.id]);
    setSending(false);
    if (!result.success) { setSentErr(result.error); return; }
    setSentMsg("Reminder sent!");
    onReminderSent();
  }

  // Close on Escape key
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <div
      className="bill-detail-overlay"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="bill-detail-title"
    >
      <div className="bill-detail-panel">

        {/* Header */}
        <div className="bill-detail__header">
          <h2 className="bill-detail__title" id="bill-detail-title">
            Bill · {bill.flatNumber}
          </h2>
          <button className="bill-detail__close" onClick={onClose} aria-label="Close">×</button>
        </div>

        {/* Body */}
        <div className="bill-detail__body">

          {sentMsg && <Alert variant="success" message={sentMsg} onDismiss={() => setSentMsg("")} />}
          {sentErr && <Alert variant="error"   message={sentErr} onDismiss={() => setSentErr("")} />}

          {/* Info grid */}
          <div className="bill-detail__info-grid">
            <div className="bill-detail__info-item">
              <span className="bill-detail__info-label">Flat</span>
              <span className="bill-detail__info-value">{bill.flatNumber}</span>
            </div>
            <div className="bill-detail__info-item">
              <span className="bill-detail__info-label">Block</span>
              <span className="bill-detail__info-value">{bill.blockName}</span>
            </div>
            <div className="bill-detail__info-item">
              <span className="bill-detail__info-label">Owner</span>
              <span className="bill-detail__info-value">{bill.ownerName}</span>
            </div>
            <div className="bill-detail__info-item">
              <span className="bill-detail__info-label">Status</span>
              <span className={`status-badge status-badge--${bill.status}`} style={{ marginTop: 2 }}>
                {bill.status}
              </span>
            </div>
            <div className="bill-detail__info-item">
              <span className="bill-detail__info-label">Due Date</span>
              <span className="bill-detail__info-value">{formatDate(bill.dueDate)}</span>
            </div>
            <div className="bill-detail__info-item">
              <span className="bill-detail__info-label">Reminders Sent</span>
              <span className="bill-detail__info-value">{bill.remindersSent} / 3</span>
            </div>
          </div>

          {/* Charge breakdown */}
          <div>
            <p className="bill-detail__section-title">Charge Breakdown</p>
            <div className="bill-detail__breakdown">
              <div className="bill-detail__breakdown-row">
                <span className="bill-detail__breakdown-label">Maintenance</span>
                <span className="bill-detail__breakdown-value">{formatINR(bill.maintenanceAmount)}</span>
              </div>
              <div className="bill-detail__breakdown-row">
                <span className="bill-detail__breakdown-label">Water Charges</span>
                <span className="bill-detail__breakdown-value">{formatINR(bill.waterCharges)}</span>
              </div>
              <div className="bill-detail__breakdown-row">
                <span className="bill-detail__breakdown-label">Parking Charges</span>
                <span className="bill-detail__breakdown-value">{formatINR(bill.parkingCharges)}</span>
              </div>
              <div className="bill-detail__breakdown-row">
                <span className="bill-detail__breakdown-label">Sinking Fund</span>
                <span className="bill-detail__breakdown-value">{formatINR(bill.sinkingFund)}</span>
              </div>
              {bill.lateFee > 0 && (
                <div className="bill-detail__breakdown-row bill-detail__breakdown-row--late">
                  <span className="bill-detail__breakdown-label">Late Fee</span>
                  <span className="bill-detail__breakdown-value">{formatINR(bill.lateFee)}</span>
                </div>
              )}
              <div className="bill-detail__breakdown-row bill-detail__breakdown-row--total">
                <span className="bill-detail__breakdown-label">Total Amount</span>
                <span className="bill-detail__breakdown-value">{formatINR(bill.totalAmount)}</span>
              </div>
            </div>
          </div>

          {/* Reminder history */}
          {bill.lastReminderDate && (
            <div className="bill-detail__reminder-info">
              Last reminder sent: <strong>{formatDate(bill.lastReminderDate)}</strong>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="bill-detail__footer">
          <Button variant="ghost" onClick={onClose} style={{ flex: 1 }}>
            Close
          </Button>
          {bill.status !== "paid" && bill.remindersSent < 3 && (
            <Button loading={sending} onClick={handleSendReminder} style={{ flex: 1 }}>
              Send Reminder
            </Button>
          )}
        </div>

      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-component: Generate Bills Modal
// ---------------------------------------------------------------------------
interface GenerateModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

function GenerateModal({ onClose, onSuccess }: GenerateModalProps) {
  const now = new Date();
  const [form, setForm] = useState<GenerateBillsRequest>({
    billingMonth:    now.getMonth() + 1,
    billingYear:     now.getFullYear(),
    maintenanceRate: 3.5,
    waterCharges:    500,
    sinkingFundRate: 1.0,
  });
  const [loading, setLoading]  = useState(false);
  const [error, setError]      = useState("");
  const [successMsg, setSuccess] = useState("");

  function set(field: keyof GenerateBillsRequest, value: number) {
    setForm((p) => ({ ...p, [field]: value }));
  }

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);
    const result = await generateBills(form);
    setLoading(false);
    if (!result.success) { setError(result.error); return; }
    setSuccess(
      `${result.data.totalBills} bills generated for ${result.data.billingMonth}. ` +
      `Total: ${formatINR(result.data.totalAmount)}`
    );
    setTimeout(() => { onSuccess(); }, 2000);
  }

  return (
    <div
      className="billing-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gen-modal-title"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="billing-modal">
        <div className="billing-modal__header">
          <h2 className="billing-modal__title" id="gen-modal-title">Generate Monthly Bills</h2>
          <button className="billing-modal__close" onClick={onClose} aria-label="Close">×</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="billing-modal__body">
            {error      && <Alert variant="error"   message={error}      onDismiss={() => setError("")} />}
            {successMsg && (
              <div className="generate-success">
                <span className="generate-success__title">✓ Bills Generated</span>
                <span style={{ fontSize: 13, color: "var(--text-h)" }}>{successMsg}</span>
              </div>
            )}

            <div className="billing-modal__row">
              <div className="rwa-field">
                <label className="rwa-field__label" htmlFor="gen-month">Billing Month</label>
                <select
                  id="gen-month"
                  className="rwa-input"
                  value={form.billingMonth}
                  onChange={(e) => set("billingMonth", Number(e.target.value))}
                >
                  {MONTHS.map((m, i) => (
                    <option key={m} value={i + 1}>{m}</option>
                  ))}
                </select>
              </div>
              <div className="rwa-field">
                <label className="rwa-field__label" htmlFor="gen-year">Year</label>
                <input
                  id="gen-year"
                  className="rwa-input"
                  type="number"
                  min={2020}
                  max={2100}
                  value={form.billingYear}
                  onChange={(e) => set("billingYear", Number(e.target.value))}
                />
              </div>
            </div>

            <div className="rwa-field">
              <label className="rwa-field__label" htmlFor="gen-maint-rate">
                Maintenance Rate (₹ / sq.ft)
              </label>
              <input
                id="gen-maint-rate"
                className="rwa-input"
                type="number"
                step="0.01"
                min={0}
                value={form.maintenanceRate}
                onChange={(e) => set("maintenanceRate", Number(e.target.value))}
              />
            </div>

            <div className="billing-modal__row">
              <div className="rwa-field">
                <label className="rwa-field__label" htmlFor="gen-water">
                  Water Charges (₹ flat rate)
                </label>
                <input
                  id="gen-water"
                  className="rwa-input"
                  type="number"
                  min={0}
                  value={form.waterCharges}
                  onChange={(e) => set("waterCharges", Number(e.target.value))}
                />
              </div>
              <div className="rwa-field">
                <label className="rwa-field__label" htmlFor="gen-sinking">
                  Sinking Fund (₹ / sq.ft)
                </label>
                <input
                  id="gen-sinking"
                  className="rwa-input"
                  type="number"
                  step="0.01"
                  min={0}
                  value={form.sinkingFundRate}
                  onChange={(e) => set("sinkingFundRate", Number(e.target.value))}
                />
              </div>
            </div>
          </div>

          <div className="billing-modal__footer">
            <Button variant="ghost" type="button" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" loading={loading} disabled={!!successMsg}>
              Generate Bills
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------
interface MaintenanceBillingPageProps {
  currentUser: AuthUser;
  /** Populated for resident/tenant — used to show "My Bills" context */
  currentFlat?: FlatDetails | null;
}

export default function MaintenanceBillingPage({
  currentUser,
  currentFlat,
}: MaintenanceBillingPageProps) {
  const now = new Date();
  const isAdmin = ADMIN_ROLES.has(currentUser.role);

  // ── Filter state ────────────────────────────────────────────────────────
  const [filters, setFilters] = useState<BillFilters>({
    month:    now.getMonth() + 1,
    year:     now.getFullYear(),
    status:   "all",
    block:    "all",
    page:     1,
    pageSize: 20,
  });

  // ── Data state ───────────────────────────────────────────────────────────
  const [bills,      setBills]      = useState<Bill[]>([]);
  const [summary,    setSummary]    = useState<BillSummary | null>(null);
  const [pagination, setPagination] = useState<BillsPagination | null>(null);
  const [blocks,     setBlocks]     = useState<Block[]>([]);
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState("");

  // ── Selection (admin bulk remind) ────────────────────────────────────────
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // ── UI state ─────────────────────────────────────────────────────────────
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [detailBill,        setDetailBill]        = useState<Bill | null>(null);
  const [reminderLoading,   setReminderLoading]   = useState(false);
  const [reminderMsg,       setReminderMsg]       = useState("");
  const [reminderError,     setReminderError]     = useState("");
  const [exportLoading,     setExportLoading]     = useState(false);

  // ── Load blocks once (admin only — residents don't filter by block) ──────
  useEffect(() => {
    if (!isAdmin) return;
    getBlocks().then((r) => { if (r.success) setBlocks(r.data); });
  }, [isAdmin]);

  // ── Load bills on filter change ──────────────────────────────────────────
  const loadBills = useCallback(async () => {
    setLoading(true);
    setError("");
    setSelectedIds(new Set());
    const result = await getBills(filters);
    setLoading(false);
    if (!result.success) { setError(result.error); return; }
    setBills(result.data.data);
    setSummary(result.data.summary);
    setPagination(result.data.pagination);
  }, [filters]);

  useEffect(() => { loadBills(); }, [loadBills]);

  // ── Filter helper — always resets to page 1 except page changes ──────────
  function updateFilter<K extends keyof BillFilters>(key: K, value: BillFilters[K]) {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      page: key === "page" ? (value as number) : 1,
    }));
  }

  // ── Selection helpers ─────────────────────────────────────────────────────
  const allSelected = bills.length > 0 && bills.every((b) => selectedIds.has(b.id));

  function toggleAll() {
    setSelectedIds(allSelected ? new Set() : new Set(bills.map((b) => b.id)));
  }

  function toggleOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  // ── Bulk send reminders ───────────────────────────────────────────────────
  async function handleBulkReminders() {
    if (selectedIds.size === 0) return;
    setReminderError(""); setReminderMsg(""); setReminderLoading(true);
    const result = await sendReminders(Array.from(selectedIds));
    setReminderLoading(false);
    if (!result.success) { setReminderError(result.error); return; }
    setReminderMsg(result.message);
    setSelectedIds(new Set());
    loadBills();
  }

  // ── Export PDF ────────────────────────────────────────────────────────────
  async function handleExportPdf() {
    setExportLoading(true);
    try {
      await exportBillsPdf({ month: filters.month, year: filters.year, status: filters.status, block: filters.block });
    } catch {
      setError("PDF export failed. Please try again.");
    } finally {
      setExportLoading(false);
    }
  }

  // ── Pagination ────────────────────────────────────────────────────────────
  function renderPageButtons() {
    if (!pagination) return null;
    const { currentPage, totalPages } = pagination;
    const pages: (number | "...")[] = [];

    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push("...");
      for (let i = Math.max(2, currentPage - 1); i <= Math.min(totalPages - 1, currentPage + 1); i++) {
        pages.push(i);
      }
      if (currentPage < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }

    return pages.map((p, i) =>
      p === "..." ? (
        <span key={`e${i}`} style={{ padding: "0 4px", color: "var(--text)" }}>…</span>
      ) : (
        <button
          key={p}
          className={`pagination-btn${p === pagination.currentPage ? " pagination-btn--active" : ""}`}
          onClick={() => updateFilter("page", p)}
          aria-label={`Page ${p}`}
          aria-current={p === pagination.currentPage ? "page" : undefined}
        >
          {p}
        </button>
      )
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="billing-page">

      {/* Modals / slide-overs */}
      {showGenerateModal && (
        <GenerateModal
          onClose={() => setShowGenerateModal(false)}
          onSuccess={() => { setShowGenerateModal(false); loadBills(); }}
        />
      )}
      {detailBill && (
        <BillDetail
          bill={detailBill}
          onClose={() => setDetailBill(null)}
          onReminderSent={() => { setDetailBill(null); loadBills(); }}
        />
      )}

      {/* ── Page header ───────────────────────────────────────────────── */}
      <div className="billing-header">
        <div className="billing-header__titles">
          <h1>{isAdmin ? "Maintenance Billing" : "My Bills"}</h1>
          <p>
            {isAdmin
              ? `${monthLabel(filters.month, filters.year)} billing cycle`
              : currentFlat
              ? `Flat ${currentFlat.flatNumber} · ${currentFlat.blockName}`
              : monthLabel(filters.month, filters.year)}
          </p>
        </div>

        <div className="billing-header__actions">
          {isAdmin && (
            <Button onClick={() => setShowGenerateModal(true)}>
              + Generate Bills
            </Button>
          )}
          {isAdmin && (
            <Button
              variant="ghost"
              loading={reminderLoading}
              disabled={selectedIds.size === 0}
              onClick={handleBulkReminders}
            >
              Send Reminders{selectedIds.size > 0 && ` (${selectedIds.size})`}
            </Button>
          )}
          <Button variant="ghost" loading={exportLoading} onClick={handleExportPdf}>
            Export PDF
          </Button>
        </div>
      </div>

      {/* Feedback banners */}
      {reminderMsg   && <Alert variant="success" message={reminderMsg}   onDismiss={() => setReminderMsg("")}   />}
      {reminderError && <Alert variant="error"   message={reminderError} onDismiss={() => setReminderError("")} />}
      {error         && <Alert variant="error"   message={error}         onDismiss={() => setError("")}         />}

      {/* ── Filter bar ────────────────────────────────────────────────── */}
      <div className="billing-filters" role="search" aria-label="Filter bills">
        {/* Block filter — admin only */}
        {isAdmin && (
          <div className="billing-filter-group">
            <label htmlFor="filter-block">Block</label>
            <select
              id="filter-block"
              value={filters.block}
              onChange={(e) => updateFilter("block", e.target.value)}
            >
              <option value="all">All Blocks</option>
              {blocks.map((b) => (
                <option key={b.id} value={b.name}>{b.name}</option>
              ))}
            </select>
          </div>
        )}

        <div className="billing-filter-group">
          <label htmlFor="filter-status">Status</label>
          <select
            id="filter-status"
            value={filters.status}
            onChange={(e) => updateFilter("status", e.target.value)}
          >
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="overdue">Overdue</option>
            <option value="partial">Partial</option>
          </select>
        </div>

        <div className="billing-filter-group">
          <label htmlFor="filter-month">Month</label>
          <select
            id="filter-month"
            value={filters.month}
            onChange={(e) => updateFilter("month", Number(e.target.value))}
          >
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>{m}</option>
            ))}
          </select>
        </div>

        <div className="billing-filter-group">
          <label htmlFor="filter-year">Year</label>
          <select
            id="filter-year"
            value={filters.year}
            onChange={(e) => updateFilter("year", Number(e.target.value))}
          >
            {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      {/* ── Summary cards ─────────────────────────────────────────────── */}
      <div className="billing-summary" aria-label="Billing summary">
        <SummaryCard
          label="Total Billed"
          amount={summary?.totalBilled ?? 0}
          sub={`${pagination?.totalItems ?? 0} bill${pagination?.totalItems !== 1 ? "s" : ""}`}
        />
        <SummaryCard
          label="Collected"
          amount={summary?.totalCollected ?? 0}
          sub={`${summary ? summary.collectionRate.toFixed(1) : "0"}% collection rate`}
          variant="collected"
        />
        <SummaryCard
          label="Pending"
          amount={summary?.totalPending ?? 0}
          variant="pending"
        />
        <SummaryCard
          label="Overdue"
          amount={summary?.totalOverdue ?? 0}
          variant="overdue"
        />
      </div>

      {/* ── Bills table ───────────────────────────────────────────────── */}
      <div className="billing-table-section">

        {/* Toolbar */}
        <div className="billing-table-toolbar">
          <span className="billing-table-toolbar__info">
            {loading ? (
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Spinner size={14} /> Loading…
              </span>
            ) : (
              <>
                Showing{" "}
                <strong>
                  {pagination
                    ? `${(pagination.currentPage - 1) * pagination.pageSize + 1}–${Math.min(
                        pagination.currentPage * pagination.pageSize,
                        pagination.totalItems
                      )}`
                    : "0"}
                </strong>{" "}
                of <strong>{pagination?.totalItems ?? 0}</strong>
              </>
            )}
          </span>
          {isAdmin && selectedIds.size > 0 && (
            <div className="billing-table-toolbar__actions">
              <span style={{ fontSize: 13, color: "var(--text)" }}>
                {selectedIds.size} selected
              </span>
              <button
                className="billing-table__action"
                style={{ fontSize: 12 }}
                onClick={() => setSelectedIds(new Set())}
              >
                Clear
              </button>
            </div>
          )}
        </div>

        {/* Table */}
        <div className="billing-table-scroll">
          <table className="billing-table" aria-label="Maintenance bills">
            <thead>
              <tr>
                {isAdmin && (
                  <th>
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      aria-label="Select all"
                      style={{ cursor: "pointer" }}
                    />
                  </th>
                )}
                <th>Flat No</th>
                {isAdmin && <th>Owner Name</th>}
                <th>Maintenance</th>
                <th>Water</th>
                <th>Parking</th>
                <th>Total</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {/* Skeleton rows while loading */}
              {loading && bills.length === 0 &&
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="billing-skeleton-row">
                    {isAdmin && <td><div className="billing-skeleton-cell" style={{ width: 16 }} /></td>}
                    <td><div className="billing-skeleton-cell" style={{ width: 60 }} /></td>
                    {isAdmin && <td><div className="billing-skeleton-cell" style={{ width: 100 }} /></td>}
                    <td><div className="billing-skeleton-cell" style={{ width: 70 }} /></td>
                    <td><div className="billing-skeleton-cell" style={{ width: 50 }} /></td>
                    <td><div className="billing-skeleton-cell" style={{ width: 60 }} /></td>
                    <td><div className="billing-skeleton-cell" style={{ width: 70 }} /></td>
                    <td><div className="billing-skeleton-cell" style={{ width: 60 }} /></td>
                    <td><div className="billing-skeleton-cell" style={{ width: 40 }} /></td>
                  </tr>
                ))
              }

              {/* Bill rows */}
              {!loading && bills.map((bill) => (
                <tr key={bill.id}>
                  {isAdmin && (
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedIds.has(bill.id)}
                        onChange={() => toggleOne(bill.id)}
                        aria-label={`Select ${bill.flatNumber}`}
                        style={{ cursor: "pointer" }}
                      />
                    </td>
                  )}
                  <td>
                    <div className="billing-table__flat">
                      <span className="billing-table__flat-num">{bill.flatNumber}</span>
                      <span className="billing-table__flat-block">{bill.blockName}</span>
                    </div>
                  </td>
                  {isAdmin && <td style={{ fontWeight: 500 }}>{bill.ownerName}</td>}
                  <td>{formatINR(bill.maintenanceAmount)}</td>
                  <td>{formatINR(bill.waterCharges)}</td>
                  <td>{formatINR(bill.parkingCharges)}</td>
                  <td style={{ fontWeight: 600 }}>
                    {formatINR(bill.totalAmount)}
                    {bill.lateFee > 0 && (
                      <span
                        title={`Includes ₹${bill.lateFee} late fee`}
                        style={{ marginLeft: 4, color: "#dc2626", fontSize: 11 }}
                      >
                        +late
                      </span>
                    )}
                  </td>
                  <td>
                    <span className={`status-badge status-badge--${bill.status}`}>
                      {bill.status}
                    </span>
                  </td>
                  <td>
                    <button
                      className="billing-table__action"
                      onClick={() => setDetailBill(bill)}
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Empty state */}
          {!loading && bills.length === 0 && (
            <div className="billing-empty">
              <div className="billing-empty__icon">📄</div>
              <p className="billing-empty__title">No bills found</p>
              <p className="billing-empty__sub">
                {filters.status !== "all" || (isAdmin && filters.block !== "all")
                  ? "Try changing the filters above."
                  : isAdmin
                  ? "Click '+ Generate Bills' to create bills for this month."
                  : "No bills have been generated for this period yet."}
              </p>
            </div>
          )}
        </div>

        {/* Pagination */}
        {pagination && pagination.totalPages > 1 && (
          <div className="billing-pagination">
            <span className="billing-pagination__info">
              Page {pagination.currentPage} of {pagination.totalPages}
            </span>
            <div className="billing-pagination__pages">
              <button
                className="pagination-btn"
                onClick={() => updateFilter("page", filters.page - 1)}
                disabled={filters.page <= 1}
                aria-label="Previous page"
              >
                ‹
              </button>
              {renderPageButtons()}
              <button
                className="pagination-btn"
                onClick={() => updateFilter("page", filters.page + 1)}
                disabled={filters.page >= pagination.totalPages}
                aria-label="Next page"
              >
                ›
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
