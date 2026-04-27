// =============================================================================
// components/visitors/VisitorsPage.tsx — Module 5: Visitor & Gate Management
// =============================================================================

import { useEffect, useRef, useState } from "react";
import {
  logVisitorEntry,
  logVisitorExit,
  getAllVisitorLogs,
  getMyVisitorLogs,
  getVisitorsInsideMyFlat,
  getVisitorAnalytics,
  approveVisitorAtGate,
  rejectVisitorAtGate,
  verifyVisitorOtp,
  createPreApproval,
  createPreApprovalOnBehalf,
  getMyPreApprovals,
  cancelPreApproval,
} from "../../services/visitorsService";
import type {
  Visitor,
  VisitorListResponse,
  LogEntryRequest,
  VisitorPurpose,
  VisitorAnalytics,
  PreApproval,
  CreatePreApprovalRequest,
} from "../../types/visitors";
import type { AuthUser } from "../../types/auth";
import type { FlatDetails } from "../../types/flat";
import { apiFetch } from "../../services/apiFetch";
import "./visitors.css";

interface Props {
  currentUser: AuthUser;
  currentFlat: FlatDetails | null;
}

// ── Role sets ─────────────────────────────────────────────────────────────────
const GUARD_ROLES    = new Set(["superadmin", "secretary", "guard"]);
const ADMIN_ROLES    = new Set(["superadmin", "president", "secretary", "treasurer", "committee_member"]);
const RESIDENT_ROLES = new Set(["resident", "tenant"]);
const BOOKING_ROLES  = new Set(["superadmin", "president", "secretary", "committee_member", "resident", "tenant"]);
const ADMIN_BOOKING  = new Set(["superadmin", "president", "secretary"]);

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmtTime(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString("en-IN", {
    hour: "2-digit", minute: "2-digit", hour12: true,
  });
}
function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
function fmtFullDate(d: string) {
  return new Date(d).toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric",
  });
}

const STATUS_COLOR: Record<string, string> = {
  inside:           "#059669",
  waiting_approval: "#d97706",
  exited:           "#6b7280",
  rejected:         "#dc2626",
};
const STATUS_LABEL: Record<string, string> = {
  inside:           "Inside",
  waiting_approval: "Waiting",
  exited:           "Exited",
  rejected:         "Rejected",
};

type Tab = "all" | "inside" | "waiting" | "delivery" | "service" | "preapprovals";

// ── Flat lookup ───────────────────────────────────────────────────────────────
interface FlatOption { id: string; flatNumber: string; blockName: string; }

async function fetchAllFlats(): Promise<FlatOption[]> {
  try {
    const res = await apiFetch("/api/flats");
    if (!res.ok) return [];
    const raw = await res.json();
    // Handle plain array OR paginated { data: [...], totalItems: ... }
    const items: any[] = Array.isArray(raw) ? raw : (raw.data ?? raw.items ?? []);
    return items.map((f: any) => ({
      id:         f.id,
      flatNumber: f.flatNumber,
      blockName:  f.blockName ?? "",
    }));
  } catch { return []; }
}

// =============================================================================
// Check-In Modal (Guard)
// =============================================================================
interface CheckInModalProps { onClose: () => void; onSuccess: () => void; }

