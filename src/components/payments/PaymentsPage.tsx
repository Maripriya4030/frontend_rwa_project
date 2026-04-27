// =============================================================================
// components/payments/PaymentsPage.tsx — Module 3: Payments & Financial Tracking
//
// Admin/Treasurer view: all payments, record manual payment
// Resident/Tenant view:  own payment history + Pay Now (Razorpay)
//
// APIs used:
//   GET  /api/payments?flatId=&year=&status=&page=&pageSize=
//   POST /api/payments/razorpay/create-order
//   POST /api/payments/razorpay/verify
//   POST /api/payments/manual
//   GET  /api/payments/{id}/receipt
// =============================================================================

import { useEffect, useRef, useState } from "react";
import {
  getPayments,
  createRazorpayOrder,
  verifyRazorpayPayment,
  recordManualPayment,
  downloadReceipt,
} from "../../services/paymentsService";
import type {
  PaymentRecord,
  PaymentSummary,
  ManualPaymentRequest,
} from "../../types/payments";
import type { AuthUser } from "../../types/auth";
import type { FlatDetails } from "../../types/flat";
import "./payments.css";

// ── Props ─────────────────────────────────────────────────────────────────────
interface Props {
  currentUser: AuthUser;
  currentFlat: FlatDetails | null;
}

// ── Razorpay globals ──────────────────────────────────────────────────────────
declare global {
  interface Window {
    Razorpay: new (opts: RazorpayOptions) => RazorpayInstance;
  }
}
interface RazorpayOptions {
  key: string; amount: number; currency: string;
  name: string; description: string; order_id: string;
  prefill: { name: string; email: string; contact: string };
  theme: { color: string };
  handler: (response: RazorpayResponse) => void;
  modal?: { ondismiss?: () => void };
}
interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}
interface RazorpayInstance { open(): void; }

// ── Role constants ────────────────────────────────────────────────────────────
const TREASURER_ROLES = new Set(["superadmin", "president", "treasurer"]);
const ADMIN_ROLES     = new Set([
  "superadmin", "president", "secretary", "treasurer", "committee_member",
]);

// ── Helpers ───────────────────────────────────────────────────────────────────
const CURRENT_YEAR = new Date().getFullYear();
const YEARS        = [CURRENT_YEAR, CURRENT_YEAR - 1, CURRENT_YEAR - 2];
const PAGE_SIZE    = 15;

function formatCurrency(n: number) {
  return `₹${n.toLocaleString("en-IN")}`;
}

function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) { resolve(true); return; }
    const s    = document.createElement("script");
    s.src      = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload   = () => resolve(true);
    s.onerror  = () => resolve(false);
    document.body.appendChild(s);
  });
}

// ── Manual Payment Modal ──────────────────────────────────────────────────────
interface ManualModalProps {
  payments: PaymentRecord[];
  onClose:   () => void;
  onSuccess: () => void;
}

