// =============================================================================
// FacilitiesPage.tsx — Module 7: Facility Booking
//
// Role-based access (per Complete API List):
// ┌──────────────────────────────────────────────────────────────────┐
// │  Action                    │ SA │ PR │ SE │ TR│CM│ RE│ TE│ GU  │
// ├────────────────────────────┼────┼────┼────┼───┼──┼───┼───┼─────┤
// │  View facilities           │ ✓  │ ✓  │ ✓  │ ✓ │✓ │ ✓ │ ✓ │ ✓  │
// │  Book a slot               │ ✓  │ ✓  │ ✓  │ ✓ │  │ ✓ │ ✓ │    │
// │  View own bookings         │ ✓  │ ✓  │ ✓  │ ✓ │✓ │ ✓ │ ✓ │ ✓  │
// │  View all bookings         │ ✓  │ ✓  │ ✓  │   │  │   │   │    │
// │  Approve / Reject booking  │ ✓  │ ✓  │ ✓  │   │  │   │   │    │
// │  Create / Edit facility    │ ✓  │ ✓  │ ✓  │   │  │   │   │    │
// │  Enable / Disable facility │ ✓  │ ✓  │ ✓  │   │  │   │   │    │
// └──────────────────────────────────────────────────────────────────┘
// =============================================================================

import { useEffect, useRef, useState } from "react";
import {
  getFacilities, createFacility, updateFacility, toggleFacility,
  getBookings, createBooking, approveBooking, cancelBooking,
} from "../../services/facilitiesService";
import type {
  Facility, Booking, CreateBookingRequest, ApproveBookingRequest,
} from "../../types/facilities";
import type { AuthUser } from "../../types/auth";
import "./facilities.css";

interface Props { currentUser: AuthUser; }

