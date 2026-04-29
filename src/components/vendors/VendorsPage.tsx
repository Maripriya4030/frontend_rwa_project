// =============================================================================
// components/vendors/VendorsPage.tsx — Module 7: Vendors & Staff
// =============================================================================

import { useEffect, useState } from "react";
import {
  getVendors, getVendorStats,
  createVendor, updateVendor,
  toggleVendorActive, blacklistVendor, removeVendorFromBlacklist, rateVendor,
  getWorkOrders, createWorkOrder,
  approveWorkOrder, cancelWorkOrder, completeWorkOrder,
  submitInvoice, verifyInvoice, approveInvoice, payInvoice,
  getTodayVendorVisits, logVendorEntry, logVendorExit,
} from "../../services/vendorsService";
import type {
  Vendor, VendorStats, WorkOrder, VendorVisit,
  CreateVendorRequest, CreateWorkOrderRequest, CompleteWorkOrderRequest,
  SubmitInvoiceRequest, LogVendorVisitRequest,
} from "../../types/vendors";
import type { AuthUser } from "../../types/auth";
import "./vendors.css";

interface Props {
  currentUser: AuthUser;
}

// ── Role sets ─────────────────────────────────────────────────────────────────
const MANAGE_ROLES    = new Set(["superadmin", "president", "secretary"]);
const BLACKLIST_ROLES = new Set(["superadmin", "president"]);
const CREATE_WO       = new Set(["superadmin", "president", "secretary", "committee_member"]);
const APPROVE_WO      = new Set(["superadmin", "president", "secretary"]);
const COMPLETE_WO     = new Set(["superadmin", "president", "secretary", "committee_member"]);
const INVOICE_SUBMIT  = new Set(["superadmin", "president", "secretary"]);
const INVOICE_VERIFY  = new Set(["superadmin", "president", "secretary", "committee_member"]);
const INVOICE_APPROVE = new Set(["superadmin", "president", "secretary"]);
const INVOICE_PAY     = new Set(["superadmin", "treasurer"]);
const VISIT_ROLES     = new Set(["superadmin", "secretary", "guard"]);
const STATS_ROLES     = new Set(["superadmin", "president", "secretary", "treasurer", "committee_member"]);

// ── Constants ─────────────────────────────────────────────────────────────────
const CATEGORIES = [
  { value: "electrician",      label: "Electrician"      },
  { value: "plumber",          label: "Plumber"          },
  { value: "carpenter",        label: "Carpenter"        },
  { value: "painter",          label: "Painter"          },
  { value: "cleaner",          label: "Cleaner"          },
  { value: "security",         label: "Security"         },
  { value: "lift_maintenance", label: "Lift Maintenance" },
  { value: "pest_control",     label: "Pest Control"     },
  { value: "landscaping",      label: "Landscaping"      },
  { value: "generator",        label: "Generator"        },
  { value: "cctv",             label: "CCTV"             },
  { value: "other",            label: "Other"            },
];

const WO_STATUS_OPTS = [
  { value: "", label: "All Status" },
  { value: "pending",     label: "Pending"     },
  { value: "approved",    label: "Approved"    },
  { value: "in_progress", label: "In Progress" },
  { value: "completed",   label: "Completed"   },
  { value: "cancelled",   label: "Cancelled"   },
];

const PRIORITY_OPTS = [
  { value: "", label: "All Priority" },
  { value: "low",    label: "Low"    },
  { value: "medium", label: "Medium" },
  { value: "high",   label: "High"   },
  { value: "urgent", label: "Urgent" },
];

// ── Helpers ───────────────────────────────────────────────────────────────────
const WO_STATUS_STYLE: Record<string, { bg: string; color: string }> = {
  pending:     { bg: "#fffbeb", color: "#d97706" },
  approved:    { bg: "#dbeafe", color: "#2563eb" },
  in_progress: { bg: "#ede9fe", color: "#7c3aed" },
  completed:   { bg: "#dcfce7", color: "#16a34a" },
  cancelled:   { bg: "#f3f4f6", color: "#6b7280" },
};
const PRIORITY_STYLE: Record<string, { bg: string; color: string }> = {
  low:    { bg: "#f3f4f6", color: "#6b7280" },
  medium: { bg: "#fffbeb", color: "#d97706" },
  high:   { bg: "#fff7ed", color: "#ea580c" },
  urgent: { bg: "#fee2e2", color: "#dc2626" },
};
const INVOICE_STYLE: Record<string, { bg: string; color: string }> = {
  submitted: { bg: "#fffbeb", color: "#d97706" },
  verified:  { bg: "#dbeafe", color: "#2563eb" },
  approved:  { bg: "#ede9fe", color: "#7c3aed" },
  paid:      { bg: "#dcfce7", color: "#16a34a" },
};

function fmtCurrency(n: number) {
  return `₹${n.toLocaleString("en-IN")}`;
}
function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric",
  });
}
function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-IN", {
    hour: "2-digit", minute: "2-digit", hour12: true,
  });
}
function catLabel(v: string) {
  return CATEGORIES.find(c => c.value === v)?.label ?? v;
}
function stars(r: number, total?: number) {
  const full = Math.min(5, Math.round(r));
  return (
    <span className="vnd-rating">
      {"★".repeat(full)}{"☆".repeat(5 - full)}
      {total !== undefined && (
        <span className="vnd-rating__count">({r.toFixed(1)})</span>
      )}
    </span>
  );
}
function StatusBadge({ status }: { status: string }) {
  const s = WO_STATUS_STYLE[status] ?? { bg: "#f3f4f6", color: "#6b7280" };
  return (
    <span className="vnd-badge" style={{ background: s.bg, color: s.color }}>
      {status.replace("_", " ")}
    </span>
  );
}
function PriorityBadge({ priority }: { priority: string }) {
  const s = PRIORITY_STYLE[priority] ?? { bg: "#f3f4f6", color: "#6b7280" };
  return (
    <span className="vnd-badge" style={{ background: s.bg, color: s.color }}>
      {priority}
    </span>
  );
}
function InvoiceBadge({ status }: { status: string }) {
  const s = INVOICE_STYLE[status] ?? { bg: "#f3f4f6", color: "#6b7280" };
  return (
    <span className="vnd-badge" style={{ background: s.bg, color: s.color }}>
      {status}
    </span>
  );
}

type VendorTab = "vendors" | "workorders" | "visits";