function ManualPaymentModal({ payments, onClose, onSuccess }: ManualModalProps) {
  const pending = payments?.filter(
    (p) => p.status === "pending" || p.status === "overdue",
  );

  const [form, setForm] = useState<ManualPaymentRequest>({
    billId:          pending[0]?.billId    ?? "",
    amount:          pending[0]?.amount    ?? 0,
    method:          "cash",
    paymentDate:     new Date().toISOString().slice(0, 10),
    referenceNumber: "",
    notes:           "",
  });
  const [saving, setSaving]   = useState(false);
  const [error,  setError]    = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const overlayRef            = useRef<HTMLDivElement>(null);

  // Sync amount when bill changes
  function selectBill(billId: string) {
    const rec = payments?.find((p) => p.billId === billId);
    setForm((f) => ({ ...f, billId, amount: rec?.amount ?? f.amount }));
  }

  function setField<K extends keyof ManualPaymentRequest>(
    key: K, val: ManualPaymentRequest[K],
  ) {
    setForm((f) => ({ ...f, [key]: val }));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!form.billId) { setError("Please select a bill."); return; }
    setSaving(true); setError(null);
    const result = await recordManualPayment(form);
    setSaving(false);
    if (result.success) {
      setSuccess(`Payment recorded. Receipt: ${result.data.receiptNumber}`);
      setTimeout(() => { onSuccess(); onClose(); }, 1600);
    } else {
      setError(result.error);
    }
  }

  // Close on Escape
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [onClose]);

  return (
    <div
      className="pay-modal-overlay"
      ref={overlayRef}
      onClick={(e) => { if (e.target === overlayRef.current) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-pay-title"
    >
      <div className="pay-modal">
        <div className="pay-modal__header">
          <h2 className="pay-modal__title" id="manual-pay-title">
            Record Manual Payment
          </h2>
          <button className="pay-modal__close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="pay-modal__body">
            {error   && <div className="pay-banner pay-banner--error">{error}</div>}
            {success && <div className="pay-banner pay-banner--success">{success}</div>}

            <div className="form-field">
              <label htmlFor="mp-bill">Bill (Flat)</label>
              <select
                id="mp-bill"
                value={form.billId}
                onChange={(e) => selectBill(e.target.value)}
                required
              >
                <option value="">— Select a pending bill —</option>
                {pending.length === 0 && (
                  <option disabled>No pending bills on this page</option>
                )}
                {pending.map((p) => (
                  <option key={p.billId} value={p.billId}>
                    {p.flatNumber} · {p.month} · {formatCurrency(p.amount)}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="mp-amount">Amount (₹)</label>
              <input
                id="mp-amount"
                type="number"
                min={1}
                step={1}
                value={form.amount}
                onChange={(e) => setField("amount", Number(e.target.value))}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="mp-method">Payment Method</label>
              <select
                id="mp-method"
                value={form.method}
                onChange={(e) =>
                  setField("method", e.target.value as ManualPaymentRequest["method"])
                }
              >
                <option value="cash">Cash</option>
                <option value="cheque">Cheque</option>
                <option value="bank_transfer">Bank Transfer</option>
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="mp-date">Payment Date</label>
              <input
                id="mp-date"
                type="date"
                value={form.paymentDate}
                onChange={(e) => setField("paymentDate", e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="mp-ref">Reference / Cheque No. (optional)</label>
              <input
                id="mp-ref"
                type="text"
                placeholder="CHQ-001, UTR12345…"
                value={form.referenceNumber ?? ""}
                onChange={(e) => setField("referenceNumber", e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="mp-notes">Notes (optional)</label>
              <textarea
                id="mp-notes"
                placeholder="Any additional notes…"
                value={form.notes ?? ""}
                onChange={(e) => setField("notes", e.target.value)}
              />
            </div>
          </div>

          <div className="pay-modal__footer">
            <button type="button" className="btn btn--outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={saving}>
              {saving ? (
                <><span className="pay-spinner" /> Saving…</>
              ) : (
                "Record Payment"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────
export default function PaymentsPage({ currentUser, currentFlat }: Props) {
  const isAdmin     = ADMIN_ROLES.has(currentUser.role);
  const isTreasurer = TREASURER_ROLES.has(currentUser.role);

  // ── State ──────────────────────────────────────────────────────────────────
  const [payments,        setPayments]        = useState<PaymentRecord[]>([]);
  const [summary,         setSummary]         = useState<PaymentSummary | null>(null);
  const [total,           setTotal]           = useState(0);
  const [currentPage,     setCurrentPage]     = useState(1);
  const [filterYear,      setFilterYear]      = useState(CURRENT_YEAR);
  const [filterStatus,    setFilterStatus]    = useState("");
  const [filterFlat,      setFilterFlat]      = useState("");
  const [loading,         setLoading]         = useState(true);
  const [apiError,        setApiError]        = useState<string | null>(null);
  const [showManualModal, setShowManualModal] = useState(false);
  const [payingBill,      setPayingBill]      = useState<string | null>(null);

  // Filter change handlers — reset page to 1 in same render batch
  function changeYear(y: number)   { setFilterYear(y);   setCurrentPage(1); }
  function changeStatus(s: string) { setFilterStatus(s); setCurrentPage(1); }
  function changeFlat(f: string)   { setFilterFlat(f);   setCurrentPage(1); }

  // ── Fetch with cancellation flag to prevent race conditions ───────────────
  // Defined as a ref so handlePayNow can call it without stale closure issues
  const doRefetch = useRef<(pg: number) => void>(() => {});

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setApiError(null);

      const result = await getPayments({
        flatId:   filterFlat   || undefined,
        year:     filterYear   || undefined,
        status:   filterStatus || undefined,
        page:     currentPage,
        pageSize: PAGE_SIZE,
      });

      if (cancelled) return;   // component unmounted or deps changed — discard

      setLoading(false);
      if (result.success) {
        console.log("Fetched payments:", result.data);
        setPayments(result.data.payments);
        setSummary(result.data.summary);
        setTotal(result.data.total);
      } else {
        setApiError(result.error);
        setPayments([]);
        setSummary(null);
        setTotal(0);
      }
    }

    // Expose a way to re-trigger without changing deps
    doRefetch.current = (pg: number) => {
      setCurrentPage(pg);   // dep change will re-run this effect
    };

    load();
    return () => { cancelled = true; };
  }, [currentPage, filterFlat, filterYear, filterStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Razorpay ───────────────────────────────────────────────────────────────
  async function handlePayNow(record: PaymentRecord) {
    setPayingBill(record.billId);

    const loaded = await loadRazorpayScript();
    if (!loaded) {
      alert("Could not load Razorpay. Check your internet connection.");
      setPayingBill(null);
      return;
    }

    const orderResult = await createRazorpayOrder(record.billId);
    if (!orderResult.success) {
      alert(`Could not create order: ${orderResult.error}`);
      setPayingBill(null);
      return;
    }

    const order = orderResult.data;
    const rzp   = new window.Razorpay({
      key:         order.keyId,
      amount:      order.amount,
      currency:    order.currency,
      name:        "RWA Portal",
      description: `Maintenance — ${record.month} · ${record.flatNumber}`,
      order_id:    order.orderId,
      prefill:     { name: order.ownerName, email: order.email, contact: order.phone },
      theme:       { color: "#2563eb" },
      handler: async (response) => {
        const verifyResult = await verifyRazorpayPayment({
          razorpayOrderId:   response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature,
          billId:            record.billId,
        });
        setPayingBill(null);
        if (verifyResult.success) {
          alert(`Payment successful! Receipt: ${verifyResult.data.receiptNumber}`);
          doRefetch.current(currentPage);
        } else {
          alert(`Payment verification failed: ${verifyResult.error}`);
        }
      },
      modal: { ondismiss: () => setPayingBill(null) },
    });
    rzp.open();
  }

  // ── Render helpers ─────────────────────────────────────────────────────────
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function renderPagination() {
    if (totalPages <= 1) return null;
    const start  = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
    const end    = Math.min(totalPages, start + 4);
    const pages  = Array.from({ length: end - start + 1 }, (_, i) => start + i);

    return (
      <div className="payments-pagination">
        <button
          disabled={currentPage <= 1}
          onClick={() => setCurrentPage((p) => p - 1)}
          aria-label="Previous"
        >
          ‹
        </button>
        {pages.map((p) => (
          <button
            key={p}
            className={p === currentPage ? "active" : ""}
            onClick={() => setCurrentPage(p)}
          >
            {p}
          </button>
        ))}
        <button
          disabled={currentPage >= totalPages}
          onClick={() => setCurrentPage((p) => p + 1)}
          aria-label="Next"
        >
          ›
        </button>
      </div>
    );
  }

  // ── Main render ────────────────────────────────────────────────────────────
  return (
    <div className="payments-page">

      {/* ── Header ───────────────────────────────────────────────────────── */}
      <div className="payments-header">
        <div>
          <h1>{isAdmin ? "Payments & Financial Tracking" : "My Payments"}</h1>
          <p>
            {isAdmin
              ? "Track all transactions, record offline payments, and download receipts."
              : currentFlat
              ? `${currentFlat.flatNumber} · ${currentFlat.blockName} — payment history and online payments`
              : "Your payment history and online payments."}
          </p>
        </div>
        {isTreasurer && (
          <div className="payments-header__actions">
            <button
              className="btn btn--primary"
              onClick={() => setShowManualModal(true)}
            >
              + Record Manual Payment
            </button>
          </div>
        )}
      </div>

      {/* ── API error banner (soft — page still usable) ───────────────────── */}
      {apiError && (
        <div
          style={{
            display: "flex", alignItems: "center", gap: 10,
            padding: "10px 16px", borderRadius: 10,
            background: "#fffbeb", border: "1px solid #fcd34d",
            fontSize: 13, color: "#92400e",
            fontFamily: "var(--sans, system-ui, sans-serif)",
          }}
        >
          <span>⚠️</span>
          <span style={{ flex: 1 }}>
            Could not load payment data — <em>{apiError}</em>.
            Check that the backend is running at{" "}
            <code style={{ fontSize: 12 }}>
              {import.meta.env.VITE_API_BASE_URL ?? "http://localhost:7000"}
            </code>
          </span>
          <button
            onClick={() => doRefetch.current(currentPage)}
            style={{
              background: "none", border: "1px solid #d97706", borderRadius: 6,
              padding: "3px 10px", fontSize: 12, fontWeight: 600,
              cursor: "pointer", color: "#92400e",
            }}
          >
            Retry
          </button>
        </div>
      )}

      {/* ── Summary cards ─────────────────────────────────────────────────── */}
      {summary && (
        <div className="payments-summary">
          <div className="pay-summary-card">
            <div className="pay-summary-card__label">Total Paid</div>
            <div className="pay-summary-card__value pay-summary-card__value--green">
              {formatCurrency(summary.totalPaid)}
            </div>
            <div className="pay-summary-card__sub">{summary.financialYear}</div>
          </div>
          <div className="pay-summary-card">
            <div className="pay-summary-card__label">Outstanding</div>
            <div
              className={`pay-summary-card__value ${
                summary.outstanding > 0
                  ? "pay-summary-card__value--red"
                  : "pay-summary-card__value--green"
              }`}
            >
              {formatCurrency(summary.outstanding)}
            </div>
            <div className="pay-summary-card__sub">Unpaid dues</div>
          </div>
          <div className="pay-summary-card">
            <div className="pay-summary-card__label">On-time Rate</div>
            <div className="pay-summary-card__value pay-summary-card__value--blue">
              {summary.onTimeRate}%
            </div>
            <div className="pay-summary-card__sub">Paid on or before due date</div>
          </div>
        </div>
      )}

      {/* ── Filters ───────────────────────────────────────────────────────── */}
      <div className="payments-filters">
        {isAdmin && (
          <>
            <label htmlFor="pf-flat">Flat</label>
            <input
              id="pf-flat"
              type="text"
              placeholder="A-101…"
              value={filterFlat}
              onChange={(e) => changeFlat(e.target.value)}
              style={{ width: 100 }}
            />
          </>
        )}
        <label htmlFor="pf-year">Year</label>
        <select
          id="pf-year"
          value={filterYear}
          onChange={(e) => changeYear(Number(e.target.value))}
        >
          {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <label htmlFor="pf-status">Status</label>
        <select
          id="pf-status"
          value={filterStatus}
          onChange={(e) => changeStatus(e.target.value)}
        >
          <option value="">All</option>
          <option value="paid">Paid</option>
          <option value="pending">Pending</option>
          <option value="overdue">Overdue</option>
          <option value="late">Late</option>
        </select>
      </div>

      {/* ── Table ─────────────────────────────────────────────────────────── */}
      <div className="payments-table-section">
        {loading ? (
          /* Skeleton */
          <div style={{ padding: "24px 20px" }}>
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="skel-pay"
                style={{ height: 38, marginBottom: 10, borderRadius: 6 }}
              />
            ))}
          </div>
        ) : payments?.length === 0 ? (
          /* Empty state */
          <div className="pay-empty">
            <div className="pay-empty__icon">💳</div>
            <p className="pay-empty__title">
              {apiError ? "Backend not connected" : "No payments found"}
            </p>
            <p className="pay-empty__sub">
              {apiError
                ? "Start the backend server to see payment data."
                : filterStatus || filterFlat
                ? "Try adjusting your filters."
                : isAdmin
                ? "No transactions recorded for this period."
                : "No payment history yet."}
            </p>
          </div>
        ) : (
          /* Data table */
          <>
            <div className="payments-table-wrap">
              <table className="payments-table">
                <thead>
                  <tr>
                    <th>Month</th>
                    {isAdmin && <th>Flat No</th>}
                    {isAdmin && <th>Owner</th>}
                    <th>Amount</th>
                    <th>Due Date</th>
                    <th>Paid Date</th>
                    <th>Method</th>
                    <th>Receipt</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {payments?.map((p) => (
                    <tr key={p.id}>
                      <td style={{ fontWeight: 500 }}>{p.month}</td>
                      {isAdmin && (
                        <td style={{ fontFamily: "var(--mono, monospace)", fontWeight: 600 }}>
                          {p.flatNumber}
                        </td>
                      )}
                      {isAdmin && <td>{p.ownerName}</td>}
                      <td style={{ fontWeight: 600 }}>{formatCurrency(p.amount)}</td>
                      <td>{formatDate(p.dueDate)}</td>
                      <td>{formatDate(p.paidDate)}</td>
                      <td>
                        {p.method ? (
                          <span className={`pay-method pay-method--${p.method}`}>
                            {p.method.replace("_", " ")}
                          </span>
                        ) : "—"}
                      </td>
                      <td>
                        {p.receiptNumber ? (
                          <button
                            className="receipt-link"
                            onClick={() => downloadReceipt(p.id)}
                            title="Download receipt PDF"
                          >
                            {p.receiptNumber}
                          </button>
                        ) : "—"}
                      </td>
                      <td>
                        <span className={`pay-status pay-status--${p.status}`}>
                          {p.status}
                        </span>
                      </td>
                      <td>
                        {/* Resident: Pay Now for pending / overdue */}
                        {!isAdmin && (p.status === "pending" || p.status === "overdue") ? (
                          <button
                            className="pay-action-btn pay-action-btn--primary"
                            onClick={() => handlePayNow(p)}
                            disabled={payingBill === p.billId}
                          >
                            {payingBill === p.billId
                              ? <><span className="pay-spinner" /> Wait…</>
                              : "Pay Now"}
                          </button>
                        ) : p.receiptNumber ? (
                          /* Has receipt → show download button */
                          <button
                            className="pay-action-btn"
                            onClick={() => downloadReceipt(p.id)}
                          >
                            ⬇ Receipt
                          </button>
                        ) : (
                          /* No applicable action */
                          <span style={{ color: "var(--text-muted,#9ca3af)", fontSize: 13 }}>—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Table footer */}
            <div className="payments-table-footer">
              <span>
                Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                {Math.min(currentPage * PAGE_SIZE, total)} of {total}
              </span>
              {renderPagination()}
            </div>
          </>
        )}
      </div>

      {/* ── Manual Payment Modal ──────────────────────────────────────────── */}
      {showManualModal && (
        <ManualPaymentModal
          payments={payments}
          onClose={() => setShowManualModal(false)}
          onSuccess={() => doRefetch.current(currentPage)}
        />
      )}
    </div>
  );
}
