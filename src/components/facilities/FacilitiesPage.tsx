// =============================================================================
// FacilitiesPage.tsx — Module: Facility Booking
// =============================================================================

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  getFacilities, getFacilityStats, createFacility, updateFacility,
  toggleFacility, setMaintenanceMode, getAvailability, getCostEstimate,
  getAllBookings, getMyBookings, getTodayBookings,
  createBooking, approveBooking, cancelBooking, completeBooking,
} from "../../services/facilitiesService";
import type {
  Facility, FacilityStats, FacilityCategory,
  AvailabilitySlot, CostEstimate,
  Booking, BookingGuest, BookingStatus,
  CreateFacilityRequest, MaintenanceModeRequest,
  CreateBookingRequest,
} from "../../types/facilities";
import type { AuthUser } from "../../types/auth";
import "./facilities.css";

interface Props { currentUser: AuthUser; }

// ── Role sets ─────────────────────────────────────────────────────────────────
const MANAGE_ROLES = new Set(["superadmin", "president", "secretary"]);
const BOOK_ROLES   = new Set(["superadmin", "president", "secretary", "treasurer", "resident", "tenant"]);
const STATS_ROLES  = new Set(["superadmin", "president", "secretary", "committee_member"]);
const TODAY_ROLES  = new Set(["superadmin", "president", "secretary", "guard"]);

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmtTime(t: string) {
  if (!t) return "";
  const [hStr, mStr] = t.split(":");
  const h = parseInt(hStr, 10);
  const suffix = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12}:${mStr ?? "00"} ${suffix}`;
}

function fmtDate(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric",
  });
}

function fmtCurrency(n: number) {
  return `₹${n.toLocaleString("en-IN")}`;
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function catIcon(category: FacilityCategory): string {
  const map: Record<FacilityCategory, string> = {
    sports:   "🏅",
    social:   "🎉",
    wellness: "🧘",
    outdoor:  "🌳",
    general:  "🏢",
  };
  return map[category] ?? "🏢";
}

function facilityIcon(f: Facility): string {
  const n = f.name.toLowerCase();
  if (n.includes("pool") || n.includes("swim"))          return "🏊";
  if (n.includes("gym")  || n.includes("fitness"))       return "🏋";
  if (n.includes("hall") || n.includes("banquet"))       return "🎉";
  if (n.includes("court") || n.includes("tennis"))       return "🎾";
  if (n.includes("badminton"))                           return "🏸";
  if (n.includes("garden") || n.includes("park"))        return "🌳";
  if (n.includes("roof")  || n.includes("terrace"))      return "🏙";
  if (n.includes("yoga")  || n.includes("meditation"))   return "🧘";
  return catIcon(f.category);
}

function statusIcon(s: BookingStatus): string {
  return s === "confirmed"        ? "✓"
       : s === "pending_approval" ? "⏳"
       : s === "rejected"         ? "✕"
       : s === "cancelled"        ? "✕"
       : s === "completed"        ? "★"
       : "•";
}

function statusLabel(s: BookingStatus): string {
  return s === "pending_approval" ? "Pending" : s.charAt(0).toUpperCase() + s.slice(1);
}

// ── Blank form helper ─────────────────────────────────────────────────────────
function blankFacilityForm(): CreateFacilityRequest {
  return {
    name: "", description: "", category: "general",
    capacity: 10, bookingFeePerHour: 0,
    availableFrom: "06:00", availableTo: "22:00",
    requiresApproval: false,
  };
}

// =============================================================================
// FacilityFormModal — create / edit
// =============================================================================
interface FacilityFormModalProps {
  mode:    "create" | "edit";
  initial: CreateFacilityRequest;
  onClose: () => void;
  onSave:  (p: CreateFacilityRequest) => Promise<{ success: boolean; error?: string }>;
}
function FacilityFormModal({ mode, initial, onClose, onSave }: FacilityFormModalProps) {
  const [form,   setForm]   = useState<CreateFacilityRequest>(initial);
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState<string | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [onClose]);

  function set<K extends keyof CreateFacilityRequest>(k: K, v: CreateFacilityRequest[K]) {
    setForm(f => ({ ...f, [k]: v }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.name.trim())       { setError("Facility name is required."); return; }
    if ((form.capacity ?? 0) < 1){ setError("Capacity must be at least 1."); return; }
    setSaving(true); setError(null);
    const r = await onSave(form);
    setSaving(false);
    if (r.success) onClose();
    else setError(r.error ?? "Failed to save.");
  }

  return (
    <div className="fac-modal-overlay" ref={overlayRef}
      onClick={e => { if (e.target === overlayRef.current) onClose(); }}>
      <div className="fac-modal fac-modal--lg">
        <div className="fac-modal__header">
          <h2 className="fac-modal__title">
            {mode === "create" ? "Add Facility" : "Edit Facility"}
          </h2>
          <button className="fac-modal__close" onClick={onClose}>×</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="fac-modal__body">
            {error && <div className="fac-banner fac-banner--error">{error}</div>}

            <div className="fac-section-title">Basic Info</div>

            <div className="fac-field">
              <label>Name *</label>
              <input type="text" placeholder="e.g. Swimming Pool"
                value={form.name} onChange={e => set("name", e.target.value)} required />
            </div>

            <div className="fac-field">
              <label>Description</label>
              <textarea rows={2} placeholder="Brief description…"
                value={form.description ?? ""}
                onChange={e => set("description", e.target.value)} />
            </div>

            <div className="fac-field-row">
              <div className="fac-field">
                <label>Category</label>
                <select value={form.category}
                  onChange={e => set("category", e.target.value as FacilityCategory)}>
                  <option value="general">General</option>
                  <option value="sports">Sports</option>
                  <option value="social">Social</option>
                  <option value="wellness">Wellness</option>
                  <option value="outdoor">Outdoor</option>
                </select>
              </div>
              <div className="fac-field">
                <label>Capacity (persons)</label>
                <input type="number" min={1} placeholder="0"
                  value={form.capacity || ""}
                  onChange={e => set("capacity", parseInt(e.target.value, 10) || 0)} />
              </div>
            </div>

            <div className="fac-section-title" style={{ marginTop: 4 }}>Hours & Fees</div>

            <div className="fac-field-row">
              <div className="fac-field">
                <label>Available From</label>
                <input type="time" value={form.availableFrom}
                  onChange={e => set("availableFrom", e.target.value)} />
              </div>
              <div className="fac-field">
                <label>Available To</label>
                <input type="time" value={form.availableTo}
                  onChange={e => set("availableTo", e.target.value)} />
              </div>
            </div>

            <div className="fac-field-row">
              <div className="fac-field">
                <label>Booking Fee / Hour (₹)</label>
                <input type="number" min={0} step={50} placeholder="0"
                  value={form.bookingFeePerHour || ""}
                  onChange={e => set("bookingFeePerHour", parseFloat(e.target.value) || 0)} />
              </div>
              <div className="fac-field">
                <label>Security Deposit (₹)</label>
                <input type="number" min={0} step={100} placeholder="0"
                  value={form.securityDeposit || ""}
                  onChange={e => set("securityDeposit", parseFloat(e.target.value) || 0)} />
              </div>
            </div>

            <div className="fac-field-row">
              <div className="fac-field">
                <label>Peak Hours From</label>
                <input type="time" value={form.peakHoursFrom ?? ""}
                  onChange={e => set("peakHoursFrom", e.target.value || undefined)} />
              </div>
              <div className="fac-field">
                <label>Peak Hours To</label>
                <input type="time" value={form.peakHoursTo ?? ""}
                  onChange={e => set("peakHoursTo", e.target.value || undefined)} />
              </div>
            </div>

            <div className="fac-field-row">
              <div className="fac-field">
                <label>Peak Hour Multiplier</label>
                <input type="number" min={1} max={5} step={0.1} placeholder="0"
                  value={form.peakHourMultiplier || ""}
                  onChange={e => set("peakHourMultiplier", parseFloat(e.target.value) || 0)} />
              </div>
              <div className="fac-field">
                <label>Guest Charge / Head (₹)</label>
                <input type="number" min={0} step={50} placeholder="0"
                  value={form.guestChargePerHead || ""}
                  onChange={e => set("guestChargePerHead", parseFloat(e.target.value) || 0)} />
              </div>
            </div>

            <div className="fac-section-title" style={{ marginTop: 4 }}>Booking Rules</div>

            <div className="fac-field-row">
              <div className="fac-field">
                <label>Max Advance Booking (days)</label>
                <input type="number" min={1} placeholder="0"
                  value={form.maxAdvanceBookingDays || ""}
                  onChange={e => set("maxAdvanceBookingDays", parseInt(e.target.value, 10) || 0)} />
              </div>
              <div className="fac-field">
                <label>Min Advance Notice (hours)</label>
                <input type="number" min={0} placeholder="0"
                  value={form.minAdvanceBookingHours || ""}
                  onChange={e => set("minAdvanceBookingHours", parseInt(e.target.value, 10) || 0)} />
              </div>
            </div>

            <div className="fac-field-row">
              <div className="fac-field">
                <label>Max Bookings / Month</label>
                <input type="number" min={0} placeholder="0"
                  value={form.maxBookingsPerMonth || ""}
                  onChange={e => set("maxBookingsPerMonth", parseInt(e.target.value, 10) || 0)} />
              </div>
              <div className="fac-field">
                <label>Max Guests Allowed</label>
                <input type="number" min={0} placeholder="0"
                  value={form.maxGuestsAllowed || ""}
                  onChange={e => set("maxGuestsAllowed", parseInt(e.target.value, 10) || 0)} />
              </div>
            </div>

            <div className="fac-field">
              <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
                <input type="checkbox"
                  checked={form.requiresApproval ?? false}
                  onChange={e => set("requiresApproval", e.target.checked)} />
                Requires Admin Approval before confirmation
              </label>
            </div>
          </div>
          <div className="fac-modal__footer">
            <button type="button" className="fac-btn fac-btn--outline" onClick={onClose}>Cancel</button>
            <button type="submit" className="fac-btn fac-btn--primary" disabled={saving}>
              {saving ? <><span className="fac-spinner" /> Saving…</> : mode === "create" ? "Add Facility" : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// =============================================================================
// MaintenanceModal
// =============================================================================
interface MaintenanceModalProps {
  facility: Facility;
  onClose:  () => void;
  onSave:   (p: MaintenanceModeRequest) => Promise<{ success: boolean; error?: string }>;
}
function MaintenanceModal({ facility, onClose, onSave }: MaintenanceModalProps) {
  const [note,  setNote]  = useState(facility.maintenanceNote ?? "");
  const [until, setUntil] = useState(facility.maintenanceUntil?.slice(0, 10) ?? "");
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState<string | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const enabling = !facility.isUnderMaintenance;

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [onClose]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true); setError(null);
    const r = await onSave({
      underMaintenance: enabling,
      maintenanceNote:  enabling ? note.trim() || undefined : undefined,
      maintenanceUntil: enabling && until ? `${until}T23:59:59Z` : undefined,
    });
    setSaving(false);
    if (r.success) onClose();
    else setError(r.error ?? "Failed.");
  }

  return (
    <div className="fac-modal-overlay" ref={overlayRef}
      onClick={e => { if (e.target === overlayRef.current) onClose(); }}>
      <div className="fac-modal fac-modal--sm">
        <div className="fac-modal__header">
          <h2 className="fac-modal__title">
            {enabling ? "Set Maintenance" : "Clear Maintenance"}
          </h2>
          <button className="fac-modal__close" onClick={onClose}>×</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="fac-modal__body">
            {error && <div className="fac-banner fac-banner--error">{error}</div>}
            {enabling ? (
              <>
                <div className="fac-field">
                  <label>Maintenance Note</label>
                  <textarea rows={2} placeholder="e.g. Annual cleaning…"
                    value={note} onChange={e => setNote(e.target.value)} />
                </div>
                <div className="fac-field">
                  <label>Expected Completion Date</label>
                  <input type="date" value={until} min={todayStr()}
                    onChange={e => setUntil(e.target.value)} />
                </div>
              </>
            ) : (
              <p style={{ color: "#374151", fontSize: ".9rem", margin: 0 }}>
                Remove maintenance mode for <strong>{facility.name}</strong>? The facility will be available for bookings again.
              </p>
            )}
          </div>
          <div className="fac-modal__footer">
            <button type="button" className="fac-btn fac-btn--outline" onClick={onClose}>Cancel</button>
            <button type="submit"
              className={`fac-btn ${enabling ? "fac-btn--amber" : "fac-btn--success"}`}
              disabled={saving}>
              {saving ? <><span className="fac-spinner fac-spinner--dark" /> …</> : enabling ? "Set Maintenance" : "Clear Maintenance"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// =============================================================================
// BookingModal — full booking flow
// =============================================================================
interface BookingModalProps {
  facility: Facility;
  onClose:  () => void;
  onBook:   (p: CreateBookingRequest) => Promise<{ success: boolean; error?: string }>;
}
function BookingModal({ facility, onClose, onBook }: BookingModalProps) {
  const [date,       setDate]       = useState(todayStr());
  const [startTime,  setStartTime]  = useState("");
  const [endTime,    setEndTime]    = useState("");
  const [guestCount, setGuestCount] = useState(0);
  const [purpose,    setPurpose]    = useState("");
  const [notes,      setNotes]      = useState("");
  const [guests,     setGuests]     = useState<Array<{name:string;phone:string;relation:string}>>([]);

  const [slots,      setSlots]      = useState<AvailabilitySlot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [estimate,   setEstimate]   = useState<CostEstimate | null>(null);
  const [estLoading, setEstLoading] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState<string | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [onClose]);

  // Load availability when date changes
  useEffect(() => {
    if (!date) return;
    let alive = true;
    setSlotsLoading(true);
    setSlots([]); setStartTime(""); setEndTime(""); setEstimate(null);
    getAvailability(facility.id, date).then(r => {
      if (!alive) return;
      setSlotsLoading(false);
      if (r.success) setSlots(r.data.slots);
    });
    return () => { alive = false; };
  }, [date, facility.id]);

  // Fetch cost estimate when start/end/guestCount change
  useEffect(() => {
    if (!startTime || !endTime || startTime >= endTime) { setEstimate(null); return; }
    let alive = true;
    setEstLoading(true);
    getCostEstimate(facility.id, { bookingDate: date, startTime, endTime, guestCount }).then(r => {
      if (!alive) return;
      setEstLoading(false);
      if (r.success) setEstimate(r.data);
    });
    return () => { alive = false; };
  }, [facility.id, date, startTime, endTime, guestCount]);

  function selectSlot(slot: AvailabilitySlot) {
    if (!slot.isAvailable) return;
    setStartTime(slot.startTime.slice(0, 5));
    setEndTime(slot.endTime.slice(0, 5));
  }

  function addGuest() {
    setGuests(g => [...g, { name: "", phone: "", relation: "" }]);
  }
  function removeGuestRow(i: number) {
    setGuests(g => g.filter((_, idx) => idx !== i));
  }
  function updateGuest(i: number, k: "name"|"phone"|"relation", v: string) {
    setGuests(g => g.map((x, idx) => idx === i ? { ...x, [k]: v } : x));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!date)                   { setError("Please select a date."); return; }
    if (!startTime || !endTime)  { setError("Please select a time slot."); return; }
    if (startTime >= endTime)    { setError("End time must be after start time."); return; }
    if (!purpose.trim())         { setError("Purpose is required."); return; }
    const validGuests = guests.filter(g => g.name.trim());
    setSaving(true); setError(null);
    const r = await onBook({
      facilityId: facility.id,
      bookingDate: date,
      startTime,
      endTime,
      guestCount,
      purpose: purpose.trim(),
      notes: notes.trim() || undefined,
      guests: validGuests.length ? validGuests : undefined,
    });
    setSaving(false);
    if (!r.success) setError(r.error ?? "Booking failed.");
  }

  return (
    <div className="fac-modal-overlay" ref={overlayRef}
      onClick={e => { if (e.target === overlayRef.current) onClose(); }}>
      <div className="fac-modal fac-modal--lg">
        <div className="fac-modal__header">
          <div>
            <h2 className="fac-modal__title">Book — {facility.name}</h2>
            <p className="fac-modal__sub">
              {fmtTime(facility.availableFrom)} – {fmtTime(facility.availableTo)}
              &nbsp;·&nbsp; Cap {facility.capacity}
              &nbsp;·&nbsp; {facility.bookingFeePerHour === 0 ? "Free" : fmtCurrency(facility.bookingFeePerHour) + "/hr"}
            </p>
          </div>
          <button className="fac-modal__close" onClick={onClose}>×</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="fac-modal__body">
            {error && <div className="fac-banner fac-banner--error">{error}</div>}

            {/* Date */}
            <div className="fac-field">
              <label>Booking Date *</label>
              <input type="date" value={date} min={todayStr()}
                onChange={e => setDate(e.target.value)} required />
            </div>

            {/* Availability slots */}
            <div>
              <div className="fac-section-title">Available Slots</div>
              {slotsLoading && (
                <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginTop:8 }}>
                  {[1,2,3,4,5,6].map(i => <div key={i} className="fac-skel" style={{width:110,height:58,borderRadius:8}} />)}
                </div>
              )}
              {!slotsLoading && slots.length === 0 && (
                <p style={{ color:"#6b7280", fontSize:".85rem", margin:"6px 0 0" }}>
                  No slot information available for this date.
                </p>
              )}
              {!slotsLoading && slots.length > 0 && (
                <div className="fac-slots" style={{ marginTop: 8 }}>
                  {slots.map((s, i) => {
                    const selected = s.startTime.slice(0,5) === startTime && s.endTime.slice(0,5) === endTime;
                    return (
                      <div key={i}
                        className={[
                          "fac-slot",
                          s.isAvailable ? (s.isPeakHour ? "fac-slot--available fac-slot--peak" : "fac-slot--available") : "fac-slot--unavailable",
                          selected ? "fac-slot--selected" : "",
                        ].join(" ")}
                        onClick={() => selectSlot(s)}>
                        <div className="fac-slot__time">{fmtTime(s.startTime)} – {fmtTime(s.endTime)}</div>
                        {s.isAvailable && (
                          <div className="fac-slot__cost">
                            {s.estimatedCostPerHour > 0 ? fmtCurrency(s.estimatedCostPerHour) + "/hr" : "Free"}
                            {s.isPeakHour && " ⚡"}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Manual time override */}
            <div className="fac-field-row">
              <div className="fac-field">
                <label>Start Time *</label>
                <input type="time" value={startTime}
                  onChange={e => setStartTime(e.target.value)} required />
              </div>
              <div className="fac-field">
                <label>End Time *</label>
                <input type="time" value={endTime}
                  onChange={e => setEndTime(e.target.value)} required />
              </div>
            </div>

            {/* Cost estimate */}
            {estLoading && (
              <div className="fac-skel" style={{ height: 90, borderRadius: 10 }} />
            )}
            {!estLoading && estimate && (
              <div className="fac-cost-card">
                <div className="fac-cost-card__title">Cost Estimate</div>
                <div className="fac-cost-row">
                  <span>Base ({estimate.durationHours}h × {fmtCurrency(facility.bookingFeePerHour)})</span>
                  <span>{fmtCurrency(estimate.baseAmount)}</span>
                </div>
                {estimate.peakSurcharge > 0 && (
                  <div className="fac-cost-row fac-cost-row--peak">
                    <span>⚡ Peak surcharge</span>
                    <span>+{fmtCurrency(estimate.peakSurcharge)}</span>
                  </div>
                )}
                {estimate.guestAmount > 0 && (
                  <div className="fac-cost-row">
                    <span>Guest charges</span>
                    <span>+{fmtCurrency(estimate.guestAmount)}</span>
                  </div>
                )}
                {estimate.securityDeposit > 0 && (
                  <div className="fac-cost-row">
                    <span>Security deposit (refundable)</span>
                    <span>{fmtCurrency(estimate.securityDeposit)}</span>
                  </div>
                )}
                <div className="fac-cost-row fac-cost-row--total">
                  <span>Total</span>
                  <span>{fmtCurrency(estimate.totalAmount)}</span>
                </div>
              </div>
            )}

            {/* Guest count */}
            <div className="fac-field-row">
              <div className="fac-field">
                <label>External Guest Count</label>
                <input type="number" min={0} max={facility.maxGuestsAllowed || 100}
                  placeholder="0"
                  value={guestCount || ""}
                  onChange={e => setGuestCount(parseInt(e.target.value, 10) || 0)} />
              </div>
              <div className="fac-field">
                <label>Purpose *</label>
                <input type="text" placeholder="e.g. Birthday party"
                  value={purpose} onChange={e => setPurpose(e.target.value)} required />
              </div>
            </div>

            <div className="fac-field">
              <label>Notes (optional)</label>
              <textarea rows={2} placeholder="Special requirements, setup needed…"
                value={notes} onChange={e => setNotes(e.target.value)} />
            </div>

            {/* Guest list */}
            {guestCount > 0 && (
              <div>
                <div className="fac-section-title" style={{ marginBottom: 8 }}>
                  Guest Details (optional)
                </div>
                <div className="fac-guest-list">
                  {guests.map((g, i) => (
                    <div key={i} className="fac-guest-item">
                      <input placeholder="Name" value={g.name}
                        onChange={e => updateGuest(i, "name", e.target.value)} />
                      <input placeholder="Phone" value={g.phone}
                        onChange={e => updateGuest(i, "phone", e.target.value)} />
                      <input placeholder="Relation" value={g.relation}
                        onChange={e => updateGuest(i, "relation", e.target.value)} />
                      <button type="button" className="fac-btn fac-btn--danger fac-btn--xs"
                        onClick={() => removeGuestRow(i)}>✕</button>
                    </div>
                  ))}
                  <button type="button" className="fac-btn fac-btn--outline fac-btn--sm"
                    style={{ alignSelf: "flex-start" }} onClick={addGuest}>
                    + Add Guest
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="fac-modal__footer">
            <button type="button" className="fac-btn fac-btn--outline" onClick={onClose}>Cancel</button>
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
// CancelModal
// =============================================================================
interface CancelModalProps {
  booking: Booking;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<{ success: boolean; error?: string }>;
}
function CancelModal({ booking, onClose, onConfirm }: CancelModalProps) {
  const [reason,  setReason]  = useState("");
  const [saving,  setSaving]  = useState(false);
  const [error,   setError]   = useState<string | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [onClose]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!reason.trim()) { setError("Please provide a cancellation reason."); return; }
    setSaving(true); setError(null);
    const r = await onConfirm(reason.trim());
    setSaving(false);
    if (!r.success) setError(r.error ?? "Failed.");
  }

  return (
    <div className="fac-modal-overlay" ref={overlayRef}
      onClick={e => { if (e.target === overlayRef.current) onClose(); }}>
      <div className="fac-modal fac-modal--sm">
        <div className="fac-modal__header">
          <h2 className="fac-modal__title">Cancel Booking</h2>
          <button className="fac-modal__close" onClick={onClose}>×</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="fac-modal__body">
            {error && <div className="fac-banner fac-banner--error">{error}</div>}
            <p style={{ margin: 0, fontSize: ".875rem", color: "#374151" }}>
              Cancel booking for <strong>{booking.facilityName}</strong> on {fmtDate(booking.bookingDate)} at {fmtTime(booking.startTime)}?
            </p>
            <div className="fac-field">
              <label>Reason *</label>
              <textarea rows={2} placeholder="Reason for cancellation…"
                value={reason} onChange={e => setReason(e.target.value)} required />
            </div>
          </div>
          <div className="fac-modal__footer">
            <button type="button" className="fac-btn fac-btn--outline" onClick={onClose}>Close</button>
            <button type="submit" className="fac-btn fac-btn--danger" disabled={saving}>
              {saving ? <><span className="fac-spinner fac-spinner--dark" /> …</> : "Cancel Booking"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// =============================================================================
// BookingDetailModal
// =============================================================================
interface BookingDetailModalProps {
  booking:    Booking;
  canManage:  boolean;
  currentUser: AuthUser;
  onClose:    () => void;
  onApprove:  (id: string, approve: boolean, reason?: string) => void;
  onCancel:   (b: Booking) => void;
  onComplete: (id: string) => void;
}
function BookingDetailModal({
  booking, canManage, currentUser,
  onClose, onApprove, onCancel, onComplete,
}: BookingDetailModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [onClose]);

  const isOwn = booking.bookedByUserId === currentUser.id;
  const canCancel = (canManage || isOwn) && (booking.status === "confirmed" || booking.status === "pending_approval");
  const canApprove = canManage && booking.status === "pending_approval";
  const canComplete = canManage && booking.status === "confirmed";

  return (
    <div className="fac-modal-overlay" ref={overlayRef}
      onClick={e => { if (e.target === overlayRef.current) onClose(); }}>
      <div className="fac-modal fac-modal--lg">
        <div className="fac-modal__header">
          <div>
            <h2 className="fac-modal__title">{booking.facilityName}</h2>
            <p className="fac-modal__sub">{fmtDate(booking.bookingDate)} · {fmtTime(booking.startTime)} – {fmtTime(booking.endTime)}</p>
          </div>
          <button className="fac-modal__close" onClick={onClose}>×</button>
        </div>

        <div className="fac-modal__body">
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <span className={`status-badge status-badge--${booking.status}`}>
              {statusIcon(booking.status)} {statusLabel(booking.status)}
            </span>
            {booking.facilityCategory && (
              <span className={`fac-cat fac-cat--${booking.facilityCategory}`}>
                {booking.facilityCategory}
              </span>
            )}
          </div>

          <div className="fac-detail-grid">
            <div className="fac-detail-item">
              <div className="fac-detail-item__label">Booked By</div>
              <div className="fac-detail-item__value">{booking.bookedByName}</div>
            </div>
            <div className="fac-detail-item">
              <div className="fac-detail-item__label">Phone</div>
              <div className="fac-detail-item__value">{booking.bookedByPhone || "—"}</div>
            </div>
            <div className="fac-detail-item">
              <div className="fac-detail-item__label">Guest Count</div>
              <div className="fac-detail-item__value">{booking.guestCount}</div>
            </div>
            <div className="fac-detail-item">
              <div className="fac-detail-item__label">Purpose</div>
              <div className="fac-detail-item__value">{booking.purpose || "—"}</div>
            </div>
            {booking.notes && (
              <div className="fac-detail-item fac-detail-item--full">
                <div className="fac-detail-item__label">Notes</div>
                <div className="fac-detail-item__value">{booking.notes}</div>
              </div>
            )}
          </div>

          <div className="fac-divider" />

          <div className="fac-detail-grid">
            <div className="fac-detail-item">
              <div className="fac-detail-item__label">Base Amount</div>
              <div className="fac-detail-item__value">{fmtCurrency(booking.baseAmount)}</div>
            </div>
            {booking.guestAmount > 0 && (
              <div className="fac-detail-item">
                <div className="fac-detail-item__label">Guest Charges</div>
                <div className="fac-detail-item__value">{fmtCurrency(booking.guestAmount)}</div>
              </div>
            )}
            {booking.securityDeposit > 0 && (
              <div className="fac-detail-item">
                <div className="fac-detail-item__label">Security Deposit</div>
                <div className="fac-detail-item__value">{fmtCurrency(booking.securityDeposit)}</div>
              </div>
            )}
            <div className="fac-detail-item">
              <div className="fac-detail-item__label">Total</div>
              <div className="fac-detail-item__value" style={{ fontWeight:700, fontSize:"1rem" }}>{fmtCurrency(booking.totalAmount)}</div>
            </div>
            <div className="fac-detail-item">
              <div className="fac-detail-item__label">Payment</div>
              <div className="fac-detail-item__value">{booking.paymentStatus}</div>
            </div>
          </div>

          {(booking.approvedByName || booking.rejectionReason || booking.cancellationReason) && (
            <>
              <div className="fac-divider" />
              <div className="fac-detail-grid">
                {booking.approvedByName && (
                  <div className="fac-detail-item fac-detail-item--full">
                    <div className="fac-detail-item__label">Approved By</div>
                    <div className="fac-detail-item__value">{booking.approvedByName}</div>
                  </div>
                )}
                {booking.rejectionReason && (
                  <div className="fac-detail-item fac-detail-item--full">
                    <div className="fac-detail-item__label">Rejection Reason</div>
                    <div className="fac-detail-item__value" style={{ color:"#dc2626" }}>{booking.rejectionReason}</div>
                  </div>
                )}
                {booking.cancellationReason && (
                  <div className="fac-detail-item fac-detail-item--full">
                    <div className="fac-detail-item__label">Cancellation Reason</div>
                    <div className="fac-detail-item__value" style={{ color:"#6b7280" }}>{booking.cancellationReason}</div>
                  </div>
                )}
              </div>
            </>
          )}

          {booking.guests.length > 0 && (
            <>
              <div className="fac-section-title">Guests ({booking.guests.length})</div>
              <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
                {booking.guests.map((g: BookingGuest, i: number) => (
                  <div key={g.id ?? i} style={{ display:"flex", gap:12, fontSize:".85rem", color:"#374151", padding:"6px 10px", background:"#f9fafb", borderRadius:7 }}>
                    <span style={{ fontWeight:600 }}>{g.name}</span>
                    <span>{g.phone}</span>
                    <span style={{ color:"#6b7280" }}>{g.relation}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="fac-modal__footer" style={{ justifyContent:"space-between" }}>
          <div style={{ display:"flex", gap:6 }}>
            {canApprove && (
              <>
                <button className="fac-btn fac-btn--success fac-btn--sm" disabled={busy}
                  onClick={async () => { setBusy(true); await onApprove(booking.id, true); setBusy(false); onClose(); }}>
                  {busy ? "…" : "✓ Approve"}
                </button>
                <button className="fac-btn fac-btn--danger fac-btn--sm" disabled={busy}
                  onClick={async () => {
                    const r = window.prompt("Rejection reason:");
                    if (r === null) return;
                    setBusy(true); await onApprove(booking.id, false, r || undefined); setBusy(false); onClose();
                  }}>
                  ✕ Reject
                </button>
              </>
            )}
            {canComplete && (
              <button className="fac-btn fac-btn--primary fac-btn--sm" disabled={busy}
                onClick={async () => { setBusy(true); await onComplete(booking.id); setBusy(false); onClose(); }}>
                Mark Completed
              </button>
            )}
            {canCancel && (
              <button className="fac-btn fac-btn--amber fac-btn--sm" disabled={busy}
                onClick={() => { onClose(); onCancel(booking); }}>
                Cancel Booking
              </button>
            )}
          </div>
          <button className="fac-btn fac-btn--outline" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// Main Page
// =============================================================================
type Tab = "facilities" | "my-bookings" | "all-bookings" | "today";

export default function FacilitiesPage({ currentUser }: Props) {
  const role      = currentUser.role;
  const canManage = MANAGE_ROLES.has(role);
  const canBook   = BOOK_ROLES.has(role);
  const canStats  = STATS_ROLES.has(role);
  const canToday  = TODAY_ROLES.has(role);

  const [tab, setTab] = useState<Tab>("facilities");

  // Data
  const [facilities,   setFacilities]   = useState<Facility[]>([]);
  const [myBookings,   setMyBookings]   = useState<Booking[]>([]);
  const [allBookings,  setAllBookings]  = useState<Booking[]>([]);
  const [todayBookings,setTodayBookings]= useState<Booking[]>([]);
  const [stats,        setStats]        = useState<FacilityStats | null>(null);

  const [loadingFac, setLoadingFac] = useState(true);
  const [loadingBk,  setLoadingBk]  = useState(false);
  const [loadingTdy, setLoadingTdy] = useState(false);
  const [facError,   setFacError]   = useState<string | null>(null);
  const [bkError,    setBkError]    = useState<string | null>(null);
  const [flash,      setFlash]      = useState<string | null>(null);

  const [refreshFac, setRefreshFac] = useState(0);
  const [refreshBk,  setRefreshBk]  = useState(0);

  // Modals
  const [showCreate,     setShowCreate]     = useState(false);
  const [editFacility,   setEditFacility]   = useState<Facility | null>(null);
  const [maintFacility,  setMaintFacility]  = useState<Facility | null>(null);
  const [bookFacility,   setBookFacility]   = useState<Facility | null>(null);
  const [viewBooking,    setViewBooking]    = useState<Booking | null>(null);
  const [cancelBooking_, setCancelBooking_] = useState<Booking | null>(null);

  // Filters
  const [catFilter,    setCatFilter]    = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Flash auto-dismiss
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 3500);
    return () => clearTimeout(t);
  }, [flash]);

  // Load facilities
  useEffect(() => {
    let alive = true;
    setLoadingFac(true); setFacError(null);
    getFacilities(catFilter || undefined, undefined).then(r => {
      if (!alive) return;
      setLoadingFac(false);
      if (r.success) setFacilities(r.data);
      else setFacError(r.error);
    });
    return () => { alive = false; };
  }, [refreshFac, catFilter]);

  // Load stats
  useEffect(() => {
    if (!canStats) return;
    let alive = true;
    getFacilityStats().then(r => {
      if (!alive || !r.success) return;
      setStats(r.data);
    });
    return () => { alive = false; };
  }, [canStats, refreshFac, refreshBk]);

  // Load bookings by tab
  useEffect(() => {
    if (tab === "facilities") return;
    let alive = true;
    setLoadingBk(true); setBkError(null);

    const load = async () => {
      if (tab === "my-bookings") {
        const r = await getMyBookings(statusFilter || undefined);
        if (!alive) return;
        setLoadingBk(false);
        if (r.success) setMyBookings(r.data);
        else setBkError(r.error);
      } else if (tab === "all-bookings" && canManage) {
        const r = await getAllBookings({ status: statusFilter || undefined });
        if (!alive) return;
        setLoadingBk(false);
        if (r.success) setAllBookings(r.data);
        else setBkError(r.error);
      } else if (tab === "today" && canToday) {
        setLoadingTdy(true);
        const r = await getTodayBookings();
        if (!alive) return;
        setLoadingBk(false); setLoadingTdy(false);
        if (r.success) setTodayBookings(r.data);
        else setBkError(r.error);
      }
    };
    load();
    return () => { alive = false; };
  }, [tab, refreshBk, statusFilter, canManage, canToday]);

  // ── Mutation handlers ─────────────────────────────────────────────────────

  const handleCreateFacility = useCallback(async (p: CreateFacilityRequest) => {
    const r = await createFacility(p);
    if (r.success) { setFlash("Facility added."); setRefreshFac(k => k + 1); }
    return { success: r.success, error: r.success ? undefined : r.error };
  }, []);

  const handleEditFacility = useCallback(async (p: CreateFacilityRequest) => {
    if (!editFacility) return { success: false, error: "No facility." };
    const r = await updateFacility(editFacility.id, p);
    if (r.success) { setFlash("Facility updated."); setRefreshFac(k => k + 1); }
    return { success: r.success, error: r.success ? undefined : r.error };
  }, [editFacility]);

  async function handleToggle(f: Facility) {
    const r = await toggleFacility(f.id);
    if (r.success) { setFlash(r.message); setRefreshFac(k => k + 1); }
    else setFacError(r.error);
  }

  const handleMaintenance = useCallback(async (p: MaintenanceModeRequest) => {
    if (!maintFacility) return { success: false, error: "No facility." };
    const r = await setMaintenanceMode(maintFacility.id, p);
    if (r.success) { setFlash(r.message); setRefreshFac(k => k + 1); }
    return { success: r.success, error: r.success ? undefined : r.error };
  }, [maintFacility]);

  const handleBook = useCallback(async (p: CreateBookingRequest) => {
    const r = await createBooking(p);
    if (r.success) {
      setFlash(r.message);
      setBookFacility(null);
      setRefreshBk(k => k + 1);
    }
    return { success: r.success, error: r.success ? undefined : r.error };
  }, []);

  async function handleApprove(id: string, approve: boolean, reason?: string) {
    const r = await approveBooking(id, { approve, reason });
    if (r.success) { setFlash(approve ? "Booking approved." : "Booking rejected."); setRefreshBk(k => k + 1); }
    else setBkError(r.error);
  }

  const handleCancelConfirm = useCallback(async (reason: string) => {
    if (!cancelBooking_) return { success: false, error: "No booking." };
    const r = await cancelBooking(cancelBooking_.id, { reason });
    if (r.success) {
      setFlash("Booking cancelled."); setCancelBooking_(null);
      setRefreshBk(k => k + 1);
    }
    return { success: r.success, error: r.success ? undefined : r.error };
  }, [cancelBooking_]);

  async function handleComplete(id: string) {
    const r = await completeBooking(id);
    if (r.success) { setFlash("Booking completed."); setRefreshBk(k => k + 1); }
    else setBkError(r.error);
  }

  // ── Booking list for current tab ──────────────────────────────────────────
  const bookingList = tab === "all-bookings" ? allBookings
                    : tab === "today"        ? todayBookings
                    : myBookings;

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="facilities-page">

      {/* Header */}
      <div className="fac-header">
        <div>
          <h1>Facility Booking</h1>
          <p>Book and manage shared amenities</p>
        </div>
        {canManage && (
          <div className="fac-header__actions">
            <button className="fac-btn fac-btn--primary" onClick={() => setShowCreate(true)}>
              + Add Facility
            </button>
          </div>
        )}
      </div>

      {/* Stats */}
      {canStats && stats && (
        <div className="fac-stats">
          <div className="fac-stat fac-stat--blue">
            <span className="fac-stat__value">{stats.totalFacilities}</span>
            <span className="fac-stat__label">Total</span>
          </div>
          <div className="fac-stat fac-stat--green">
            <span className="fac-stat__value">{stats.activeFacilities}</span>
            <span className="fac-stat__label">Active</span>
          </div>
          <div className="fac-stat fac-stat--amber">
            <span className="fac-stat__value">{stats.underMaintenance}</span>
            <span className="fac-stat__label">Maintenance</span>
          </div>
          <div className="fac-stat fac-stat--indigo">
            <span className="fac-stat__value">{stats.totalBookingsThisMonth}</span>
            <span className="fac-stat__label">Bookings / Mo</span>
          </div>
          <div className="fac-stat fac-stat--amber">
            <span className="fac-stat__value">{stats.pendingApprovalCount}</span>
            <span className="fac-stat__label">Pending</span>
          </div>
          <div className="fac-stat fac-stat--green">
            <span className="fac-stat__value">{fmtCurrency(stats.revenueThisMonth)}</span>
            <span className="fac-stat__label">Revenue / Mo</span>
          </div>
        </div>
      )}

      {/* Flash */}
      {flash && (
        <div className="fac-banner fac-banner--success">✓ {flash}</div>
      )}

      {/* Tabs */}
      <div className="fac-tabs">
        <button className={`fac-tab${tab === "facilities" ? " fac-tab--active" : ""}`}
          onClick={() => setTab("facilities")}>
          Facilities
        </button>
        <button className={`fac-tab${tab === "my-bookings" ? " fac-tab--active" : ""}`}
          onClick={() => setTab("my-bookings")}>
          My Bookings
        </button>
        {canManage && (
          <button className={`fac-tab${tab === "all-bookings" ? " fac-tab--active" : ""}`}
            onClick={() => setTab("all-bookings")}>
            All Bookings
          </button>
        )}
        {canToday && (
          <button className={`fac-tab${tab === "today" ? " fac-tab--active" : ""}`}
            onClick={() => setTab("today")}>
            Today
          </button>
        )}
      </div>

      {/* ── FACILITIES TAB ─────────────────────────────────────────────────── */}
      {tab === "facilities" && (
        <>
          <div className="fac-filters">
            <select value={catFilter} onChange={e => setCatFilter(e.target.value)}>
              <option value="">All Categories</option>
              <option value="sports">Sports</option>
              <option value="social">Social</option>
              <option value="wellness">Wellness</option>
              <option value="outdoor">Outdoor</option>
              <option value="general">General</option>
            </select>
          </div>

          {facError && (
            <div className="fac-banner fac-banner--error">
              <span style={{ flex:1 }}>⚠ {facError}</span>
              <button className="fac-btn fac-btn--outline fac-btn--sm"
                onClick={() => setRefreshFac(k => k + 1)}>Retry</button>
            </div>
          )}

          {loadingFac && (
            <div className="fac-grid">
              {[1,2,3].map(i => <div key={i} className="fac-skel" style={{ height: 240 }} />)}
            </div>
          )}

          {!loadingFac && !facError && facilities.length === 0 && (
            <div className="fac-empty">
              <div className="fac-empty__icon">🏢</div>
              <p className="fac-empty__text">No facilities found.</p>
              {canManage && (
                <button className="fac-btn fac-btn--primary" style={{ marginTop:16 }}
                  onClick={() => setShowCreate(true)}>
                  Add first facility
                </button>
              )}
            </div>
          )}

          {!loadingFac && facilities.length > 0 && (
            <div className="fac-grid">
              {facilities.map(f => (
                <div key={f.id}
                  className={["fac-card", !f.isActive ? "fac-card--inactive" : "", f.isUnderMaintenance ? "fac-card--maintenance" : ""].join(" ").trim()}>

                  <div className="fac-card__top">
                    <div className="fac-card__icon">{facilityIcon(f)}</div>
                    <div className="fac-card__badges">
                      <span className={`fac-cat fac-cat--${f.category}`}>{f.category}</span>
                      {!f.isActive && <span className="fac-badge fac-badge--inactive">Inactive</span>}
                      {f.isUnderMaintenance && <span className="fac-badge fac-badge--maint">Maintenance</span>}
                      {f.requiresApproval && <span className="fac-badge fac-badge--approval">Approval Req.</span>}
                    </div>
                  </div>

                  <p className="fac-card__name">{f.name}</p>
                  {f.description && <p className="fac-card__desc">{f.description}</p>}

                  <div className="fac-card__meta">
                    <div className="fac-meta-row">
                      <span className="icon">⏰</span>
                      <span>{fmtTime(f.availableFrom)} – {fmtTime(f.availableTo)}</span>
                    </div>
                    <div className="fac-meta-row">
                      <span className="icon">👥</span>
                      <span>Capacity: {f.capacity}</span>
                    </div>
                    <div className="fac-meta-row">
                      <span className="icon">💰</span>
                      <span>
                        {f.bookingFeePerHour === 0
                          ? <span className="fac-badge fac-badge--free">Free</span>
                          : <>{fmtCurrency(f.bookingFeePerHour)}/hr</>
                        }
                      </span>
                    </div>
                    {f.peakHoursFrom && f.peakHoursTo && (
                      <div className="fac-meta-row">
                        <span className="icon">⚡</span>
                        <span>Peak: {fmtTime(f.peakHoursFrom)} – {fmtTime(f.peakHoursTo)} ({f.peakHourMultiplier}×)</span>
                      </div>
                    )}
                    {f.securityDeposit > 0 && (
                      <div className="fac-meta-row">
                        <span className="icon">🔒</span>
                        <span>Deposit: {fmtCurrency(f.securityDeposit)}</span>
                      </div>
                    )}
                  </div>

                  {f.isUnderMaintenance && f.maintenanceNote && (
                    <div className="fac-card__maint">
                      🔧 {f.maintenanceNote}
                      {f.maintenanceUntil && <span> · Until {fmtDate(f.maintenanceUntil.slice(0,10))}</span>}
                    </div>
                  )}

                  <div className="fac-card__actions">
                    {canBook && f.isActive && !f.isUnderMaintenance && (
                      <button className="fac-btn fac-btn--primary" style={{ flex:1 }}
                        onClick={() => setBookFacility(f)}>
                        Book Now
                      </button>
                    )}
                    {canManage && (
                      <>
                        <button className="fac-btn fac-btn--outline fac-btn--sm"
                          onClick={() => { setEditFacility(f); }}>
                          Edit
                        </button>
                        <button className={`fac-btn fac-btn--outline fac-btn--sm${f.isUnderMaintenance ? " fac-btn--success" : " fac-btn--amber"}`}
                          onClick={() => setMaintFacility(f)}>
                          {f.isUnderMaintenance ? "Clear Maint." : "Maintenance"}
                        </button>
                        <button className={`fac-btn fac-btn--sm ${f.isActive ? "fac-btn--danger" : "fac-btn--success"}`}
                          onClick={() => handleToggle(f)}>
                          {f.isActive ? "Disable" : "Enable"}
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

      {/* ── BOOKINGS TABS ──────────────────────────────────────────────────── */}
      {tab !== "facilities" && (
        <>
          <div className="fac-filters">
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              <option value="">All Statuses</option>
              <option value="pending_approval">Pending Approval</option>
              <option value="confirmed">Confirmed</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
              <option value="rejected">Rejected</option>
            </select>
            <button className="fac-btn fac-btn--outline fac-btn--sm"
              onClick={() => setRefreshBk(k => k + 1)}>
              ↺ Refresh
            </button>
          </div>

          {bkError && (
            <div className="fac-banner fac-banner--error">
              <span style={{ flex:1 }}>⚠ {bkError}</span>
              <button className="fac-btn fac-btn--outline fac-btn--sm"
                onClick={() => setRefreshBk(k => k + 1)}>Retry</button>
            </div>
          )}

          {(loadingBk || loadingTdy) && (
            <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
              {[1,2,3].map(i => <div key={i} className="fac-skel" style={{ height:52, borderRadius:8 }} />)}
            </div>
          )}

          {!loadingBk && !loadingTdy && !bkError && bookingList.length === 0 && (
            <div className="fac-empty">
              <div className="fac-empty__icon">📅</div>
              <p className="fac-empty__text">No bookings found.</p>
              {canBook && tab === "my-bookings" && (
                <button className="fac-btn fac-btn--primary" style={{ marginTop:16 }}
                  onClick={() => setTab("facilities")}>
                  Browse Facilities
                </button>
              )}
            </div>
          )}

          {!loadingBk && !loadingTdy && bookingList.length > 0 && (
            <div className="fac-table-wrap">
              <table className="fac-table">
                <thead>
                  <tr>
                    <th>Facility</th>
                    <th>Date</th>
                    <th>Time</th>
                    {(tab === "all-bookings" || tab === "today") && <th>Booked By</th>}
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {bookingList.map(b => (
                    <tr key={b.id}>
                      <td>
                        <div style={{ fontWeight:600 }}>{b.facilityName}</div>
                        {b.facilityCategory && (
                          <span className={`fac-cat fac-cat--${b.facilityCategory}`} style={{ marginTop:3, display:"inline-block" }}>
                            {b.facilityCategory}
                          </span>
                        )}
                      </td>
                      <td>{fmtDate(b.bookingDate)}</td>
                      <td style={{ whiteSpace:"nowrap" }}>{fmtTime(b.startTime)} – {fmtTime(b.endTime)}</td>
                      {(tab === "all-bookings" || tab === "today") && <td>{b.bookedByName}</td>}
                      <td>{b.totalAmount > 0 ? fmtCurrency(b.totalAmount) : "Free"}</td>
                      <td>
                        <span className={`status-badge status-badge--${b.status}`}>
                          {statusIcon(b.status)} {statusLabel(b.status)}
                        </span>
                      </td>
                      <td>
                        <div style={{ display:"flex", gap:4, flexWrap:"wrap" }}>
                          <button className="fac-btn fac-btn--outline fac-btn--xs"
                            onClick={() => setViewBooking(b)}>
                            View
                          </button>
                          {canManage && b.status === "pending_approval" && (
                            <button className="fac-btn fac-btn--success fac-btn--xs"
                              onClick={() => handleApprove(b.id, true)}>
                              Approve
                            </button>
                          )}
                          {(canManage || b.bookedByUserId === currentUser.id) &&
                            (b.status === "confirmed" || b.status === "pending_approval") && (
                            <button className="fac-btn fac-btn--danger fac-btn--xs"
                              onClick={() => setCancelBooking_(b)}>
                              Cancel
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

      {/* ── Modals ─────────────────────────────────────────────────────────── */}
      {showCreate && (
        <FacilityFormModal mode="create" initial={blankFacilityForm()}
          onClose={() => setShowCreate(false)} onSave={handleCreateFacility} />
      )}

      {editFacility && (
        <FacilityFormModal mode="edit"
          initial={{
            name:                     editFacility.name,
            description:              editFacility.description,
            category:                 editFacility.category,
            capacity:                 editFacility.capacity,
            bookingFeePerHour:        editFacility.bookingFeePerHour,
            peakHourMultiplier:       editFacility.peakHourMultiplier,
            peakHoursFrom:            editFacility.peakHoursFrom ?? undefined,
            peakHoursTo:              editFacility.peakHoursTo   ?? undefined,
            securityDeposit:          editFacility.securityDeposit,
            guestChargePerHead:       editFacility.guestChargePerHead,
            maxGuestsAllowed:         editFacility.maxGuestsAllowed,
            availableFrom:            editFacility.availableFrom,
            availableTo:              editFacility.availableTo,
            maxAdvanceBookingDays:    editFacility.maxAdvanceBookingDays,
            minAdvanceBookingHours:   editFacility.minAdvanceBookingHours,
            maxBookingsPerMonth:      editFacility.maxBookingsPerMonth,
            minGapBetweenBookingsDays:editFacility.minGapBetweenBookingsDays,
            requiresApproval:         editFacility.requiresApproval,
          }}
          onClose={() => setEditFacility(null)}
          onSave={handleEditFacility} />
      )}

      {maintFacility && (
        <MaintenanceModal facility={maintFacility}
          onClose={() => setMaintFacility(null)} onSave={handleMaintenance} />
      )}

      {bookFacility && (
        <BookingModal facility={bookFacility}
          onClose={() => setBookFacility(null)} onBook={handleBook} />
      )}

      {viewBooking && (
        <BookingDetailModal
          booking={viewBooking}
          canManage={canManage}
          currentUser={currentUser}
          onClose={() => setViewBooking(null)}
          onApprove={handleApprove}
          onCancel={b => setCancelBooking_(b)}
          onComplete={handleComplete} />
      )}

      {cancelBooking_ && (
        <CancelModal booking={cancelBooking_}
          onClose={() => setCancelBooking_(null)}
          onConfirm={handleCancelConfirm} />
      )}

    </div>
  );
}