// =============================================================================
// ── Modal: Vendor Form (create / edit)
// =============================================================================
interface VendorFormProps {
  editing: Vendor | null;
  onClose: () => void;
  onSaved: () => void;
}
function VendorFormModal({ editing, onClose, onSaved }: VendorFormProps) {
  const blank: CreateVendorRequest = {
    vendorName: "", category: "", phone: "", email: "",
    address: "", contactPerson: "", gstin: "",
    accountNumber: "", ifscCode: "", bankName: "",
  };
  const [form, setForm] = useState<CreateVendorRequest>(
    editing
      ? {
          vendorName: editing.name, category: editing.category, phone: editing.phone,
          email: editing.email ?? "", address: editing.address ?? "",
          contactPerson: editing.contactPerson ?? "",
          gstin: editing.gstNumber ?? "",
          accountNumber: "", ifscCode: "", bankName: "",
        }
      : blank,
  );
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState("");

  function set(k: keyof CreateVendorRequest, v: string) {
    setForm(f => ({ ...f, [k]: v }));
  }

  async function handleSubmit() {
    if (!form.vendorName.trim() || !form.category || !form.phone.trim()) {
      setError("Name, category, and phone are required.");
      return;
    }
    setSaving(true); setError("");
    const payload: CreateVendorRequest = {
      ...form,
      email:         form.email         || undefined,
      address:       form.address       || undefined,
      contactPerson: form.contactPerson || undefined,
      gstin:         form.gstin         || undefined,
      accountNumber: form.accountNumber || undefined,
      ifscCode:      form.ifscCode      || undefined,
      bankName:      form.bankName      || undefined,
    };
    const result = editing
      ? await updateVendor(editing.id, payload)
      : await createVendor(payload);
    setSaving(false);
    if (!result.success) { setError(result.error); return; }
    onSaved();
  }

  return (
    <div className="vnd-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="vnd-modal">
        <div className="vnd-modal__header">
          <h3 className="vnd-modal__title">{editing ? "Edit Vendor" : "Add Vendor"}</h3>
          <button className="vnd-modal__close" onClick={onClose}>×</button>
        </div>
        <div className="vnd-modal__body">
          {error && <div className="vnd-banner vnd-banner--error">{error}</div>}

          <div className="vnd-field-row">
            <div className="vnd-field">
              <label>Vendor Name *</label>
              <input value={form.vendorName} onChange={e => set("vendorName", e.target.value)}
                placeholder="ABC Electricals" />
            </div>
            <div className="vnd-field">
              <label>Category *</label>
              <select value={form.category} onChange={e => set("category", e.target.value)}>
                <option value="">Select category</option>
                {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
          </div>

          <div className="vnd-field-row">
            <div className="vnd-field">
              <label>Phone *</label>
              <input value={form.phone} onChange={e => set("phone", e.target.value)}
                placeholder="9876543210" />
            </div>
            <div className="vnd-field">
              <label>Email</label>
              <input type="email" value={form.email} onChange={e => set("email", e.target.value)}
                placeholder="vendor@example.com" />
            </div>
          </div>

          <div className="vnd-field-row">
            <div className="vnd-field">
              <label>Contact Person</label>
              <input value={form.contactPerson} onChange={e => set("contactPerson", e.target.value)}
                placeholder="Ravi Kumar" />
            </div>
            <div className="vnd-field">
              <label>GST Number</label>
              <input value={form.gstin} onChange={e => set("gstin", e.target.value)}
                placeholder="27AAPFU0939F1ZV" />
            </div>
          </div>

          <div className="vnd-field">
            <label>Address</label>
            <textarea value={form.address} onChange={e => set("address", e.target.value)}
              placeholder="Shop address..." rows={2} />
          </div>

          <div className="vnd-section-label">Bank Details (optional)</div>

          <div className="vnd-field-row">
            <div className="vnd-field">
              <label>Account Number</label>
              <input value={form.accountNumber}
                onChange={e => set("accountNumber", e.target.value)} />
            </div>
            <div className="vnd-field">
              <label>IFSC Code</label>
              <input value={form.ifscCode}
                onChange={e => set("ifscCode", e.target.value)} placeholder="SBIN0001234" />
            </div>
          </div>

          <div className="vnd-field">
            <label>Bank Name</label>
            <input value={form.bankName}
              onChange={e => set("bankName", e.target.value)} placeholder="State Bank of India" />
          </div>
        </div>
        <div className="vnd-modal__footer">
          <button className="vnd-btn vnd-btn--outline" onClick={onClose}>Cancel</button>
          <button className="vnd-btn vnd-btn--primary" onClick={handleSubmit} disabled={saving}>
            {saving ? <><span className="vnd-spinner" /> Saving…</> : (editing ? "Save Changes" : "Add Vendor")}
          </button>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// ── Modal: Blacklist
// =============================================================================
interface BlacklistModalProps {
  vendor: Vendor;
  onClose: () => void;
  onDone: () => void;
}
function BlacklistModal({ vendor, onClose, onDone }: BlacklistModalProps) {
  const [reason,  setReason]  = useState("");
  const [saving,  setSaving]  = useState(false);
  const [error,   setError]   = useState("");

  async function handleSubmit() {
    if (!reason.trim()) { setError("Please enter a reason."); return; }
    setSaving(true); setError("");
    const result = await blacklistVendor(vendor.id, { reason: reason.trim() });
    setSaving(false);
    if (!result.success) { setError(result.error); return; }
    onDone();
  }

  return (
    <div className="vnd-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="vnd-modal vnd-modal--sm">
        <div className="vnd-modal__header">
          <h3 className="vnd-modal__title">Blacklist Vendor</h3>
          <button className="vnd-modal__close" onClick={onClose}>×</button>
        </div>
        <div className="vnd-modal__body">
          <div className="vnd-banner vnd-banner--warn">
            {vendor.name} will be blacklisted and hidden from future work orders.
          </div>
          {error && <div className="vnd-banner vnd-banner--error">{error}</div>}
          <div className="vnd-field">
            <label>Reason *</label>
            <textarea value={reason} onChange={e => setReason(e.target.value)}
              placeholder="Why is this vendor being blacklisted?" rows={3} />
          </div>
        </div>
        <div className="vnd-modal__footer">
          <button className="vnd-btn vnd-btn--outline" onClick={onClose}>Cancel</button>
          <button className="vnd-btn vnd-btn--danger" onClick={handleSubmit} disabled={saving}>
            {saving ? <><span className="vnd-spinner" style={{ borderTopColor: "#dc2626" }} /> Saving…</> : "Blacklist Vendor"}
          </button>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// ── Modal: Rate Vendor
// =============================================================================
interface RateModalProps {
  vendor: Vendor;
  onClose: () => void;
  onDone: () => void;
}
function RateModal({ vendor, onClose, onDone }: RateModalProps) {
  const [rating,  setRating]  = useState(0);
  const [comment, setComment] = useState("");
  const [saving,  setSaving]  = useState(false);
  const [error,   setError]   = useState("");

  async function handleSubmit() {
    if (rating < 1) { setError("Please select a star rating."); return; }
    setSaving(true); setError("");
    const result = await rateVendor(vendor.id, {
      rating,
      comment: comment.trim() || undefined,
    });
    setSaving(false);
    if (!result.success) { setError(result.error); return; }
    onDone();
  }

  return (
    <div className="vnd-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="vnd-modal vnd-modal--sm">
        <div className="vnd-modal__header">
          <h3 className="vnd-modal__title">Rate {vendor.name}</h3>
          <button className="vnd-modal__close" onClick={onClose}>×</button>
        </div>
        <div className="vnd-modal__body">
          {error && <div className="vnd-banner vnd-banner--error">{error}</div>}
          <div className="vnd-field">
            <label>Your Rating *</label>
            <div className="vnd-stars">
              {[1, 2, 3, 4, 5].map(n => (
                <button key={n} className={`vnd-star${n <= rating ? " active" : ""}`}
                  onClick={() => setRating(n)} type="button">★</button>
              ))}
            </div>
          </div>
          <div className="vnd-field">
            <label>Comment (optional)</label>
            <textarea value={comment} onChange={e => setComment(e.target.value)}
              placeholder="Any feedback about this vendor?" rows={3} />
          </div>
        </div>
        <div className="vnd-modal__footer">
          <button className="vnd-btn vnd-btn--outline" onClick={onClose}>Cancel</button>
          <button className="vnd-btn vnd-btn--primary" onClick={handleSubmit} disabled={saving || rating < 1}>
            {saving ? <><span className="vnd-spinner" /> Saving…</> : "Submit Rating"}
          </button>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// ── Modal: Create Work Order
// =============================================================================
interface WorkOrderFormProps {
  preselectedVendor?: Vendor | null;
  onClose: () => void;
  onCreated: () => void;
}
function WorkOrderFormModal({ preselectedVendor, onClose, onCreated }: WorkOrderFormProps) {
  const [vendors,  setVendors]  = useState<Vendor[]>([]);
  const [vLoading, setVLoading] = useState(false);
  const [form, setForm] = useState<CreateWorkOrderRequest>({
    vendorId: preselectedVendor?.id ?? "",
    workType: "", description: "",
    priority: "medium", estimatedCost: 0,
    scheduledDate: new Date().toISOString().split("T")[0],
  });
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState("");

  useEffect(() => {
    setVLoading(true);
    getVendors({ isActive: true, pageSize: 100 }).then(r => {
      setVLoading(false);
      if (r.success) setVendors(r.data);
    });
  }, []);

  function set<K extends keyof CreateWorkOrderRequest>(k: K, v: CreateWorkOrderRequest[K]) {
    setForm(f => ({ ...f, [k]: v }));
  }

  async function handleSubmit() {
    if (!form.vendorId || !form.workType.trim() || !form.scheduledDate) {
      setError("Vendor, work type, and scheduled date are required.");
      return;
    }
    if (form.estimatedCost <= 0) { setError("Estimated cost must be greater than 0."); return; }
    setSaving(true); setError("");
    const result = await createWorkOrder(form);
    setSaving(false);
    if (!result.success) { setError(result.error); return; }
    onCreated();
  }

  return (
    <div className="vnd-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="vnd-modal">
        <div className="vnd-modal__header">
          <h3 className="vnd-modal__title">Create Work Order</h3>
          <button className="vnd-modal__close" onClick={onClose}>×</button>
        </div>
        <div className="vnd-modal__body">
          {error && <div className="vnd-banner vnd-banner--error">{error}</div>}

          <div className="vnd-field">
            <label>Vendor *</label>
            <select value={form.vendorId}
              onChange={e => set("vendorId", e.target.value)}
              disabled={vLoading || !!preselectedVendor}>
              <option value="">{vLoading ? "Loading vendors…" : "Select vendor"}</option>
              {vendors.map(v => (
                <option key={v.id} value={v.id}>{v.name} — {catLabel(v.category)}</option>
              ))}
            </select>
          </div>

          <div className="vnd-field">
            <label>Work Type *</label>
            <input value={form.workType} onChange={e => set("workType", e.target.value)}
              placeholder="e.g. Lift AMC service" />
          </div>

          <div className="vnd-field">
            <label>Description</label>
            <textarea value={form.description}
              onChange={e => set("description", e.target.value)}
              placeholder="Details of the work to be done…" rows={3} />
          </div>

          <div className="vnd-field">
            <label>Priority</label>
            <select value={form.priority} onChange={e => set("priority", e.target.value)}>
              {PRIORITY_OPTS.filter(o => o.value).map(o =>
                <option key={o.value} value={o.value}>{o.label}</option>
              )}
            </select>
          </div>

          <div className="vnd-field-row">
            <div className="vnd-field">
              <label>Estimated Cost (₹) *</label>
              <input type="number" min={0} value={form.estimatedCost || ""}
                onChange={e => set("estimatedCost", Number(e.target.value))}
                placeholder="0" />
            </div>
            <div className="vnd-field">
              <label>Scheduled Date *</label>
              <input type="date" value={form.scheduledDate}
                onChange={e => set("scheduledDate", e.target.value)} />
            </div>
          </div>
        </div>
        <div className="vnd-modal__footer">
          <button className="vnd-btn vnd-btn--outline" onClick={onClose}>Cancel</button>
          <button className="vnd-btn vnd-btn--primary" onClick={handleSubmit} disabled={saving}>
            {saving ? <><span className="vnd-spinner" /> Creating…</> : "Create Work Order"}
          </button>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// ── Modal: Work Order Detail
// =============================================================================
interface WODetailProps {
  wo: WorkOrder;
  role: string;
  onClose: () => void;
  onAction: () => void;
}
function WorkOrderDetailModal({ wo, role, onClose, onAction }: WODetailProps) {
  const [showComplete, setShowComplete] = useState(false);
  const [showInvoice,  setShowInvoice]  = useState(false);
  const [busy,  setBusy]  = useState(false);
  const [error, setError] = useState("");
  const [msg,   setMsg]   = useState("");

  async function doAction(fn: () => Promise<{ success: boolean; message?: string; error?: string }>) {
    setBusy(true); setError(""); setMsg("");
    const r = await fn();
    setBusy(false);
    if (!r.success) { setError((r as any).error); return; }
    setMsg((r as any).message ?? "Done.");
    setTimeout(() => { onAction(); onClose(); }, 800);
  }

  if (showComplete) {
    return (
      <CompleteWorkOrderModal
        wo={wo}
        onClose={() => setShowComplete(false)}
        onDone={() => { onAction(); onClose(); }}
      />
    );
  }
  if (showInvoice) {
    return (
      <InvoiceModal
        wo={wo}
        onClose={() => setShowInvoice(false)}
        onDone={() => { onAction(); onClose(); }}
      />
    );
  }

  const inv = wo.invoice;

  return (
    <div className="vnd-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="vnd-modal vnd-modal--lg">
        <div className="vnd-modal__header">
          <h3 className="vnd-modal__title">{wo.title}</h3>
          <button className="vnd-modal__close" onClick={onClose}>×</button>
        </div>
        <div className="vnd-modal__body">
          {error && <div className="vnd-banner vnd-banner--error">{error}</div>}
          {msg   && <div className="vnd-banner vnd-banner--success">{msg}</div>}

          <div className="vnd-wo-detail__section">
            <div className="vnd-wo-detail__row">
              <span className="vnd-wo-detail__row-label">Vendor</span>
              <span className="vnd-wo-detail__row-value">{wo.vendorName}</span>
            </div>
            <div className="vnd-wo-detail__row">
              <span className="vnd-wo-detail__row-label">Status</span>
              <StatusBadge status={wo.status} />
            </div>
            <div className="vnd-wo-detail__row">
              <span className="vnd-wo-detail__row-label">Priority</span>
              <PriorityBadge priority={wo.priority} />
            </div>
            <div className="vnd-wo-detail__row">
              <span className="vnd-wo-detail__row-label">Category</span>
              <span className="vnd-wo-detail__row-value">{catLabel(wo.category)}</span>
            </div>
            <div className="vnd-wo-detail__row">
              <span className="vnd-wo-detail__row-label">Scheduled</span>
              <span className="vnd-wo-detail__row-value">{fmtDate(wo.scheduledDate)}</span>
            </div>
            {wo.completedAt && (
              <div className="vnd-wo-detail__row">
                <span className="vnd-wo-detail__row-label">Completed</span>
                <span className="vnd-wo-detail__row-value">{fmtDate(wo.completedAt)}</span>
              </div>
            )}
            <div className="vnd-wo-detail__row">
              <span className="vnd-wo-detail__row-label">Estimated Cost</span>
              <span className="vnd-wo-detail__row-value">{fmtCurrency(wo.estimatedCost)}</span>
            </div>
            {wo.actualCost !== null && (
              <div className="vnd-wo-detail__row">
                <span className="vnd-wo-detail__row-label">Actual Cost</span>
                <span className="vnd-wo-detail__row-value">{fmtCurrency(wo.actualCost)}</span>
              </div>
            )}
            {wo.qualityRating !== null && (
              <div className="vnd-wo-detail__row">
                <span className="vnd-wo-detail__row-label">Quality Rating</span>
                {stars(wo.qualityRating)}
              </div>
            )}
            {wo.approvedBy && (
              <div className="vnd-wo-detail__row">
                <span className="vnd-wo-detail__row-label">Approved by</span>
                <span className="vnd-wo-detail__row-value">{wo.approvedBy}</span>
              </div>
            )}
            <div className="vnd-wo-detail__row">
              <span className="vnd-wo-detail__row-label">Created by</span>
              <span className="vnd-wo-detail__row-value">{wo.createdBy}</span>
            </div>
          </div>

          {wo.description && (
            <div>
              <div className="vnd-section-label" style={{ marginBottom: 8 }}>Description</div>
              <p className="vnd-wo-desc">{wo.description}</p>
            </div>
          )}

          {inv && (
            <div>
              <div className="vnd-section-label" style={{ marginBottom: 8 }}>Invoice</div>
              <div className={`vnd-invoice-box${inv.status === "paid" ? " vnd-invoice-box--paid" : ""}`}>
                <div className="vnd-wo-detail__row">
                  <span className="vnd-wo-detail__row-label">Status</span>
                  <InvoiceBadge status={inv.status} />
                </div>
                {inv.invoiceNumber && (
                  <div className="vnd-wo-detail__row">
                    <span className="vnd-wo-detail__row-label">Invoice #</span>
                    <span className="vnd-wo-detail__row-value">{inv.invoiceNumber}</span>
                  </div>
                )}
                <div className="vnd-wo-detail__row">
                  <span className="vnd-wo-detail__row-label">Amount</span>
                  <span className="vnd-wo-detail__row-value">{fmtCurrency(inv.amount)}</span>
                </div>
                <div className="vnd-wo-detail__row">
                  <span className="vnd-wo-detail__row-label">GST</span>
                  <span className="vnd-wo-detail__row-value">{fmtCurrency(inv.gstAmount)}</span>
                </div>
                <div className="vnd-wo-detail__row">
                  <span className="vnd-wo-detail__row-label">Total</span>
                  <span className="vnd-wo-detail__row-value" style={{ fontWeight: 700 }}>
                    {fmtCurrency(inv.totalAmount)}
                  </span>
                </div>
                {inv.paidAt && (
                  <div className="vnd-wo-detail__row">
                    <span className="vnd-wo-detail__row-label">Paid on</span>
                    <span className="vnd-wo-detail__row-value">{fmtDate(inv.paidAt)}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── Action buttons ─────────────────────────────────────────────── */}
          <div className="vnd-actions" style={{ marginTop: 4 }}>
            {wo.status === "pending" && APPROVE_WO.has(role) && (
              <>
                <button className="vnd-btn vnd-btn--success" disabled={busy}
                  onClick={() => doAction(() => approveWorkOrder(wo.id))}>
                  Approve
                </button>
                <button className="vnd-btn vnd-btn--danger" disabled={busy}
                  onClick={() => doAction(() => cancelWorkOrder(wo.id))}>
                  Cancel
                </button>
              </>
            )}
            {(wo.status === "approved" || wo.status === "in_progress") && (
              <>
                {COMPLETE_WO.has(role) && (
                  <button className="vnd-btn vnd-btn--primary" disabled={busy}
                    onClick={() => setShowComplete(true)}>
                    Mark Complete
                  </button>
                )}
                {APPROVE_WO.has(role) && (
                  <button className="vnd-btn vnd-btn--danger" disabled={busy}
                    onClick={() => doAction(() => cancelWorkOrder(wo.id))}>
                    Cancel
                  </button>
                )}
              </>
            )}
            {wo.status === "completed" && !inv && INVOICE_SUBMIT.has(role) && (
              <button className="vnd-btn vnd-btn--primary" onClick={() => setShowInvoice(true)}>
                Submit Invoice
              </button>
            )}
            {inv && inv.status === "submitted" && INVOICE_VERIFY.has(role) && (
              <button className="vnd-btn vnd-btn--warn" disabled={busy}
                onClick={() => doAction(() => verifyInvoice(wo.id))}>
                Verify Invoice
              </button>
            )}
            {inv && inv.status === "verified" && INVOICE_APPROVE.has(role) && (
              <button className="vnd-btn vnd-btn--primary" disabled={busy}
                onClick={() => doAction(() => approveInvoice(wo.id))}>
                Approve Invoice
              </button>
            )}
            {inv && inv.status === "approved" && INVOICE_PAY.has(role) && (
              <button className="vnd-btn vnd-btn--success" disabled={busy}
                onClick={() => doAction(() => payInvoice(wo.id))}>
                Mark as Paid
              </button>
            )}
          </div>
        </div>
        <div className="vnd-modal__footer">
          <button className="vnd-btn vnd-btn--outline" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// ── Modal: Complete Work Order
// =============================================================================
interface CompleteWOProps {
  wo: WorkOrder;
  onClose: () => void;
  onDone: () => void;
}
function CompleteWorkOrderModal({ wo, onClose, onDone }: CompleteWOProps) {
  const [actualCost,     setActualCost]     = useState(wo.estimatedCost);
  const [qualityRating,  setQualityRating]  = useState(0);
  const [notes,          setNotes]          = useState("");
  const [saving,  setSaving]  = useState(false);
  const [error,   setError]   = useState("");

  async function handleSubmit() {
    if (qualityRating < 1) { setError("Please select a quality rating."); return; }
    if (actualCost <= 0)   { setError("Actual cost must be greater than 0."); return; }
    setSaving(true); setError("");
    const payload: CompleteWorkOrderRequest = {
      actualCost,
      qualityRating,
      notes: notes.trim() || undefined,
    };
    const result = await completeWorkOrder(wo.id, payload);
    setSaving(false);
    if (!result.success) { setError(result.error); return; }
    onDone();
  }

  return (
    <div className="vnd-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="vnd-modal vnd-modal--sm">
        <div className="vnd-modal__header">
          <h3 className="vnd-modal__title">Mark Complete</h3>
          <button className="vnd-modal__close" onClick={onClose}>×</button>
        </div>
        <div className="vnd-modal__body">
          {error && <div className="vnd-banner vnd-banner--error">{error}</div>}
          <div className="vnd-field">
            <label>Actual Cost (₹) *</label>
            <input type="number" min={0} value={actualCost || ""}
              onChange={e => setActualCost(Number(e.target.value))} />
          </div>
          <div className="vnd-field">
            <label>Quality Rating *</label>
            <div className="vnd-stars">
              {[1, 2, 3, 4, 5].map(n => (
                <button key={n} type="button"
                  className={`vnd-star${n <= qualityRating ? " active" : ""}`}
                  onClick={() => setQualityRating(n)}>★</button>
              ))}
            </div>
          </div>
          <div className="vnd-field">
            <label>Notes (optional)</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)}
              placeholder="Any notes about the completed work…" rows={2} />
          </div>
        </div>
        <div className="vnd-modal__footer">
          <button className="vnd-btn vnd-btn--outline" onClick={onClose}>Cancel</button>
          <button className="vnd-btn vnd-btn--primary" onClick={handleSubmit} disabled={saving}>
            {saving ? <><span className="vnd-spinner" /> Saving…</> : "Mark Complete"}
          </button>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// ── Modal: Submit Invoice
// =============================================================================
interface InvoiceModalProps {
  wo: WorkOrder;
  onClose: () => void;
  onDone: () => void;
}
function InvoiceModal({ wo, onClose, onDone }: InvoiceModalProps) {
  const today = new Date().toISOString().split("T")[0];
  const [subTotal,  setSubTotal]  = useState(wo.actualCost ?? wo.estimatedCost);
  const [gstPercent,setGstPercent]= useState(18);
  const [invNo,     setInvNo]     = useState("");
  const [invDate,   setInvDate]   = useState(today);
  const [saving,    setSaving]    = useState(false);
  const [error,     setError]     = useState("");

  async function handleSubmit() {
    if (subTotal <= 0)   { setError("Amount must be greater than 0."); return; }
    if (!invNo.trim())   { setError("Invoice number is required."); return; }
    setSaving(true); setError("");
    const payload: SubmitInvoiceRequest = {
      invoiceNumber: invNo.trim(),
      invoiceDate:   invDate,
      subTotal,
      gstPercent,
    };
    const result = await submitInvoice(wo.id, payload);
    setSaving(false);
    if (!result.success) { setError(result.error); return; }
    onDone();
  }

  const gstAmt   = subTotal * gstPercent / 100;
  const totalAmt = subTotal + gstAmt;

  return (
    <div className="vnd-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="vnd-modal vnd-modal--sm">
        <div className="vnd-modal__header">
          <h3 className="vnd-modal__title">Submit Invoice</h3>
          <button className="vnd-modal__close" onClick={onClose}>×</button>
        </div>
        <div className="vnd-modal__body">
          {error && <div className="vnd-banner vnd-banner--error">{error}</div>}
          <div className="vnd-field-row">
            <div className="vnd-field">
              <label>Invoice Number *</label>
              <input value={invNo} onChange={e => setInvNo(e.target.value)}
                placeholder="INV-2024-001" />
            </div>
            <div className="vnd-field">
              <label>Invoice Date *</label>
              <input type="date" value={invDate} onChange={e => setInvDate(e.target.value)} />
            </div>
          </div>
          <div className="vnd-field-row">
            <div className="vnd-field">
              <label>Sub Total (₹) *</label>
              <input type="number" min={0} value={subTotal || ""}
                onChange={e => setSubTotal(Number(e.target.value))} />
            </div>
            <div className="vnd-field">
              <label>GST %</label>
              <input type="number" min={0} max={100} value={gstPercent}
                onChange={e => setGstPercent(Number(e.target.value))} />
            </div>
          </div>
          {subTotal > 0 && (
            <div className="vnd-banner vnd-banner--info">
              GST: ₹{gstAmt.toFixed(2)} &nbsp;|&nbsp; Total: ₹{totalAmt.toFixed(2)}
            </div>
          )}
        </div>
        <div className="vnd-modal__footer">
          <button className="vnd-btn vnd-btn--outline" onClick={onClose}>Cancel</button>
          <button className="vnd-btn vnd-btn--primary" onClick={handleSubmit} disabled={saving}>
            {saving ? <><span className="vnd-spinner" /> Submitting…</> : "Submit Invoice"}
          </button>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// ── Modal: Log Vendor Visit
// =============================================================================
interface LogVisitProps {
  onClose: () => void;
  onLogged: () => void;
}
function LogVisitModal({ onClose, onLogged }: LogVisitProps) {
  const [vendors,         setVendors]         = useState<Vendor[]>([]);
  const [vendorId,        setVendorId]        = useState("");
  const [workOrders,      setWorkOrders]      = useState<WorkOrder[]>([]);
  const [workOrderId,     setWorkOrderId]     = useState("");
  const [technicianName,  setTechnicianName]  = useState("");
  const [technicianPhone, setTechnicianPhone] = useState("");
  const [saving,  setSaving]  = useState(false);
  const [error,   setError]   = useState("");

  useEffect(() => {
    getVendors({ isActive: true, pageSize: 100 }).then(r => {
      if (r.success) setVendors(r.data);
    });
  }, []);

  useEffect(() => {
    if (!vendorId) { setWorkOrders([]); setWorkOrderId(""); return; }
    getWorkOrders({ vendorId, status: "approved", pageSize: 50 }).then(r => {
      if (r.success) setWorkOrders(r.data);
    });
  }, [vendorId]);

  async function handleSubmit() {
    if (!vendorId)              { setError("Please select a vendor."); return; }
    if (!technicianName.trim()) { setError("Technician name is required."); return; }
    setSaving(true); setError("");
    const payload: LogVendorVisitRequest = {
      vendorId,
      workOrderId:    workOrderId     || undefined,
      technicianName: technicianName.trim(),
      technicianPhone: technicianPhone.trim() || undefined,
    };
    const result = await logVendorEntry(payload);
    setSaving(false);
    if (!result.success) { setError(result.error); return; }
    onLogged();
  }

  return (
    <div className="vnd-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="vnd-modal vnd-modal--sm">
        <div className="vnd-modal__header">
          <h3 className="vnd-modal__title">Log Vendor Entry</h3>
          <button className="vnd-modal__close" onClick={onClose}>×</button>
        </div>
        <div className="vnd-modal__body">
          {error && <div className="vnd-banner vnd-banner--error">{error}</div>}
          <div className="vnd-field">
            <label>Vendor *</label>
            <select value={vendorId} onChange={e => setVendorId(e.target.value)}>
              <option value="">Select vendor</option>
              {vendors.map(v => (
                <option key={v.id} value={v.id}>{v.name} — {catLabel(v.category)}</option>
              ))}
            </select>
          </div>
          <div className="vnd-field">
            <label>Linked Work Order (optional)</label>
            <select value={workOrderId} onChange={e => setWorkOrderId(e.target.value)}
              disabled={!vendorId}>
              <option value="">None / General visit</option>
              {workOrders.map(w => (
                <option key={w.id} value={w.id}>{w.title}</option>
              ))}
            </select>
          </div>
          <div className="vnd-field">
            <label>Technician Name *</label>
            <input value={technicianName} onChange={e => setTechnicianName(e.target.value)}
              placeholder="e.g. Raju Kumar" />
          </div>
          <div className="vnd-field">
            <label>Technician Phone</label>
            <input value={technicianPhone} onChange={e => setTechnicianPhone(e.target.value)}
              placeholder="9876543210" />
          </div>
        </div>
        <div className="vnd-modal__footer">
          <button className="vnd-btn vnd-btn--outline" onClick={onClose}>Cancel</button>
          <button className="vnd-btn vnd-btn--primary" onClick={handleSubmit} disabled={saving}>
            {saving ? <><span className="vnd-spinner" /> Logging…</> : "Log Entry"}
          </button>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// ── Main Page
// =============================================================================
export default function VendorsPage({ currentUser }: Props) {
  const role = currentUser.role;

  // ── Vendors state ──────────────────────────────────────────────────────────
  const [vendors,     setVendors]     = useState<Vendor[]>([]);
  const [vendorTotal, setVendorTotal] = useState(0);
  const [vendorPage,  setVendorPage]  = useState(1);
  const [vLoading,    setVLoading]    = useState(false);
  const [vError,      setVError]      = useState("");
  const [vendorSearch,   setVendorSearch]   = useState("");
  const [vendorCategory, setVendorCategory] = useState("");
  const [vendorStatus,   setVendorStatus]   = useState(""); // "" | "active" | "inactive" | "blacklisted"
  const [refreshVKey,    setRefreshVKey]     = useState(0);

  // ── Stats ──────────────────────────────────────────────────────────────────
  const [stats, setStats] = useState<VendorStats | null>(null);

  // ── Work orders state ──────────────────────────────────────────────────────
  const [workOrders,    setWorkOrders]    = useState<WorkOrder[]>([]);
  const [woTotal,       setWoTotal]       = useState(0);
  const [woPage,        setWoPage]        = useState(1);
  const [woLoading,     setWoLoading]     = useState(false);
  const [woError,       setWoError]       = useState("");
  const [woStatus,      setWoStatus]      = useState("");
  const [woPriority,    setWoPriority]    = useState("");
  const [refreshWOKey,  setRefreshWOKey]  = useState(0);

  // ── Visits state ───────────────────────────────────────────────────────────
  const [visits,       setVisits]       = useState<VendorVisit[]>([]);
  const [visitsLoading,setVisitsLoading]= useState(false);
  const [visitsError,  setVisitsError]  = useState("");
  const [refreshVisKey,setRefreshVisKey]= useState(0);
  const [checkOutBusy, setCheckOutBusy] = useState<string | null>(null);

  // ── Tabs ───────────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<VendorTab>("vendors");

  // ── Modal state ────────────────────────────────────────────────────────────
  const [showVendorForm,    setShowVendorForm]    = useState(false);
  const [editingVendor,     setEditingVendor]     = useState<Vendor | null>(null);
  const [blacklistTarget,   setBlacklistTarget]   = useState<Vendor | null>(null);
  const [rateTarget,        setRateTarget]        = useState<Vendor | null>(null);
  const [showWOForm,        setShowWOForm]        = useState(false);
  const [woFormVendor,      setWoFormVendor]      = useState<Vendor | null>(null);
  const [detailWO,          setDetailWO]          = useState<WorkOrder | null>(null);
  const [showLogVisit,      setShowLogVisit]      = useState(false);

  const PAGE_SIZE = 20;

  // ── Load vendors ───────────────────────────────────────────────────────────
  useEffect(() => {
    let alive = true;
    setVLoading(true); setVError("");
    const filters: Record<string, any> = { page: vendorPage, pageSize: PAGE_SIZE };
    if (vendorSearch)   filters.search   = vendorSearch;
    if (vendorCategory) filters.category = vendorCategory;
    if (vendorStatus === "active")      filters.isActive      = true;
    if (vendorStatus === "inactive")    filters.isActive      = false;
    if (vendorStatus === "blacklisted") filters.isBlacklisted = true;

    getVendors(filters).then(r => {
      if (!alive) return;
      setVLoading(false);
      if (r.success) { setVendors(r.data); setVendorTotal(r.total); }
      else setVError(r.error);
    });
    return () => { alive = false; };
  }, [vendorPage, vendorSearch, vendorCategory, vendorStatus, refreshVKey]);

  // ── Load stats from API ────────────────────────────────────────────────────
  useEffect(() => {
    if (!STATS_ROLES.has(role)) return;
    let alive = true;
    getVendorStats().then(r => {
      if (!alive) return;
      if (r.success) setStats(r.data);
    });
    return () => { alive = false; };
  }, [role, refreshVKey, refreshWOKey]);

  // ── Live stats: derive from loaded list data whenever lists refresh ─────────
  // Provides an immediately-correct count for total/active/blacklisted/pending
  // without waiting for the stats API round-trip.
  // revenue/completedThisMonth still come from the stats API (preserved in prev).
  useEffect(() => {
    if (!STATS_ROLES.has(role)) return;
    const active      = vendors.filter(v =>  v.isActive && !v.isBlacklisted).length;
    const blacklisted = vendors.filter(v =>  v.isBlacklisted).length;
    const pendingWOs  = workOrders.filter(wo => wo.status === "pending").length;

    setStats(prev => ({
      total:                 vendorTotal,
      active,
      blacklisted,
      pendingWorkOrders:     pendingWOs,
      completedThisMonth:    prev?.completedThisMonth    ?? 0,
      totalRevenueThisMonth: prev?.totalRevenueThisMonth ?? 0,
    }));
  }, [vendors, vendorTotal, workOrders, role]);

  // ── Load work orders ───────────────────────────────────────────────────────
  useEffect(() => {
    let alive = true;
    setWoLoading(true); setWoError("");
    getWorkOrders({ status: woStatus, priority: woPriority, page: woPage, pageSize: PAGE_SIZE })
      .then(r => {
        if (!alive) return;
        setWoLoading(false);
        if (r.success) { setWorkOrders(r.data); setWoTotal(r.total); }
        else setWoError(r.error);
      });
    return () => { alive = false; };
  }, [woStatus, woPriority, woPage, refreshWOKey]);

  // ── Load today's visits ────────────────────────────────────────────────────
  useEffect(() => {
    if (activeTab !== "visits" || !VISIT_ROLES.has(role)) return;
    let alive = true;
    setVisitsLoading(true); setVisitsError("");
    getTodayVendorVisits().then(r => {
      if (!alive) return;
      setVisitsLoading(false);
      if (r.success) setVisits(r.data);
      else setVisitsError(r.error);
    });
    return () => { alive = false; };
  }, [activeTab, role, refreshVisKey]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  async function handleCheckOut(visitId: string) {
    setCheckOutBusy(visitId);
    const r = await logVendorExit(visitId);
    setCheckOutBusy(null);
    if (r.success) setRefreshVisKey(k => k + 1);
    else alert(r.error);
  }

  async function handleToggleActive(v: Vendor) {
    const r = await toggleVendorActive(v.id);
    if (r.success) setRefreshVKey(k => k + 1);
    else alert(r.error);
  }

  async function handleUnblacklist(v: Vendor) {
    const r = await removeVendorFromBlacklist(v.id);
    if (r.success) setRefreshVKey(k => k + 1);
    else alert(r.error);
  }

  // ── Vendor status badge ────────────────────────────────────────────────────
  function vendorStatusBadge(v: Vendor) {
    if (v.isBlacklisted)
      return <span className="vnd-badge vnd-badge--blacklisted">Blacklisted</span>;
    if (!v.isActive)
      return <span className="vnd-badge vnd-badge--inactive">Inactive</span>;
    return <span className="vnd-badge vnd-badge--active">Active</span>;
  }

  // ── Vendor table actions ───────────────────────────────────────────────────
  function vendorActions(v: Vendor) {
    return (
      <div className="vnd-actions">
        <button className="vnd-btn vnd-btn--outline vnd-btn--sm"
          onClick={() => setRateTarget(v)}>
          ★ Rate
        </button>
        {MANAGE_ROLES.has(role) && !v.isBlacklisted && (
          <>
            <button className="vnd-btn vnd-btn--outline vnd-btn--sm"
              onClick={() => { setEditingVendor(v); setShowVendorForm(true); }}>
              Edit
            </button>
            <button
              className={`vnd-btn vnd-btn--sm ${v.isActive ? "vnd-btn--warn" : "vnd-btn--success"}`}
              onClick={() => handleToggleActive(v)}>
              {v.isActive ? "Deactivate" : "Activate"}
            </button>
          </>
        )}
        {BLACKLIST_ROLES.has(role) && !v.isBlacklisted && v.isActive && (
          <button className="vnd-btn vnd-btn--danger vnd-btn--sm"
            onClick={() => setBlacklistTarget(v)}>
            Blacklist
          </button>
        )}
        {BLACKLIST_ROLES.has(role) && v.isBlacklisted && (
          <button className="vnd-btn vnd-btn--outline vnd-btn--sm"
            onClick={() => handleUnblacklist(v)}>
            Remove Blacklist
          </button>
        )}
        {CREATE_WO.has(role) && v.isActive && !v.isBlacklisted && (
          <button className="vnd-btn vnd-btn--primary vnd-btn--sm"
            onClick={() => { setWoFormVendor(v); setShowWOForm(true); }}>
            + Work Order
          </button>
        )}
      </div>
    );
  }

  const vendorPages = Math.max(1, Math.ceil(vendorTotal / PAGE_SIZE));
  const woPages     = Math.max(1, Math.ceil(woTotal     / PAGE_SIZE));

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="vnd-page">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="vnd-header">
        <div>
          <h1>Vendors &amp; Staff</h1>
          <p>Manage vendors, work orders, and gate access</p>
        </div>
        <div className="vnd-header__actions">
          {MANAGE_ROLES.has(role) && (
            <button className="vnd-btn vnd-btn--outline"
              onClick={() => { setEditingVendor(null); setShowVendorForm(true); }}>
              + Add Vendor
            </button>
          )}
          {CREATE_WO.has(role) && (
            <button className="vnd-btn vnd-btn--outline"
              onClick={() => { setWoFormVendor(null); setShowWOForm(true); }}>
              + Work Order
            </button>
          )}
          {VISIT_ROLES.has(role) && (
            <button className="vnd-btn vnd-btn--primary"
              onClick={() => setShowLogVisit(true)}>
              + Log Entry
            </button>
          )}
        </div>
      </div>

      {/* ── Stats ──────────────────────────────────────────────────────────── */}
      {STATS_ROLES.has(role) && stats && (
        <div className="vnd-stats">
          <div className="vnd-stat vnd-stat--total">
            <span className="vnd-stat__value">{stats.total}</span>
            <span className="vnd-stat__label">Total Vendors</span>
          </div>
          <div className="vnd-stat vnd-stat--active">
            <span className="vnd-stat__value">{stats.active}</span>
            <span className="vnd-stat__label">Active</span>
          </div>
          <div className="vnd-stat vnd-stat--bl">
            <span className="vnd-stat__value">{stats.blacklisted}</span>
            <span className="vnd-stat__label">Blacklisted</span>
          </div>
          <div className="vnd-stat vnd-stat--pending">
            <span className="vnd-stat__value">{stats.pendingWorkOrders}</span>
            <span className="vnd-stat__label">Pending WOs</span>
          </div>
          <div className="vnd-stat vnd-stat--revenue">
            <span className="vnd-stat__value">{fmtCurrency(stats.totalRevenueThisMonth)}</span>
            <span className="vnd-stat__label">Revenue This Month</span>
          </div>
        </div>
      )}

      {/* ── Tabs ───────────────────────────────────────────────────────────── */}
      <div className="vnd-tabs">
        <button className={`vnd-tab${activeTab === "vendors"    ? " active" : ""}`}
          onClick={() => setActiveTab("vendors")}>
          Vendors {vendorTotal > 0 && `(${vendorTotal})`}
        </button>
        <button className={`vnd-tab${activeTab === "workorders" ? " active" : ""}`}
          onClick={() => setActiveTab("workorders")}>
          Work Orders {woTotal > 0 && `(${woTotal})`}
        </button>
        {VISIT_ROLES.has(role) && (
          <button className={`vnd-tab${activeTab === "visits" ? " active" : ""}`}
            onClick={() => setActiveTab("visits")}>
            Today's Visits
          </button>
        )}
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          VENDORS TAB
          ══════════════════════════════════════════════════════════════════ */}
      {activeTab === "vendors" && (
        <>
          <div className="vnd-filters">
            <input className="vnd-search" placeholder="Search vendors…"
              value={vendorSearch}
              onChange={e => { setVendorSearch(e.target.value); setVendorPage(1); }} />
            <select className="vnd-filter-select" value={vendorCategory}
              onChange={e => { setVendorCategory(e.target.value); setVendorPage(1); }}>
              <option value="">All Categories</option>
              {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
            <select className="vnd-filter-select" value={vendorStatus}
              onChange={e => { setVendorStatus(e.target.value); setVendorPage(1); }}>
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="blacklisted">Blacklisted</option>
            </select>
          </div>

          <div className="vnd-table-wrap">
            {vLoading ? (
              <div style={{ padding: 20 }}>
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="vnd-skel" style={{ height: 36, width: `${90 - i * 5}%` }} />
                ))}
              </div>
            ) : vError ? (
              <div className="vnd-empty">
                <div className="vnd-empty__icon">⚠️</div>
                <p className="vnd-empty__title">{vError}</p>
                <button className="vnd-btn vnd-btn--outline" style={{ marginTop: 12 }}
                  onClick={() => setRefreshVKey(k => k + 1)}>Retry</button>
              </div>
            ) : vendors.length === 0 ? (
              <div className="vnd-empty">
                <div className="vnd-empty__icon">👥</div>
                <p className="vnd-empty__title">No vendors found</p>
                <p className="vnd-empty__sub">
                  {MANAGE_ROLES.has(role) ? "Add a vendor to get started." : "No vendors registered yet."}
                </p>
              </div>
            ) : (
              <>
                <table className="vnd-table">
                  <thead>
                    <tr>
                      <th>Vendor</th>
                      <th>Category</th>
                      <th>Phone</th>
                      <th>Rating</th>
                      <th>WOs</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vendors.map(v => (
                      <tr key={v.id}>
                        <td>
                          <div className="vnd-name-cell__name">{v.name}</div>
                          {v.contactPerson && (
                            <div className="vnd-name-cell__sub">{v.contactPerson}</div>
                          )}
                        </td>
                        <td>
                          <span className="vnd-badge vnd-badge--cat">{catLabel(v.category)}</span>
                        </td>
                        <td style={{ fontFamily: "var(--mono, monospace)", fontSize: 13 }}>
                          {v.phone}
                        </td>
                        <td>
                          {v.totalRatings > 0
                            ? stars(v.averageRating, v.totalRatings)
                            : <span style={{ color: "#9ca3af", fontSize: 12 }}>No ratings</span>
                          }
                        </td>
                        <td style={{ textAlign: "center" }}>{v.totalWorkOrders}</td>
                        <td>{vendorStatusBadge(v)}</td>
                        <td>{vendorActions(v)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {vendorPages > 1 && (
                  <div className="vnd-pagination">
                    <button className="vnd-btn vnd-btn--outline vnd-btn--sm"
                      disabled={vendorPage <= 1}
                      onClick={() => setVendorPage(p => p - 1)}>← Prev</button>
                    <span>Page {vendorPage} of {vendorPages}</span>
                    <button className="vnd-btn vnd-btn--outline vnd-btn--sm"
                      disabled={vendorPage >= vendorPages}
                      onClick={() => setVendorPage(p => p + 1)}>Next →</button>
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          WORK ORDERS TAB
          ══════════════════════════════════════════════════════════════════ */}
      {activeTab === "workorders" && (
        <>
          <div className="vnd-filters">
            <select className="vnd-filter-select" value={woStatus}
              onChange={e => { setWoStatus(e.target.value); setWoPage(1); }}>
              {WO_STATUS_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <select className="vnd-filter-select" value={woPriority}
              onChange={e => { setWoPriority(e.target.value); setWoPage(1); }}>
              {PRIORITY_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>

          <div className="vnd-table-wrap">
            {woLoading ? (
              <div style={{ padding: 20 }}>
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="vnd-skel" style={{ height: 36, width: `${90 - i * 5}%` }} />
                ))}
              </div>
            ) : woError ? (
              <div className="vnd-empty">
                <div className="vnd-empty__icon">⚠️</div>
                <p className="vnd-empty__title">{woError}</p>
                <button className="vnd-btn vnd-btn--outline" style={{ marginTop: 12 }}
                  onClick={() => setRefreshWOKey(k => k + 1)}>Retry</button>
              </div>
            ) : workOrders.length === 0 ? (
              <div className="vnd-empty">
                <div className="vnd-empty__icon">📋</div>
                <p className="vnd-empty__title">No work orders</p>
                <p className="vnd-empty__sub">
                  {CREATE_WO.has(role) ? "Create a work order to get started." : "No work orders found."}
                </p>
              </div>
            ) : (
              <>
                <table className="vnd-table">
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>Vendor</th>
                      <th>Priority</th>
                      <th>Status</th>
                      <th>Est. Cost</th>
                      <th>Scheduled</th>
                      <th>Invoice</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {workOrders.map(wo => (
                      <tr key={wo.id}>
                        <td>
                          <div className="vnd-name-cell__name">{wo.title}</div>
                          <div className="vnd-name-cell__sub">{catLabel(wo.category)}</div>
                        </td>
                        <td>{wo.vendorName}</td>
                        <td><PriorityBadge priority={wo.priority} /></td>
                        <td><StatusBadge status={wo.status} /></td>
                        <td style={{ fontFamily: "var(--mono,monospace)", fontSize: 12.5 }}>
                          {fmtCurrency(wo.estimatedCost)}
                        </td>
                        <td style={{ fontSize: 12.5 }}>{fmtDate(wo.scheduledDate)}</td>
                        <td>
                          {wo.invoice
                            ? <InvoiceBadge status={wo.invoice.status} />
                            : <span style={{ color: "#9ca3af", fontSize: 12 }}>—</span>
                          }
                        </td>
                        <td>
                          <div className="vnd-actions">
                            <button className="vnd-btn vnd-btn--outline vnd-btn--sm"
                              onClick={() => setDetailWO(wo)}>
                              View
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {woPages > 1 && (
                  <div className="vnd-pagination">
                    <button className="vnd-btn vnd-btn--outline vnd-btn--sm"
                      disabled={woPage <= 1} onClick={() => setWoPage(p => p - 1)}>← Prev</button>
                    <span>Page {woPage} of {woPages}</span>
                    <button className="vnd-btn vnd-btn--outline vnd-btn--sm"
                      disabled={woPage >= woPages} onClick={() => setWoPage(p => p + 1)}>Next →</button>
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          VISITS TAB
          ══════════════════════════════════════════════════════════════════ */}
      {activeTab === "visits" && VISIT_ROLES.has(role) && (
        <div className="vnd-table-wrap">
          {visitsLoading ? (
            <div style={{ padding: 20 }}>
              {[...Array(4)].map((_, i) => (
                <div key={i} className="vnd-skel" style={{ height: 36, width: `${85 - i * 5}%` }} />
              ))}
            </div>
          ) : visitsError ? (
            <div className="vnd-empty">
              <div className="vnd-empty__icon">⚠️</div>
              <p className="vnd-empty__title">{visitsError}</p>
              <button className="vnd-btn vnd-btn--outline" style={{ marginTop: 12 }}
                onClick={() => setRefreshVisKey(k => k + 1)}>Retry</button>
            </div>
          ) : visits.length === 0 ? (
            <div className="vnd-empty">
              <div className="vnd-empty__icon">🚪</div>
              <p className="vnd-empty__title">No vendor visits today</p>
              <p className="vnd-empty__sub">Log an entry when a vendor arrives at the gate.</p>
            </div>
          ) : (
            <table className="vnd-table">
              <thead>
                <tr>
                  <th>Vendor</th>
                  <th>Purpose</th>
                  <th>Work Order</th>
                  <th>Checked In</th>
                  <th>Duration</th>
                  <th>Logged by</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visits.map(v => (
                  <tr key={v.id}>
                    <td>
                      <div className="vnd-name-cell__name">{v.vendorName}</div>
                    </td>
                    <td>{v.purpose}</td>
                    <td style={{ fontSize: 12 }}>
                      {v.workOrderTitle ?? <span style={{ color: "#9ca3af" }}>—</span>}
                    </td>
                    <td style={{ fontSize: 12.5 }}>{fmtTime(v.checkInTime)}</td>
                    <td>
                      {v.checkOutTime ? (
                        <span className="vnd-visit-duration">{v.durationMinutes} min</span>
                      ) : (
                        <span style={{ color: "#16a34a", fontSize: 12.5 }}>
                          <span className="vnd-visit-active" />
                          Active
                        </span>
                      )}
                    </td>
                    <td style={{ fontSize: 12 }}>{v.loggedByName}</td>
                    <td>
                      {!v.checkOutTime && (
                        <button
                          className="vnd-btn vnd-btn--warn vnd-btn--sm"
                          disabled={checkOutBusy === v.id}
                          onClick={() => handleCheckOut(v.id)}>
                          {checkOutBusy === v.id ? "…" : "Check Out"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ── Modals ─────────────────────────────────────────────────────────── */}
      {showVendorForm && (
        <VendorFormModal
          editing={editingVendor}
          onClose={() => { setShowVendorForm(false); setEditingVendor(null); }}
          onSaved={() => { setShowVendorForm(false); setEditingVendor(null); setRefreshVKey(k => k + 1); }}
        />
      )}

      {blacklistTarget && (
        <BlacklistModal
          vendor={blacklistTarget}
          onClose={() => setBlacklistTarget(null)}
          onDone={() => { setBlacklistTarget(null); setRefreshVKey(k => k + 1); }}
        />
      )}

      {rateTarget && (
        <RateModal
          vendor={rateTarget}
          onClose={() => setRateTarget(null)}
          onDone={() => { setRateTarget(null); setRefreshVKey(k => k + 1); }}
        />
      )}

      {showWOForm && (
        <WorkOrderFormModal
          preselectedVendor={woFormVendor}
          onClose={() => { setShowWOForm(false); setWoFormVendor(null); }}
          onCreated={() => {
            setShowWOForm(false); setWoFormVendor(null);
            setRefreshWOKey(k => k + 1);
            setActiveTab("workorders");
          }}
        />
      )}

      {detailWO && (
        <WorkOrderDetailModal
          wo={detailWO}
          role={role}
          onClose={() => setDetailWO(null)}
          onAction={() => { setDetailWO(null); setRefreshWOKey(k => k + 1); }}
        />
      )}

      {showLogVisit && (
        <LogVisitModal
          onClose={() => setShowLogVisit(false)}
          onLogged={() => { setShowLogVisit(false); setRefreshVisKey(k => k + 1); setActiveTab("visits"); }}
        />
      )}
    </div>
  );
}