function CheckInModal({ onClose, onSuccess }: CheckInModalProps) {
  const [flats,       setFlats]       = useState<FlatOption[]>([]);
  const [flatsLoading, setFlatsLoading] = useState(true);
  const [flatSearch,  setFlatSearch]  = useState("");
  const [flatFocused, setFlatFocused] = useState(false);
  const [form, setForm] = useState<LogEntryRequest>({
    visitorName: "", visitorPhone: "", purpose: "guest", flatId: "", vehicleNumber: "",
  });
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState<string | null>(null);

  // OTP verification state
  const [showOtpSection, setShowOtpSection] = useState(false);
  const [otpInput,       setOtpInput]       = useState("");
  const [verifying,      setVerifying]      = useState(false);
  const [otpVerified,    setOtpVerified]    = useState(false);
  const [otpError,       setOtpError]       = useState<string | null>(null);

  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchAllFlats().then(list => { setFlats(list); setFlatsLoading(false); });
  }, []);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [onClose]);

  function set<K extends keyof LogEntryRequest>(k: K, v: LogEntryRequest[K]) {
    setForm(f => ({ ...f, [k]: v }));
  }

  const filteredFlats = flatSearch.trim()
    ? flats.filter(f =>
        f.flatNumber.toLowerCase().includes(flatSearch.toLowerCase()) ||
        f.blockName.toLowerCase().includes(flatSearch.toLowerCase()))
    : flats;

  async function handleVerifyOtp() {
    if (!form.visitorPhone.trim()) { setOtpError("Enter phone number first."); return; }
    if (!otpInput.trim())          { setOtpError("Enter the OTP code."); return; }
    setVerifying(true); setOtpError(null);
    const result = await verifyVisitorOtp({ visitorPhone: form.visitorPhone, otp: otpInput });
    setVerifying(false);
    if (!result.success) { setOtpError(result.error); return; }
    if (!result.data.valid) { setOtpError("Invalid or expired OTP."); return; }

    // Auto-fill form from OTP response
    set("visitorName",   result.data.visitorName);
    set("purpose",       result.data.purpose as VisitorPurpose);
    set("preApprovalId", result.data.preApprovalId);

    // Try to match the flat by flat number
    const matched = flats.find(f =>
      f.flatNumber.toLowerCase() === result.data.flatNumber.toLowerCase() ||
      `${f.blockName}-${f.flatNumber}`.toLowerCase() === result.data.flatNumber.toLowerCase()
    );
    if (matched) {
      set("flatId", matched.id);
      setFlatSearch(`${matched.flatNumber} (${matched.blockName})`);
    } else {
      setFlatSearch(result.data.flatNumber);
    }
    setOtpVerified(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.flatId)              { setError("Please select a flat."); return; }
    if (!form.visitorName.trim())  { setError("Visitor name is required."); return; }
    if (!form.visitorPhone.trim()) { setError("Phone number is required."); return; }
    setSaving(true); setError(null);
    const result = await logVisitorEntry(form);
    setSaving(false);
    if (result.success) { onSuccess(); onClose(); }
    else setError(result.error);
  }

  return (
    <div className="v-modal-overlay" ref={overlayRef}
      onClick={e => { if (e.target === overlayRef.current) onClose(); }}
      role="dialog" aria-modal="true">
      <div className="v-modal">
        <div className="v-modal__header">
          <h2 className="v-modal__title">Visitor Check-In</h2>
          <button className="v-modal__close" onClick={onClose} aria-label="Close">×</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="v-modal__body">
            {error && <div className="v-banner v-banner--error">{error}</div>}

            {/* OTP verification section */}
            <div className="v-otp-verify-box">
              {!showOtpSection ? (
                <button type="button" className="v-otp-verify-toggle"
                  onClick={() => setShowOtpSection(true)}>
                  Visitor has an OTP? Tap to verify →
                </button>
              ) : otpVerified ? (
                <div style={{ fontSize: 13, color: "#15803d", display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontWeight: 700 }}>✓</span>
                  OTP verified — form auto-filled
                  <span style={{ color: "#059669", fontSize: 11, marginLeft: 4 }}>
                    (pre-approval linked)
                  </span>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <input
                      type="text"
                      placeholder="Enter 6-digit OTP"
                      maxLength={8}
                      value={otpInput}
                      style={{ flex: 1, height: 36, padding: "0 10px", border: "1px solid #e5e7eb", borderRadius: 7, fontSize: 14, fontFamily: "var(--mono, monospace)", letterSpacing: 3 }}
                      onChange={e => setOtpInput(e.target.value)}
                      onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleVerifyOtp(); } }}
                    />
                    <button type="button" className="v-btn v-btn--outline"
                      style={{ whiteSpace: "nowrap" }}
                      disabled={verifying}
                      onClick={handleVerifyOtp}>
                      {verifying ? <span className="v-spinner" style={{ borderTopColor: "#2563eb", borderColor: "rgba(37,99,235,0.2)" }} /> : "Verify"}
                    </button>
                    <button type="button" className="v-btn v-btn--outline"
                      style={{ padding: "5px 8px", color: "#9ca3af" }}
                      onClick={() => { setShowOtpSection(false); setOtpInput(""); setOtpError(null); }}>
                      ✕
                    </button>
                  </div>
                  {otpError && (
                    <span style={{ fontSize: 12, color: "#dc2626" }}>{otpError}</span>
                  )}
                </div>
              )}
            </div>

            <div className="v-form-row">
              <div className="v-form-field">
                <label htmlFor="ci-name">Visitor Name *</label>
                <input id="ci-name" type="text" placeholder="Full name"
                  value={form.visitorName}
                  onChange={e => set("visitorName", e.target.value)} required />
              </div>
              <div className="v-form-field">
                <label htmlFor="ci-phone">Phone *</label>
                <input id="ci-phone" type="tel" placeholder="10-digit number"
                  value={form.visitorPhone}
                  onChange={e => { set("visitorPhone", e.target.value); setOtpVerified(false); set("preApprovalId", undefined); }} required />
              </div>
            </div>
            <div className="v-form-field" style={{ position: "relative" }}>
              <label htmlFor="ci-flat-search">Visiting Flat *</label>
              <input id="ci-flat-search" type="text"
                placeholder={flatsLoading ? "Loading flats…" : "Click to browse or type to search"}
                disabled={flatsLoading}
                autoComplete="off"
                value={flatSearch}
                onFocus={() => setFlatFocused(true)}
                onBlur={() => setTimeout(() => setFlatFocused(false), 160)}
                onChange={e => { setFlatSearch(e.target.value); set("flatId", ""); }} />
              {flatFocused && (
                <div style={{
                  position: "absolute", left: 0, right: 0, top: "100%",
                  border: "1px solid #e5e7eb", borderRadius: 8, marginTop: 2,
                  maxHeight: 200, overflowY: "auto", background: "#fff",
                  boxShadow: "0 8px 24px rgb(0 0 0 / 0.12)", zIndex: 50,
                }}>
                  {filteredFlats.length === 0 ? (
                    <div style={{ padding: "10px 14px", fontSize: 13, color: "#9ca3af" }}>
                      {flatSearch ? "No flats match your search." : "No flats available."}
                    </div>
                  ) : (
                    filteredFlats.slice(0, 15).map(f => (
                      <button key={f.id} type="button"
                        style={{
                          display: "flex", alignItems: "center", gap: 10,
                          width: "100%", padding: "9px 14px",
                          textAlign: "left", border: "none", cursor: "pointer", fontSize: "13px",
                          background: form.flatId === f.id ? "#eff6ff" : "transparent",
                          borderBottom: "1px solid #f3f4f6",
                        }}
                        onMouseDown={() => { set("flatId", f.id); setFlatSearch(`${f.flatNumber} (${f.blockName})`); }}>
                        <span style={{
                          fontWeight: 700, fontFamily: "var(--mono, monospace)",
                          fontSize: 13, color: "#111827", minWidth: 60,
                        }}>
                          {f.flatNumber}
                        </span>
                        <span style={{ fontSize: 12, color: "#6b7280" }}>{f.blockName}</span>
                        {form.flatId === f.id && (
                          <span style={{ marginLeft: "auto", color: "#2563eb", fontSize: 12 }}>✓</span>
                        )}
                      </button>
                    ))
                  )}
                </div>
              )}
              {form.flatId && !flatFocused && (
                <span style={{ fontSize: "11px", color: "#059669", marginTop: 2 }}>✓ Flat selected</span>
              )}
            </div>
            <div className="v-form-row">
              <div className="v-form-field">
                <label htmlFor="ci-purpose">Purpose *</label>
                <select id="ci-purpose" value={form.purpose}
                  onChange={e => set("purpose", e.target.value as VisitorPurpose)}>
                  <option value="guest">Guest</option>
                  <option value="delivery">Delivery</option>
                  <option value="service">Service / Maintenance</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="v-form-field">
                <label htmlFor="ci-company">Company (optional)</label>
                <input id="ci-company" type="text" placeholder="Swiggy, Plumber Co…"
                  value={form.visitorCompany ?? ""}
                  onChange={e => set("visitorCompany", e.target.value || undefined)} />
              </div>
            </div>
            <div className="v-form-field">
              <label htmlFor="ci-vehicle">Vehicle Number (optional)</label>
              <input id="ci-vehicle" type="text" placeholder="TN 01 AB 1234"
                value={form.vehicleNumber ?? ""}
                onChange={e => set("vehicleNumber", e.target.value || undefined)} />
            </div>
          </div>
          <div className="v-modal__footer">
            <button type="button" className="v-btn v-btn--outline" onClick={onClose}>Cancel</button>
            <button type="submit" className="v-btn v-btn--primary" disabled={saving}>
              {saving ? <><span className="v-spinner" /> Saving…</> : "Check In"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// =============================================================================
// Pre-Approve Modal (Resident / Tenant / Admin on-behalf)
// =============================================================================
interface PreApproveModalProps {
  onClose:     () => void;
  onSuccess:   (otp: string) => void;
  isOnBehalf?: boolean;
}

function PreApproveModal({ onClose, onSuccess, isOnBehalf = false }: PreApproveModalProps) {
  const [flats,        setFlats]        = useState<FlatOption[]>([]);
  const [flatsLoading, setFlatsLoading] = useState(false);
  const [flatSearch,   setFlatSearch]   = useState("");
  const [flatFocused,  setFlatFocused]  = useState(false);
  const [flatId,       setFlatId]       = useState("");
  const [form, setForm] = useState<CreatePreApprovalRequest>({
    visitorName:  "",
    visitorPhone: "",
    purpose:      "guest",
    expectedDate: new Date().toISOString().slice(0, 10),
  });
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState<string | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOnBehalf) return;
    setFlatsLoading(true);
    fetchAllFlats().then(list => { setFlats(list); setFlatsLoading(false); });
  }, [isOnBehalf]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [onClose]);

  const filteredFlats = flatSearch.trim()
    ? flats.filter(f =>
        f.flatNumber.toLowerCase().includes(flatSearch.toLowerCase()) ||
        f.blockName.toLowerCase().includes(flatSearch.toLowerCase()))
    : flats;

  function setField<K extends keyof CreatePreApprovalRequest>(k: K, v: CreatePreApprovalRequest[K]) {
    setForm(f => ({ ...f, [k]: v }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.visitorName.trim())  { setError("Visitor name is required."); return; }
    if (!form.visitorPhone.trim()) { setError("Phone number is required."); return; }
    if (!form.expectedDate)        { setError("Expected date is required."); return; }
    if (isOnBehalf && !flatId)     { setError("Please select a flat."); return; }
    setSaving(true); setError(null);

    const result = isOnBehalf
      ? await createPreApprovalOnBehalf({ ...form, flatId })
      : await createPreApproval(form);

    setSaving(false);
    if (result.success) onSuccess(result.data.otpCode ?? "N/A");
    else setError(result.error);
  }

  return (
    <div className="v-modal-overlay" ref={overlayRef}
      onClick={e => { if (e.target === overlayRef.current) onClose(); }}
      role="dialog" aria-modal="true">
      <div className="v-modal">
        <div className="v-modal__header">
          <h2 className="v-modal__title">
            {isOnBehalf ? "Book Visitor on Behalf" : "Pre-Approve Visitor"}
          </h2>
          <button className="v-modal__close" onClick={onClose} aria-label="Close">×</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="v-modal__body">
            {error && <div className="v-banner v-banner--error">{error}</div>}

            {isOnBehalf && (
              <div className="v-form-field" style={{ position: "relative" }}>
                <label>Resident's Flat *</label>
                <input type="text"
                  placeholder={flatsLoading ? "Loading flats…" : "Click to browse or type to search"}
                  disabled={flatsLoading}
                  autoComplete="off"
                  value={flatSearch}
                  onFocus={() => setFlatFocused(true)}
                  onBlur={() => setTimeout(() => setFlatFocused(false), 160)}
                  onChange={e => { setFlatSearch(e.target.value); setFlatId(""); }} />
                {flatFocused && (
                  <div style={{
                    position: "absolute", left: 0, right: 0, top: "100%",
                    border: "1px solid #e5e7eb", borderRadius: 8, marginTop: 2,
                    maxHeight: 200, overflowY: "auto", background: "#fff",
                    boxShadow: "0 8px 24px rgb(0 0 0 / 0.12)", zIndex: 50,
                  }}>
                    {filteredFlats.length === 0 ? (
                      <div style={{ padding: "10px 14px", fontSize: 13, color: "#9ca3af" }}>
                        {flatSearch ? "No flats match your search." : "No flats available."}
                      </div>
                    ) : (
                      filteredFlats.slice(0, 15).map(f => (
                        <button key={f.id} type="button"
                          style={{
                            display: "flex", alignItems: "center", gap: 10,
                            width: "100%", padding: "9px 14px",
                            textAlign: "left", border: "none", cursor: "pointer", fontSize: "13px",
                            background: flatId === f.id ? "#eff6ff" : "transparent",
                            borderBottom: "1px solid #f3f4f6",
                          }}
                          onMouseDown={() => { setFlatId(f.id); setFlatSearch(`${f.flatNumber} (${f.blockName})`); }}>
                          <span style={{
                            fontWeight: 700, fontFamily: "var(--mono, monospace)",
                            fontSize: 13, color: "#111827", minWidth: 60,
                          }}>
                            {f.flatNumber}
                          </span>
                          <span style={{ fontSize: 12, color: "#6b7280" }}>{f.blockName}</span>
                          {flatId === f.id && (
                            <span style={{ marginLeft: "auto", color: "#2563eb", fontSize: 12 }}>✓</span>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                )}
                {flatId && !flatFocused && (
                  <span style={{ fontSize: "11px", color: "#059669", marginTop: 2 }}>✓ Flat selected</span>
                )}
              </div>
            )}

            <div className="v-form-row">
              <div className="v-form-field">
                <label>Visitor Name *</label>
                <input type="text" placeholder="Full name"
                  value={form.visitorName}
                  onChange={e => setField("visitorName", e.target.value)} required />
              </div>
              <div className="v-form-field">
                <label>Phone *</label>
                <input type="tel" placeholder="10-digit number"
                  value={form.visitorPhone}
                  onChange={e => setField("visitorPhone", e.target.value)} required />
              </div>
            </div>

            <div className="v-form-row">
              <div className="v-form-field">
                <label>Expected Date *</label>
                <input type="date"
                  value={form.expectedDate}
                  min={new Date().toISOString().slice(0, 10)}
                  onChange={e => setField("expectedDate", e.target.value)} required />
              </div>
              <div className="v-form-field">
                <label>Purpose</label>
                <select value={form.purpose}
                  onChange={e => setField("purpose", e.target.value)}>
                  <option value="guest">Guest</option>
                  <option value="delivery">Delivery</option>
                  <option value="service">Service / Maintenance</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <div className="v-form-row">
              <div className="v-form-field">
                <label>From Time (optional)</label>
                <input type="time"
                  value={form.expectedFrom ?? ""}
                  onChange={e => setField("expectedFrom", e.target.value || undefined)} />
              </div>
              <div className="v-form-field">
                <label>To Time (optional)</label>
                <input type="time"
                  value={form.expectedTo ?? ""}
                  onChange={e => setField("expectedTo", e.target.value || undefined)} />
              </div>
            </div>
          </div>
          <div className="v-modal__footer">
            <button type="button" className="v-btn v-btn--outline" onClick={onClose}>Cancel</button>
            <button type="submit" className="v-btn v-btn--primary" disabled={saving}>
              {saving ? <><span className="v-spinner" /> Generating…</> : "Generate Pass"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// =============================================================================
// OTP Display Modal (shown after pre-approval is created)
// =============================================================================
function OtpDisplayModal({ otp, onClose }: { otp: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);

  function copyOtp() {
    navigator.clipboard.writeText(otp).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div className="v-modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="v-modal v-modal--narrow" onClick={e => e.stopPropagation()}>
        <div className="v-modal__header">
          <h2 className="v-modal__title">Pass Created</h2>
          <button className="v-modal__close" onClick={onClose}>×</button>
        </div>
        <div className="v-modal__body" style={{ alignItems: "center", textAlign: "center", gap: 20 }}>
          <p style={{ fontSize: 14, color: "#6b7280", margin: 0 }}>
            Share this OTP with your visitor. They'll present it at the gate.
          </p>
          <div className="v-otp-display">{otp}</div>
          <button className="v-btn v-btn--outline" style={{ width: "100%" }} onClick={copyOtp}>
            {copied ? "✓ Copied!" : "Copy OTP"}
          </button>
        </div>
        <div className="v-modal__footer" style={{ justifyContent: "center" }}>
          <button className="v-btn v-btn--primary" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// Pre-Approvals Panel
// =============================================================================
interface PreApprovalsPanelProps {
  items:        PreApproval[];
  loading:      boolean;
  onCancel:     (id: string) => void;
  cancelling:   string | null;
  onNewBooking: () => void;
  canBook:      boolean;
}

function paStatus(pa: PreApproval): { label: string; style: React.CSSProperties } {
  if (pa.isCancelled)
    return { label: "Cancelled", style: { background: "#fee2e2", color: "#dc2626", border: "1px solid #fca5a5" } };
  if (pa.isUsed)
    return { label: "Used", style: { background: "#dcfce7", color: "#15803d", border: "1px solid #86efac" } };
  if (new Date(pa.expectedDate) < new Date(new Date().toDateString()))
    return { label: "Expired", style: { background: "#f3f4f6", color: "#6b7280", border: "1px solid #e5e7eb" } };
  return { label: "Active", style: { background: "#eff6ff", color: "#2563eb", border: "1px solid #bfdbfe" } };
}

function PreApprovalsPanel({
  items, loading, onCancel, cancelling, onNewBooking, canBook,
}: PreApprovalsPanelProps) {
  if (loading) {
    return (
      <div style={{ padding: "20px 16px" }}>
        {[1, 2, 3].map(i => (
          <div key={i} className="v-skel" style={{ height: 90, marginBottom: 12 }} />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="visitor-empty">
        <div className="visitor-empty__icon">🔐</div>
        <p className="visitor-empty__title">No pre-approvals yet</p>
        <p className="visitor-empty__sub">
          Generate a pass for your visitor and share the OTP — they'll use it at the gate.
        </p>
        {canBook && (
          <button className="v-btn v-btn--primary" style={{ marginTop: 14 }} onClick={onNewBooking}>
            + Pre-Approve Visitor
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="v-preapprovals-list">
      {items.map(pa => {
        const { label, style } = paStatus(pa);
        const isActive = label === "Active";

        return (
          <div key={pa.id} className={`v-pa-card${isActive ? " v-pa-card--active" : ""}`}>
            <div className="v-pa-card__top">
              <div>
                <div className="v-pa-card__name">{pa.visitorName}</div>
                <div className="v-pa-card__phone">{pa.visitorPhone}</div>
              </div>
              <span className="v-status" style={style}>{label}</span>
            </div>

            <div className="v-pa-card__meta">
              <span>📅 {fmtFullDate(pa.expectedDate)}</span>
              {(pa.expectedFrom || pa.expectedTo) && (
                <span>🕐 {pa.expectedFrom?.slice(0, 5) ?? "—"} – {pa.expectedTo?.slice(0, 5) ?? "—"}</span>
              )}
              <span style={{ textTransform: "capitalize" }}>🎯 {pa.purpose}</span>
              {pa.flatNumber && <span>🏠 {pa.flatNumber}</span>}
            </div>

            {pa.otpCode && isActive && (
              <div className="v-otp-row">
                <span className="v-otp-label">OTP</span>
                <span className="v-otp-code">{pa.otpCode}</span>
                <button
                  className="v-btn v-btn--outline"
                  style={{ fontSize: 11, padding: "3px 10px", marginLeft: "auto" }}
                  onClick={() => navigator.clipboard.writeText(pa.otpCode!)}
                >
                  Copy
                </button>
              </div>
            )}

            {isActive && (
              <div style={{ marginTop: 10, display: "flex", justifyContent: "flex-end" }}>
                <button
                  className="v-btn v-btn--danger"
                  style={{ fontSize: 12, padding: "4px 12px" }}
                  disabled={cancelling === pa.id}
                  onClick={() => onCancel(pa.id)}
                >
                  {cancelling === pa.id ? "Cancelling…" : "Cancel Pass"}
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// =============================================================================
// Analytics Bar
// =============================================================================
function AnalyticsBar({ data }: { data: VisitorAnalytics }) {
  return (
    <div className="visitor-stats">
      <div className="vstat vstat--total">
        <div className="vstat__value">{data.totalToday}</div>
        <div className="vstat__label">Today</div>
      </div>
      <div className="vstat vstat--inside">
        <div className="vstat__value">{data.currentlyInside}</div>
        <div className="vstat__label">Inside Now</div>
      </div>
      <div className="vstat vstat--waiting">
        <div className="vstat__value">{data.waitingApproval}</div>
        <div className="vstat__label">Waiting</div>
      </div>
      <div className="vstat vstat--week">
        <div className="vstat__value">{data.totalThisWeek}</div>
        <div className="vstat__label">This Week</div>
      </div>
    </div>
  );
}

// =============================================================================
// Main Page
// =============================================================================
export default function VisitorsPage({ currentUser, currentFlat }: Props) {
  const isGuard        = GUARD_ROLES.has(currentUser.role);
  const isAdmin        = ADMIN_ROLES.has(currentUser.role);
  const isResident     = RESIDENT_ROLES.has(currentUser.role);
  const canBook        = BOOKING_ROLES.has(currentUser.role);
  const canBookOnBehalf = ADMIN_BOOKING.has(currentUser.role);

  // ── Visitor log state
  const [visitors,    setVisitors]    = useState<Visitor[]>([]);
  const [pagination,  setPagination]  = useState<Omit<VisitorListResponse, "data">>({
    totalItems: 0, totalPages: 1, page: 1, pageSize: 20,
  });
  const [analytics,   setAnalytics]   = useState<VisitorAnalytics | null>(null);
  const [loading,     setLoading]     = useState(true);
  const [apiError,    setApiError]    = useState<string | null>(null);
  const [checkingOut, setCheckingOut] = useState<string | null>(null);
  const [actioning,   setActioning]   = useState<string | null>(null);
  const [page,        setPage]        = useState(1);
  const [refreshKey,  setRefreshKey]  = useState(0);   // increment to re-fetch visitor logs

  // ── Pre-approval state
  const [preApprovals,  setPreApprovals]  = useState<PreApproval[]>([]);
  const [loadingPA,     setLoadingPA]     = useState(false);
  const [cancellingId,  setCancellingId]  = useState<string | null>(null);
  const [refreshPAKey,  setRefreshPAKey]  = useState(0); // increment to re-fetch pre-approvals

  // ── UI state
  const [activeTab,        setActiveTab]        = useState<Tab>("all");
  const [flash,            setFlash]            = useState<string | null>(null);
  const [showCheckIn,      setShowCheckIn]      = useState(false);
  const [showPreApprove,   setShowPreApprove]   = useState(false);
  const [showBookOnBehalf, setShowBookOnBehalf] = useState(false);
  const [newOtp,           setNewOtp]           = useState<string | null>(null);

  // ── Flash auto-dismiss
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 3500);
    return () => clearTimeout(t);
  }, [flash]);

  // ── Load visitor logs (non-preapprovals tabs)
  useEffect(() => {
    if (activeTab === "preapprovals") return;
    let alive = true;

    async function load() {
      setLoading(true); setApiError(null);

      let visitorResult;
      if (activeTab === "inside" && isResident) {
        const r = await getVisitorsInsideMyFlat();
        visitorResult = r.success
          ? { success: true as const, data: { data: r.data, totalItems: r.data.length, totalPages: 1, page: 1, pageSize: r.data.length } }
          : r;
      } else if (isResident) {
        visitorResult = await getMyVisitorLogs(page, 20);
      } else {
        const statusFilter =
          activeTab === "inside"  ? "inside"           :
          activeTab === "waiting" ? "waiting_approval" : undefined;
        const purposeFilter =
          activeTab === "delivery" ? "delivery" :
          activeTab === "service"  ? "service"  : undefined;
        visitorResult = await getAllVisitorLogs({ status: statusFilter, purpose: purposeFilter, page, pageSize: 20 });
      }

      const analyticsResult = (isAdmin || isGuard) ? await getVisitorAnalytics() : null;

      if (!alive) return;
      setLoading(false);

      if (visitorResult.success) {
        setVisitors(visitorResult.data.data);
        setPagination({
          totalItems: visitorResult.data.totalItems,
          totalPages: visitorResult.data.totalPages,
          page:       visitorResult.data.page,
          pageSize:   visitorResult.data.pageSize,
        });
      } else {
        setApiError(visitorResult.error);
        setVisitors([]);
      }

      if (analyticsResult?.success) setAnalytics(analyticsResult.data);
    }

    load();
    return () => { alive = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, page, refreshKey]);

  // ── Load pre-approvals (preapprovals tab)
  useEffect(() => {
    if (activeTab !== "preapprovals") return;
    let alive = true;
    setLoadingPA(true);
    getMyPreApprovals(true).then(result => {
      if (!alive) return;
      setLoadingPA(false);
      if (result.success) setPreApprovals(result.data);
    });
    return () => { alive = false; };
  }, [activeTab, refreshPAKey]);

  // ── Check Out
  async function handleCheckOut(id: string) {
    setCheckingOut(id);
    const result = await logVisitorExit(id);
    setCheckingOut(null);
    if (result.success) { setFlash("Visitor checked out."); setRefreshKey(k => k + 1); }
    else setApiError(result.error);
  }

  // ── Approve / Reject at Gate
  async function handleApprove(id: string) {
    setActioning(id);
    const result = await approveVisitorAtGate(id);
    setActioning(null);
    if (result.success) { setFlash("Visitor approved."); setRefreshKey(k => k + 1); }
    else setApiError(result.error);
  }

  async function handleReject(id: string) {
    if (!window.confirm("Reject this visitor?")) return;
    setActioning(id);
    const result = await rejectVisitorAtGate(id);
    setActioning(null);
    if (result.success) { setFlash("Visitor rejected."); setRefreshKey(k => k + 1); }
    else setApiError(result.error);
  }

  // ── Cancel Pre-Approval
  async function handleCancelPA(id: string) {
    if (!window.confirm("Cancel this pre-approval? The visitor will no longer be able to use this pass.")) return;
    setCancellingId(id);
    const result = await cancelPreApproval(id);
    setCancellingId(null);
    if (result.success) {
      setFlash("Pre-approval cancelled.");
      setRefreshPAKey(k => k + 1);
    }
  }

  // ── After pre-approve success: always switch to Pre-Approvals tab and refresh
  function handlePreApproveSuccess(otp: string) {
    setShowPreApprove(false);
    setShowBookOnBehalf(false);
    setNewOtp(otp);
    setActiveTab("preapprovals");
    setRefreshPAKey(k => k + 1);
  }

  // ── Tabs
  const tabs: { key: Tab; label: string }[] = [
    { key: "all",          label: "All"           },
    { key: "inside",       label: "Inside Now"    },
    { key: "waiting",      label: "Waiting"       },
    { key: "delivery",     label: "Deliveries"    },
    { key: "service",      label: "Service"       },
    ...(canBook ? [{ key: "preapprovals" as Tab, label: "Pre-Approvals" }] : []),
  ];

  return (
    <div className="visitors-page">

      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <div className="visitors-header">
        <div>
          <h1>Visitor Management</h1>
          <p>
            {isAdmin    ? "Track all visitors, deliveries and gate activity." :
             isResident ? "Visitors logged for your flat." :
             "Gate entry / exit log."}
          </p>
        </div>
        <div className="visitors-header__actions">
          {isGuard && (
            <button className="v-btn v-btn--outline" onClick={() => setShowCheckIn(true)}>
              + Check In
            </button>
          )}
          {canBook && !canBookOnBehalf && (
            <button className="v-btn v-btn--primary" onClick={() => setShowPreApprove(true)}>
              + Pre-Approve Visitor
            </button>
          )}
          {canBookOnBehalf && (
            <>
              <button className="v-btn v-btn--outline" onClick={() => setShowPreApprove(true)}>
                + Pre-Approve
              </button>
              <button className="v-btn v-btn--primary" onClick={() => setShowBookOnBehalf(true)}>
                + Book on Behalf
              </button>
            </>
          )}
        </div>
      </div>

      {/* ── Analytics bar ───────────────────────────────────────────────────── */}
      {analytics && <AnalyticsBar data={analytics} />}

      {/* ── Flash ───────────────────────────────────────────────────────────── */}
      {flash && <div className="v-banner v-banner--success">✓ {flash}</div>}

      {/* ── Error ───────────────────────────────────────────────────────────── */}
      {apiError && activeTab !== "preapprovals" && (
        <div className="v-banner v-banner--warn"
          style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span>⚠️</span>
          <span style={{ flex: 1 }}>Could not load visitors — <em>{apiError}</em></span>
          <button className="v-btn v-btn--outline" style={{ fontSize: 12, padding: "4px 10px" }}
            onClick={() => setRefreshKey(k => k + 1)}>
            Retry
          </button>
        </div>
      )}

      {/* ── Tabs ────────────────────────────────────────────────────────────── */}
      <div className="visitor-tabs">
        {tabs.map(t => (
          <button
            key={t.key}
            className={`visitor-tab${activeTab === t.key ? " active" : ""}`}
            onClick={() => { setActiveTab(t.key); setPage(1); }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Pre-Approvals Panel ─────────────────────────────────────────────── */}
      {activeTab === "preapprovals" ? (
        <div className="visitor-table-wrap">
          <PreApprovalsPanel
            items={preApprovals}
            loading={loadingPA}
            onCancel={handleCancelPA}
            cancelling={cancellingId}
            onNewBooking={() => setShowPreApprove(true)}
            canBook={canBook}
          />
        </div>
      ) : (
        <>
          {/* ── Visitor Log Table ──────────────────────────────────────────── */}
          <div className="visitor-table-wrap">
            {loading ? (
              <div style={{ padding: "20px 16px" }}>
                {[1, 2, 3, 4, 5].map(i => (
                  <div key={i} className="v-skel" style={{ height: 38, marginBottom: 8 }} />
                ))}
              </div>
            ) : visitors.length === 0 ? (
              <div className="visitor-empty">
                <div className="visitor-empty__icon">🧑‍💼</div>
                <p className="visitor-empty__title">No visitors found</p>
                <p className="visitor-empty__sub">
                  {activeTab === "inside"   ? "No visitors inside right now." :
                   activeTab === "waiting"  ? "No visitors waiting for approval." :
                   activeTab === "delivery" ? "No deliveries logged." :
                   activeTab === "service"  ? "No service visits logged." :
                   "No visitor logs available."}
                </p>
              </div>
            ) : (
              <table className="visitor-table">
                <thead>
                  <tr>
                    <th>Visitor</th>
                    <th>Purpose</th>
                    {(isAdmin || isGuard) && <th>Flat</th>}
                    <th>Check In</th>
                    <th>Check Out</th>
                    <th>Status</th>
                    {(isGuard || isResident) && <th>Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {visitors.map(v => (
                    <tr key={v.id}>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: "13px" }}>{v.visitorName}</div>
                        <div style={{ fontSize: "11px", color: "#6b7280" }}>{v.visitorPhone}</div>
                        {v.approvalType && (
                          <span className="v-qr-badge">{v.approvalType.replace(/_/g, " ")}</span>
                        )}
                      </td>
                      <td style={{ color: "#6b7280", fontSize: "13px", textTransform: "capitalize" }}>
                        {v.purpose}
                        {v.visitorCompany && <div style={{ fontSize: "11px" }}>{v.visitorCompany}</div>}
                      </td>
                      {(isAdmin || isGuard) && (
                        <td>
                          <span style={{ fontWeight: 600, fontFamily: "var(--mono, monospace)", fontSize: "12px" }}>
                            {v.flatNumber}
                          </span>
                          <div style={{ fontSize: "11px", color: "#6b7280" }}>{v.blockName}</div>
                        </td>
                      )}
                      <td>
                        <span className="v-time">{fmtTime(v.checkedInAt)}</span>
                        <div style={{ fontSize: "11px", color: "#6b7280" }}>{fmtDate(v.checkedInAt)}</div>
                      </td>
                      <td>
                        <span className="v-time">{fmtTime(v.checkedOutAt)}</span>
                      </td>
                      <td>
                        <span className="v-status" style={{
                          background: `${STATUS_COLOR[v.status] ?? "#6b7280"}18`,
                          color: STATUS_COLOR[v.status] ?? "#6b7280",
                          border: `1px solid ${STATUS_COLOR[v.status] ?? "#6b7280"}40`,
                        }}>
                          {STATUS_LABEL[v.status] ?? v.status}
                        </span>
                      </td>
                      {(isGuard || isResident) && (
                        <td>
                          {v.status === "inside" && isGuard && (
                            <button className="v-btn v-btn--outline"
                              style={{ fontSize: 12, padding: "4px 10px" }}
                              disabled={checkingOut === v.id}
                              onClick={() => handleCheckOut(v.id)}>
                              {checkingOut === v.id
                                ? <span className="v-spinner" style={{ borderTopColor: "#2563eb", borderColor: "rgba(37,99,235,0.2)" }} />
                                : "Check Out"}
                            </button>
                          )}
                          {v.status === "waiting_approval" && isResident && (
                            <div style={{ display: "flex", gap: 4 }}>
                              <button className="v-btn v-btn--primary"
                                style={{ fontSize: 11, padding: "3px 8px" }}
                                disabled={actioning === v.id}
                                onClick={() => handleApprove(v.id)}>
                                Approve
                              </button>
                              <button className="v-btn v-btn--danger"
                                style={{ fontSize: 11, padding: "3px 8px" }}
                                disabled={actioning === v.id}
                                onClick={() => handleReject(v.id)}>
                                Reject
                              </button>
                            </div>
                          )}
                          {v.status !== "inside" && v.status !== "waiting_approval" && (
                            <span style={{ color: "#9ca3af", fontSize: 12 }}>—</span>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* ── Pagination ─────────────────────────────────────────────────── */}
          {pagination.totalPages > 1 && (
            <div style={{ display: "flex", justifyContent: "center", gap: 6, marginTop: 16 }}>
              <button className="v-btn v-btn--outline" style={{ padding: "4px 12px" }}
                disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
                ‹ Prev
              </button>
              <span style={{ alignSelf: "center", fontSize: "13px", color: "#6b7280" }}>
                Page {page} of {pagination.totalPages}
              </span>
              <button className="v-btn v-btn--outline" style={{ padding: "4px 12px" }}
                disabled={page >= pagination.totalPages} onClick={() => setPage(p => p + 1)}>
                Next ›
              </button>
            </div>
          )}
        </>
      )}

      {/* ── Modals ──────────────────────────────────────────────────────────── */}
      {showCheckIn && (
        <CheckInModal
          onClose={() => setShowCheckIn(false)}
          onSuccess={() => { setRefreshKey(k => k + 1); setFlash("Visitor checked in."); }}
        />
      )}
      {(showPreApprove || showBookOnBehalf) && (
        <PreApproveModal
          isOnBehalf={showBookOnBehalf}
          onClose={() => { setShowPreApprove(false); setShowBookOnBehalf(false); }}
          onSuccess={handlePreApproveSuccess}
        />
      )}
      {newOtp && (
        <OtpDisplayModal otp={newOtp} onClose={() => setNewOtp(null)} />
      )}
    </div>
  );
}