// ── Role constants ────────────────────────────────────────────────────────────
const CAN_MANAGE   = new Set(["superadmin", "president", "secretary"]);
const CAN_BOOK     = new Set(["superadmin", "president", "secretary", "treasurer", "resident", "tenant"]);

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmtTime(t: string) {
  // "HH:mm:ss" or "HH:mm" → "h:mm AM/PM"
  const [hStr, mStr] = t.split(":");
  const h = parseInt(hStr, 10);
  const m = mStr ?? "00";
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12}:${m} ${suffix}`;
}

function fmtDate(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric",
  });
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

// ── Blank facility form ───────────────────────────────────────────────────────
type FacilityForm = Omit<Facility, "id">;

function blankFacilityForm(): FacilityForm {
  return {
    name: "", description: "", capacity: 10,
    bookingFee: 0, availableFrom: "06:00", availableTo: "22:00",
  };
}

// =============================================================================
// Sub-component: Facility Form Modal (create / edit)
// =============================================================================
interface FacilityModalProps {
  mode:    "create" | "edit";
  initial: FacilityForm;
  onClose: () => void;
  onSave:  (payload: FacilityForm) => Promise<{ success: boolean; error?: string }>;
}

function FacilityModal({ mode, initial, onClose, onSave }: FacilityModalProps) {
  const [form,   setForm]   = useState<FacilityForm>(initial);
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState<string | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [onClose]);

  function set<K extends keyof FacilityForm>(k: K, v: FacilityForm[K]) {
    setForm(f => ({ ...f, [k]: v }));
  }

  async function handleSubmit(e: { preventDefault(): void }) {
    e.preventDefault();
    if (!form.name.trim())    { setError("Facility name is required."); return; }
    if (form.capacity < 1)    { setError("Capacity must be at least 1."); return; }
    if (form.bookingFee < 0)  { setError("Booking fee cannot be negative."); return; }
    setSaving(true); setError(null);
    const result = await onSave(form);
    setSaving(false);
    if (result.success) { onClose(); }
    else { setError(result.error ?? "Failed to save."); }
  }

  return (
    <div
      className="fac-modal-overlay"
      ref={overlayRef}
      onClick={e => { if (e.target === overlayRef.current) onClose(); }}
      role="dialog" aria-modal="true"
    >
      <div className="fac-modal">
        <div className="fac-modal__header">
          <h2 className="fac-modal__title">
            {mode === "create" ? "Add Facility" : "Edit Facility"}
          </h2>
          <button className="fac-modal__close" onClick={onClose} aria-label="Close">×</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="fac-modal__body">
            {error && <div className="fac-banner fac-banner--error">{error}</div>}

            <div className="fac-field">
              <label htmlFor="fm-name">Name *</label>
              <input id="fm-name" type="text" placeholder="e.g. Swimming Pool"
                value={form.name} onChange={e => set("name", e.target.value)} required />
            </div>

            <div className="fac-field">
              <label htmlFor="fm-desc">Description</label>
              <textarea id="fm-desc" rows={3} placeholder="Brief description…"
                value={form.description} onChange={e => set("description", e.target.value)} />
            </div>

            <div className="fac-field-row">
              <div className="fac-field">
                <label htmlFor="fm-cap">Capacity (persons)</label>
                <input id="fm-cap" type="number" min={1}
                  value={form.capacity}
                  onChange={e => set("capacity", parseInt(e.target.value, 10) || 1)} />
              </div>
              <div className="fac-field">
                <label htmlFor="fm-fee">Booking Fee (₹)</label>
                <input id="fm-fee" type="number" min={0} step={50}
                  value={form.bookingFee}
                  onChange={e => set("bookingFee", parseFloat(e.target.value) || 0)} />
              </div>
            </div>

            <div className="fac-field-row">
              <div className="fac-field">
                <label htmlFor="fm-from">Available From</label>
                <input id="fm-from" type="time"
                  value={form.availableFrom}
                  onChange={e => set("availableFrom", e.target.value)} />
              </div>
              <div className="fac-field">
                <label htmlFor="fm-to">Available To</label>
                <input id="fm-to" type="time"
                  value={form.availableTo}
                  onChange={e => set("availableTo", e.target.value)} />
              </div>
            </div>
          </div>

          <div className="fac-modal__footer">
            <button type="button" className="fac-btn fac-btn--outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="fac-btn fac-btn--primary" disabled={saving}>
              {saving
                ? <><span className="fac-spinner" /> Saving…</>
                : mode === "create" ? "Add Facility" : "Save Changes"
              }
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// =============================================================================
// Sub-component: Booking Form Modal
// =============================================================================
interface BookingModalProps {
  facility: Facility;
  onClose:  () => void;
  onBook:   (payload: CreateBookingRequest) => Promise<{ success: boolean; error?: string }>;
}

function BookingModal({ facility, onClose, onBook }: BookingModalProps) {
  const [form,   setForm]   = useState<CreateBookingRequest>({
    facilityId:  facility.id,
    bookingDate: today(),
    startTime:   facility.availableFrom,
    endTime:     facility.availableTo,
    notes:       "",
  });
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState<string | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [onClose]);

  async function handleSubmit(e: { preventDefault(): void }) {
    e.preventDefault();
    if (!form.bookingDate) { setError("Please select a date."); return; }
    if (!form.startTime)   { setError("Please enter start time."); return; }
    if (!form.endTime)     { setError("Please enter end time."); return; }
    if (form.startTime >= form.endTime) { setError("End time must be after start time."); return; }

    setSaving(true); setError(null);
    const result = await onBook({
      ...form,
      notes: form.notes?.trim() || undefined,
    });
    setSaving(false);
    if (result.success) { onClose(); }
    else { setError(result.error ?? "Booking failed."); }
  }

  return (
    <div
      className="fac-modal-overlay"
      ref={overlayRef}
      onClick={e => { if (e.target === overlayRef.current) onClose(); }}
      role="dialog" aria-modal="true"
    >
      <div className="fac-modal">
        <div className="fac-modal__header">
          <h2 className="fac-modal__title">Book {facility.name}</h2>
          <button className="fac-modal__close" onClick={onClose} aria-label="Close">×</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="fac-modal__body">
            {error && <div className="fac-banner fac-banner--error">{error}</div>}

            {/* Facility info summary */}
            <div style={{ background: "#f9fafb", borderRadius: 8, padding: "10px 14px", fontSize: ".85rem", color: "#374151" }}>
              <div>⏰ Available: <strong>{fmtTime(facility.availableFrom)} – {fmtTime(facility.availableTo)}</strong></div>
              <div style={{ marginTop: 4 }}>
                💰 Fee: <strong>{facility.bookingFee === 0 ? "Free" : `₹${facility.bookingFee}`}</strong>
                &nbsp;&nbsp;👥 Capacity: <strong>{facility.capacity}</strong>
              </div>
            </div>

            <div className="fac-field">
              <label htmlFor="bm-date">Booking Date *</label>
              <input id="bm-date" type="date"
                value={form.bookingDate}
                min={today()}
                onChange={e => setForm(f => ({ ...f, bookingDate: e.target.value }))}
                required />
            </div>

            <div className="fac-field-row">
              <div className="fac-field">
                <label htmlFor="bm-from">Start Time *</label>
                <input id="bm-from" type="time"
                  value={form.startTime}
                  min={facility.availableFrom}
                  max={facility.availableTo}
                  onChange={e => setForm(f => ({ ...f, startTime: e.target.value }))}
                  required />
              </div>
              <div className="fac-field">
                <label htmlFor="bm-to">End Time *</label>
                <input id="bm-to" type="time"
                  value={form.endTime}
                  min={facility.availableFrom}
                  max={facility.availableTo}
                  onChange={e => setForm(f => ({ ...f, endTime: e.target.value }))}
                  required />
              </div>
            </div>

            <div className="fac-field">
              <label htmlFor="bm-notes">Notes (optional)</label>
              <textarea id="bm-notes" rows={2} placeholder="Any special requirements…"
                value={form.notes ?? ""}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>

          <div className="fac-modal__footer">
            <button type="button" className="fac-btn fac-btn--outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="fac-btn fac-btn--primary" disabled={saving}>
              {saving ? <><span className="fac-spinner" /> Booking…</> : "Confirm Booking"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// =============================================================================
// Main Page
// =============================================================================
export default function FacilitiesPage({ currentUser }: Props) {
  const canManage = CAN_MANAGE.has(currentUser.role);
  const canBook   = CAN_BOOK.has(currentUser.role);

  // Tab
  const [tab, setTab] = useState<"facilities" | "bookings">("facilities");

  // Data
  const [facilities,  setFacilities]  = useState<Facility[]>([]);
  const [bookings,    setBookings]    = useState<Booking[]>([]);
  const [loadingFac,  setLoadingFac]  = useState(true);
  const [loadingBk,   setLoadingBk]   = useState(false);
  const [facError,    setFacError]    = useState<string | null>(null);
  const [bkError,     setBkError]     = useState<string | null>(null);

  // Modals
  const [showCreate,   setShowCreate]   = useState(false);
  const [editFacility, setEditFacility] = useState<Facility | null>(null);
  const [bookFacility, setBookFacility] = useState<Facility | null>(null);

  // Action state
  const [flash,       setFlash]       = useState<string | null>(null);
  const [togglingId,  setTogglingId]  = useState<string | null>(null);
  const [cancellingId,setCancellingId]= useState<string | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  // ── Stable refs for re-load after mutations ──────────────────────────────
  const loadFacRef = useRef<() => void>(() => {});
  const loadBkRef  = useRef<() => void>(() => {});

  // ── Load facilities ──────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoadingFac(true); setFacError(null);
      const result = await getFacilities();
      if (cancelled) return;
      setLoadingFac(false);
      if (result.success) setFacilities(result.data);
      else { setFacError(result.error); setFacilities([]); }
    }

    loadFacRef.current = load;
    load();
    return () => { cancelled = true; };
  }, []);

  // ── Load bookings when tab switches ─────────────────────────────────────
  useEffect(() => {
    if (tab !== "bookings") return;
    let cancelled = false;

    async function load() {
      setLoadingBk(true); setBkError(null);
      const result = await getBookings();
      if (cancelled) return;
      setLoadingBk(false);
      if (result.success) setBookings(result.data);
      else { setBkError(result.error); setBookings([]); }
    }

    loadBkRef.current = load;
    load();
    return () => { cancelled = true; };
  }, [tab]);

  // ── Flash auto-dismiss ───────────────────────────────────────────────────
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 3500);
    return () => clearTimeout(t);
  }, [flash]);

  // ── Handlers: facility CRUD ──────────────────────────────────────────────
  async function handleCreateFacility(payload: FacilityForm) {
    const result = await createFacility(payload);
    if (result.success) { setFlash("Facility added."); loadFacRef.current(); }
    return result;
  }

  async function handleEditFacility(payload: FacilityForm) {
    if (!editFacility) return { success: false, error: "No facility selected." };
    const result = await updateFacility(editFacility.id, payload);
    if (result.success) { setEditFacility(null); setFlash("Facility updated."); loadFacRef.current(); }
    return result;
  }

  async function handleToggle(id: string) {
    setTogglingId(id);
    const result = await toggleFacility(id);
    setTogglingId(null);
    if (result.success) { setFlash(result.message); loadFacRef.current(); }
    else { setFacError(result.error); }
  }

  // ── Handlers: bookings ───────────────────────────────────────────────────
  async function handleBook(payload: CreateBookingRequest) {
    const result = await createBooking(payload);
    if (result.success) {
      setBookFacility(null);
      setFlash("Booking confirmed!");
      if (tab === "bookings") loadBkRef.current();
    }
    return result;
  }

  async function handleCancel(id: string) {
    if (!window.confirm("Cancel this booking?")) return;
    setCancellingId(id);
    const result = await cancelBooking(id);
    setCancellingId(null);
    if (result.success) { setFlash("Booking cancelled."); loadBkRef.current(); }
    else { setBkError(result.error); }
  }

  async function handleApprove(id: string, approve: boolean, reason?: string) {
    const payload: ApproveBookingRequest = { approve, reason };
    setApprovingId(id);
    const result = await approveBooking(id, payload);
    setApprovingId(null);
    if (result.success) { setFlash(approve ? "Booking approved." : "Booking rejected."); loadBkRef.current(); }
    else { setBkError(result.error); }
  }

  // ── Facility icon ────────────────────────────────────────────────────────
  function facilityIcon(name: string): string {
    const n = name.toLowerCase();
    if (n.includes("pool") || n.includes("swim")) return "🏊";
    if (n.includes("gym") || n.includes("fitness")) return "🏋";
    if (n.includes("hall") || n.includes("banquet") || n.includes("party")) return "🎉";
    if (n.includes("court") || n.includes("tennis") || n.includes("badminton")) return "🏸";
    if (n.includes("club")) return "🏠";
    if (n.includes("garden") || n.includes("park")) return "🌳";
    if (n.includes("roof") || n.includes("terrace")) return "🏙";
    return "🏢";
  }

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="facilities-page">

      {/* ── Page header ──────────────────────────────────────────────────── */}
      <div className="fac-header">
        <div>
          <h1>Facility Booking</h1>
          <p>Book shared amenities for personal use</p>
        </div>
        {canManage && (
          <div className="fac-header__actions">
            <button className="fac-btn fac-btn--primary" onClick={() => setShowCreate(true)}>
              + Add Facility
            </button>
          </div>
        )}
      </div>

      {/* ── Flash message ────────────────────────────────────────────────── */}
      {flash && (
        <div className="fac-banner fac-banner--success" style={{ marginBottom: 16 }}>
          ✓ {flash}
        </div>
      )}

      {/* ── Tabs ─────────────────────────────────────────────────────────── */}
      <div className="fac-tabs">
        <button
          className={`fac-tab${tab === "facilities" ? " fac-tab--active" : ""}`}
          onClick={() => setTab("facilities")}
        >
          Facilities
        </button>
        <button
          className={`fac-tab${tab === "bookings" ? " fac-tab--active" : ""}`}
          onClick={() => setTab("bookings")}
        >
          {canManage ? "All Bookings" : "My Bookings"}
        </button>
      </div>

      {/* ── FACILITIES TAB ───────────────────────────────────────────────── */}
      {tab === "facilities" && (
        <>
          {facError && (
            <div className="fac-banner fac-banner--error"
              style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ flex: 1 }}>⚠️ {facError}</span>
              <button className="fac-btn fac-btn--outline fac-btn--sm"
                onClick={() => loadFacRef.current()}>Retry</button>
            </div>
          )}

          {loadingFac && (
            <div className="fac-grid">
              {[1, 2, 3].map(i => (
                <div key={i} className="fac-skel" style={{ height: 220 }} />
              ))}
            </div>
          )}

          {!loadingFac && !facError && facilities.length === 0 && (
            <div className="fac-empty">
              <div className="fac-empty__icon">🏢</div>
              <p className="fac-empty__text">No facilities added yet.</p>
              {canManage && (
                <button className="fac-btn fac-btn--primary" style={{ marginTop: 16 }}
                  onClick={() => setShowCreate(true)}>
                  Add first facility
                </button>
              )}
            </div>
          )}

          {!loadingFac && facilities.length > 0 && (
            <div className="fac-grid">
              {facilities.map(f => (
                <div key={f.id} className="fac-card">
                  <div className="fac-card__icon">{facilityIcon(f.name)}</div>
                  <p className="fac-card__name">{f.name}</p>
                  {f.description && (
                    <p className="fac-card__desc">{f.description}</p>
                  )}

                  <div className="fac-card__meta">
                    <div className="fac-meta-row">
                      <span>⏰</span>
                      <span>{fmtTime(f.availableFrom)} – {fmtTime(f.availableTo)}</span>
                    </div>
                    <div className="fac-meta-row">
                      <span>👥</span>
                      <span>Capacity: {f.capacity}</span>
                    </div>
                    <div className="fac-meta-row">
                      <span>💰</span>
                      <span>
                        {f.bookingFee === 0
                          ? <span className="fac-badge fac-badge--free">Free</span>
                          : <span className="fac-badge fac-badge--paid">₹{f.bookingFee} / slot</span>
                        }
                      </span>
                    </div>
                  </div>

                  <div className="fac-card__actions">
                    {canBook && (
                      <button
                        className="fac-btn fac-btn--primary"
                        style={{ flex: 1 }}
                        onClick={() => setBookFacility(f)}
                      >
                        Book Now
                      </button>
                    )}
                    {canManage && (
                      <>
                        <button
                          className="fac-btn fac-btn--outline"
                          onClick={() => setEditFacility(f)}
                        >
                          Edit
                        </button>
                        <button
                          className="fac-btn fac-btn--danger"
                          disabled={togglingId === f.id}
                          onClick={() => handleToggle(f.id)}
                        >
                          {togglingId === f.id ? "…" : "Disable"}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* ── BOOKINGS TAB ─────────────────────────────────────────────────── */}
      {tab === "bookings" && (
        <>
          {bkError && (
            <div className="fac-banner fac-banner--error"
              style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ flex: 1 }}>⚠️ {bkError}</span>
              <button className="fac-btn fac-btn--outline fac-btn--sm"
                onClick={() => loadBkRef.current()}>Retry</button>
            </div>
          )}

          {loadingBk && (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {[1, 2, 3].map(i => (
                <div key={i} className="fac-skel" style={{ height: 52, borderRadius: 8 }} />
              ))}
            </div>
          )}

          {!loadingBk && !bkError && bookings.length === 0 && (
            <div className="fac-empty">
              <div className="fac-empty__icon">📅</div>
              <p className="fac-empty__text">No bookings found.</p>
              {canBook && (
                <button className="fac-btn fac-btn--primary" style={{ marginTop: 16 }}
                  onClick={() => setTab("facilities")}>
                  Browse Facilities
                </button>
              )}
            </div>
          )}

          {!loadingBk && bookings.length > 0 && (
            <div className="fac-table-wrap">
              <table className="fac-table">
                <thead>
                  <tr>
                    <th>Facility</th>
                    <th>Date</th>
                    <th>Time</th>
                    {canManage && <th>Booked By</th>}
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map(b => (
                    <tr key={b.id}>
                      <td><strong>{b.facilityName}</strong></td>
                      <td>{fmtDate(b.bookingDate)}</td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {fmtTime(b.startTime)} – {fmtTime(b.endTime)}
                      </td>
                      {canManage && <td>{b.bookedByName}</td>}
                      <td>
                        <span className={`status-badge status-badge--${b.status}`}>
                          {b.status === "confirmed" ? "✓" : b.status === "pending" ? "⏳" : "✕"}
                          {" "}{b.status.charAt(0).toUpperCase() + b.status.slice(1)}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 6 }}>
                          {/* Admin: approve/reject pending bookings */}
                          {canManage && b.status === "pending" && (
                            <>
                              <button
                                className="fac-btn fac-btn--primary fac-btn--sm"
                                disabled={approvingId === b.id}
                                onClick={() => handleApprove(b.id, true)}
                              >
                                {approvingId === b.id ? "…" : "Approve"}
                              </button>
                              <button
                                className="fac-btn fac-btn--danger fac-btn--sm"
                                disabled={approvingId === b.id}
                                onClick={() => {
                                  const reason = prompt("Rejection reason (optional):") ?? undefined;
                                  handleApprove(b.id, false, reason);
                                }}
                              >
                                Reject
                              </button>
                            </>
                          )}

                          {/* Cancel: owner or admin, only confirmed/pending */}
                          {(canManage || b.bookedByName === `${currentUser.firstName} ${currentUser.lastName}`) &&
                            b.status !== "cancelled" && (
                            <button
                              className="fac-btn fac-btn--danger fac-btn--sm"
                              disabled={cancellingId === b.id}
                              onClick={() => handleCancel(b.id)}
                            >
                              {cancellingId === b.id ? "…" : "Cancel"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* ── Modals ───────────────────────────────────────────────────────── */}

      {showCreate && (
        <FacilityModal
          mode="create"
          initial={blankFacilityForm()}
          onClose={() => setShowCreate(false)}
          onSave={handleCreateFacility}
        />
      )}

      {editFacility && (
        <FacilityModal
          mode="edit"
          initial={{
            name:          editFacility.name,
            description:   editFacility.description,
            capacity:      editFacility.capacity,
            bookingFee:    editFacility.bookingFee,
            availableFrom: editFacility.availableFrom,
            availableTo:   editFacility.availableTo,
          }}
          onClose={() => setEditFacility(null)}
          onSave={handleEditFacility}
        />
      )}

      {bookFacility && (
        <BookingModal
          facility={bookFacility}
          onClose={() => setBookFacility(null)}
          onBook={handleBook}
        />
      )}

    </div>
  );
}
