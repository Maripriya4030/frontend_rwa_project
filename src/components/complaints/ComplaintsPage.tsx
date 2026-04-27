// =============================================================================
// components/complaints/ComplaintsPage.tsx — Module 4: Complaints Management
//
// Admin / committee view : all complaints, status updates, assignment notes
// Resident / Tenant view : own complaints, create new complaint
//
// APIs used (Complete API List):
//   GET    /api/complaints?status=&priority=&category=&page=&pageSize=
//   GET    /api/complaints/{id}
//   POST   /api/complaints
//   PUT    /api/complaints/{id}   (SA PR SE CM — status / assign / resolve)
//   DELETE /api/complaints/{id}   (SA only)
// =============================================================================

import { useEffect, useRef, useState } from "react";
import {
  getComplaints,
  getComplaint,
  createComplaint,
  updateComplaint,
  deleteComplaint,
} from "../../services/complaintsService";
import type {
  Complaint,
  ComplaintStatus,
  ComplaintPriority,
  ComplaintCategory,
  CreateComplaintRequest,
} from "../../types/complaints";
import type { AuthUser } from "../../types/auth";
import "./complaints.css";

// ── Props ─────────────────────────────────────────────────────────────────────
interface Props {
  currentUser: AuthUser;
}

// ── Role helpers ──────────────────────────────────────────────────────────────
const ADMIN_ROLES = new Set([
  "superadmin", "president", "secretary", "treasurer", "committee_member",
]);

const PAGE_SIZE = 12;

// ── Label helpers ─────────────────────────────────────────────────────────────
function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

function initials(name: string) {
  return name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
}

const STATUS_LABELS: Record<ComplaintStatus, string> = {
  open:        "Open",
  assigned:    "Assigned",
  in_progress: "In Progress",
  resolved:    "Resolved",
  closed:      "Closed",
};

const PRIORITY_LABELS: Record<ComplaintPriority, string> = {
  critical: "Critical",
  high:     "High",
  medium:   "Medium",
  low:      "Low",
};

const CATEGORY_LABELS: Record<ComplaintCategory, string> = {
  plumbing:     "Plumbing",
  electrical:   "Electrical",
  elevator:     "Elevator",
  security:     "Security",
  housekeeping: "Housekeeping",
  noise:        "Noise",
  parking:      "Parking",
  internet:     "Internet",
  other:        "Other",
};

// ── Create Complaint Modal ────────────────────────────────────────────────────
interface CreateModalProps {
  onClose:   () => void;
  onCreated: () => void;
}

function CreateComplaintModal({ onClose, onCreated }: CreateModalProps) {
  const [form, setForm] = useState<CreateComplaintRequest>({
    title:       "",
    description: "",
    category:    "other",
    priority:    "medium",
  });
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState<string | null>(null);
  const overlayRef          = useRef<HTMLDivElement>(null);

  function set<K extends keyof CreateComplaintRequest>(k: K, v: CreateComplaintRequest[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!form.title.trim())       { setError("Title is required."); return; }
    if (!form.description.trim()) { setError("Description is required."); return; }
    setSaving(true); setError(null);
    const result = await createComplaint(form);
    setSaving(false);
    if (result.success) {
      onCreated();
      onClose();
    } else {
      setError(result.error);
    }
  }

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [onClose]);

  return (
    <div
      className="c-modal-overlay"
      ref={overlayRef}
      onClick={(e) => { if (e.target === overlayRef.current) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-complaint-title"
    >
      <div className="c-modal">
        <div className="c-modal__header">
          <h2 className="c-modal__title" id="create-complaint-title">
            Raise a Complaint
          </h2>
          <button className="c-modal__close" onClick={onClose} aria-label="Close">×</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="c-modal__body">
            {error && <div className="c-banner c-banner--error">{error}</div>}

            <div className="c-form-field">
              <label htmlFor="cc-title">Title *</label>
              <input
                id="cc-title"
                type="text"
                placeholder="Brief description of the issue…"
                value={form.title}
                onChange={(e) => set("title", e.target.value)}
                required
                maxLength={120}
              />
            </div>

            <div className="c-form-row">
              <div className="c-form-field">
                <label htmlFor="cc-category">Category *</label>
                <select
                  id="cc-category"
                  value={form.category}
                  onChange={(e) => set("category", e.target.value as ComplaintCategory)}
                >
                  {(Object.keys(CATEGORY_LABELS) as ComplaintCategory[]).map((c) => (
                    <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
                  ))}
                </select>
              </div>

              <div className="c-form-field">
                <label htmlFor="cc-priority">Priority</label>
                <select
                  id="cc-priority"
                  value={form.priority}
                  onChange={(e) => set("priority", e.target.value as ComplaintPriority)}
                >
                  {(Object.keys(PRIORITY_LABELS) as ComplaintPriority[]).map((p) => (
                    <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="c-form-field">
              <label htmlFor="cc-desc">Description *</label>
              <textarea
                id="cc-desc"
                placeholder="Describe the issue in detail…"
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                required
                rows={4}
              />
            </div>
          </div>

          <div className="c-modal__footer">
            <button type="button" className="c-btn c-btn--outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="c-btn c-btn--primary" disabled={saving}>
              {saving ? <><span className="c-spinner" /> Submitting…</> : "Submit Complaint"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Detail Slide-Over Panel ───────────────────────────────────────────────────
interface DetailPanelProps {
  complaintId:   string;
  isAdmin:       boolean;
  isSuperAdmin:  boolean;
  onClose:       () => void;
  onUpdated:     () => void;
  onDeleted:     () => void;
}

function DetailPanel({
  complaintId, isAdmin, isSuperAdmin, onClose, onUpdated, onDeleted,
}: DetailPanelProps) {
  const [detail,     setDetail]     = useState<Complaint | null>(null);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState<string | null>(null);
  const [newStatus,  setNewStatus]  = useState<ComplaintStatus>("open");
  const [assignedTo, setAssignedTo] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deleting,   setDeleting]   = useState(false);
  const [actionMsg,  setActionMsg]  = useState<string | null>(null);
  const [actionErr,  setActionErr]  = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(null);
    getComplaint(complaintId).then((result) => {
      if (cancelled) return;
      setLoading(false);
      if (result.success) {
        setDetail(result.data);
        setNewStatus(result.data.status);
        setAssignedTo(result.data.assignedTo ?? "");
      } else {
        setError(result.error);
      }
    });
    return () => { cancelled = true; };
  }, [complaintId]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [onClose]);

  async function handleStatusUpdate() {
    if (!detail) return;
    setSubmitting(true); setActionMsg(null); setActionErr(null);
    // PUT /api/complaints/{id} — updates status, assignment, and optional note
    const result = await updateComplaint(detail.id, {
      status:     newStatus,
      assignedTo: assignedTo || undefined,
      note:       statusNote || undefined,
    });
    setSubmitting(false);
    if (result.success) {
      setActionMsg(result.message);
      setStatusNote("");
      onUpdated();
      const refreshed = await getComplaint(detail.id);
      if (refreshed.success) { setDetail(refreshed.data); setNewStatus(refreshed.data.status); }
    } else {
      setActionErr(result.error);
    }
  }

  async function handleDelete() {
    if (!detail || !window.confirm("Permanently delete this complaint?")) return;
    setDeleting(true);
    const result = await deleteComplaint(detail.id);
    setDeleting(false);
    if (result.success) { onDeleted(); onClose(); }
    else setActionErr(result.error);
  }

  return (
    <>
      <div className="c-detail-overlay" onClick={onClose} aria-hidden="true" />
      <aside className="c-detail-panel" role="complementary" aria-label="Complaint details">
        <div className="c-detail-header">
          <h2 className="c-detail-header__title">Complaint Details</h2>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            {isSuperAdmin && detail && (
              <button
                className="c-btn c-btn--outline"
                style={{ fontSize: 12, padding: "4px 10px", color: "#dc2626", borderColor: "#fca5a5" }}
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? "…" : "Delete"}
              </button>
            )}
            <button className="c-detail-close" onClick={onClose} aria-label="Close panel">×</button>
          </div>
        </div>

        <div className="c-detail-body">
          {loading && (
            <div>
              {[1, 2, 3].map((i) => (
                <div key={i} className="complaint-skel"
                  style={{ height: 28, marginBottom: 12, borderRadius: 6 }} />
              ))}
            </div>
          )}

          {error && !loading && (
            <div className="c-banner c-banner--error">{error}</div>
          )}

          {detail && !loading && (
            <>
              {/* ── Overview ─────────────────────────────────────────────── */}
              <div className="c-detail-section">
                <p className="c-detail-section__title">Overview</p>
                <h3 style={{
                  margin: "0 0 6px", fontSize: 15, fontWeight: 700,
                  color: "var(--text-strong,#111827)",
                  fontFamily: "var(--sans,system-ui,sans-serif)",
                }}>
                  {detail.title}
                </h3>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
                  <span className={`c-status c-status--${detail.status}`}>
                    {STATUS_LABELS[detail.status]}
                  </span>
                  <span className={`c-priority c-priority--${detail.priority}`}>
                    {PRIORITY_LABELS[detail.priority]}
                  </span>
                  <span className="c-category">{CATEGORY_LABELS[detail.category]}</span>
                </div>
                <p className="c-detail-desc">{detail.description}</p>
              </div>

              {/* ── Details row ──────────────────────────────────────────── */}
              <div className="c-detail-section">
                <p className="c-detail-section__title">Info</p>
                <div className="c-detail-row">
                  <div className="c-detail-field">
                    <div className="c-detail-field__label">Flat</div>
                    <div className="c-detail-field__value">
                      {detail.flatNumber} · {detail.blockName}
                    </div>
                  </div>
                  <div className="c-detail-field">
                    <div className="c-detail-field__label">Raised by</div>
                    <div className="c-detail-field__value">{detail.ownerName}</div>
                  </div>
                </div>
                <div className="c-detail-row">
                  <div className="c-detail-field">
                    <div className="c-detail-field__label">Created</div>
                    <div className="c-detail-field__value">{fmtDate(detail.createdAt)}</div>
                  </div>
                  <div className="c-detail-field">
                    <div className="c-detail-field__label">Last updated</div>
                    <div className="c-detail-field__value">{fmtDate(detail.updatedAt)}</div>
                  </div>
                </div>
                {detail.assignedTo && (
                  <div className="c-detail-field">
                    <div className="c-detail-field__label">Assigned to</div>
                    <div className="c-detail-field__value">{detail.assignedTo}</div>
                  </div>
                )}
                {detail.resolvedAt && (
                  <div className="c-detail-field">
                    <div className="c-detail-field__label">Resolved on</div>
                    <div className="c-detail-field__value">{fmtDate(detail.resolvedAt)}</div>
                  </div>
                )}
              </div>

              {/* ── Status update (admin only) ────────────────────────────── */}
              {isAdmin && (
                <div className="c-detail-section">
                  <p className="c-detail-section__title">Update Status</p>
                  {actionMsg && <div className="c-banner c-banner--success" style={{ marginBottom: 8 }}>{actionMsg}</div>}
                  {actionErr && <div className="c-banner c-banner--error"   style={{ marginBottom: 8 }}>{actionErr}</div>}

                  <div className="c-status-form">
                    <select
                      value={newStatus}
                      onChange={(e) => setNewStatus(e.target.value as ComplaintStatus)}
                    >
                      {(Object.keys(STATUS_LABELS) as ComplaintStatus[]).map((s) => (
                        <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                      ))}
                    </select>
                    <button
                      className="c-btn c-btn--primary c-btn--sm"
                      onClick={handleStatusUpdate}
                      disabled={submitting || newStatus === detail.status}
                    >
                      {submitting ? <span className="c-spinner" /> : "Update"}
                    </button>
                  </div>

                  <div className="c-form-field" style={{ marginTop: 8 }}>
                    <label htmlFor="assign-to">Assign to (optional)</label>
                    <input
                      id="assign-to"
                      type="text"
                      placeholder="Staff name or department…"
                      value={assignedTo}
                      onChange={(e) => setAssignedTo(e.target.value)}
                    />
                  </div>

                  <div className="c-form-field">
                    <label htmlFor="status-note">Update note (optional)</label>
                    <textarea
                      id="status-note"
                      placeholder="What action was taken?"
                      value={statusNote}
                      onChange={(e) => setStatusNote(e.target.value)}
                      rows={2}
                    />
                  </div>
                </div>
              )}

              {/* ── Activity / Comments (read-only — notes added via status updates) */}
              {detail.comments.length > 0 && (
                <div className="c-detail-section">
                  <p className="c-detail-section__title">
                    Activity ({detail.comments.length})
                  </p>
                  {detail.comments.map((c) => (
                    <div key={c.id} className="c-comment">
                      <div className="c-comment__avatar">{initials(c.authorName)}</div>
                      <div className="c-comment__body">
                        <span className="c-comment__author">{c.authorName}</span>
                        <span className="c-comment__role">{c.authorRole}</span>
                        <span className="c-comment__time">{fmtDate(c.createdAt)}</span>
                        <p className="c-comment__text">{c.content}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </aside>
    </>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────────
export default function ComplaintsPage({ currentUser }: Props) {
  const isAdmin      = ADMIN_ROLES.has(currentUser.role);
  const isSuperAdmin = currentUser.role === "superadmin";

  // ── State ──────────────────────────────────────────────────────────────────
  const [complaints,      setComplaints]      = useState<Complaint[]>([]);
  const [total,           setTotal]           = useState(0);
  const [currentPage,     setCurrentPage]     = useState(1);
  const [filterStatus,    setFilterStatus]    = useState("");
  const [filterPriority,  setFilterPriority]  = useState("");
  const [filterCategory,  setFilterCategory]  = useState("");
  const [loading,         setLoading]         = useState(true);
  const [apiError,        setApiError]        = useState<string | null>(null);
  const [showCreate,      setShowCreate]      = useState(false);
  const [selectedId,      setSelectedId]      = useState<string | null>(null);

  // Filter change helpers that reset page
  function changeStatus(s: string)   { setFilterStatus(s);   setCurrentPage(1); }
  function changePriority(p: string) { setFilterPriority(p); setCurrentPage(1); }
  function changeCategory(c: string) { setFilterCategory(c); setCurrentPage(1); }

  // Keep a ref so we can trigger a refetch from event handlers
  const refetchRef = useRef<() => void>(() => {});

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setApiError(null);

      const result = await getComplaints({
        status:   filterStatus   || undefined,
        priority: filterPriority || undefined,
        category: filterCategory || undefined,
        page:     currentPage,
        pageSize: PAGE_SIZE,
      });

      if (cancelled) return;
      setLoading(false);

      if (result.success) {
        setComplaints(result.data.data);
        setTotal(result.data.total);
      } else {
        setApiError(result.error);
        setComplaints([]);
        setTotal(0);
      }
    }

    refetchRef.current = () => load();
    load();
    return () => { cancelled = true; };
  }, [currentPage, filterStatus, filterPriority, filterCategory]);

  // ── Derived stats ──────────────────────────────────────────────────────────
  const openCount     = complaints.filter((c) => c.status === "open").length;
  const progressCount = complaints.filter(
    (c) => c.status === "assigned" || c.status === "in_progress",
  ).length;
  const resolvedCount = complaints.filter(
    (c) => c.status === "resolved" || c.status === "closed",
  ).length;

  // ── Pagination ─────────────────────────────────────────────────────────────
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function renderPagination() {
    if (totalPages <= 1) return null;
    const start = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
    const end   = Math.min(totalPages, start + 4);
    const pages = Array.from({ length: end - start + 1 }, (_, i) => start + i);

    return (
      <div className="complaints-pagination">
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

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="complaints-page">

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="complaints-header">
        <div>
          <h1>{isAdmin ? "Complaints Management" : "My Complaints"}</h1>
          <p>
            {isAdmin
              ? "Review, assign, and resolve resident complaints."
              : "Track the status of complaints you have raised."}
          </p>
        </div>
        {!isAdmin && (
          <button
            className="c-btn c-btn--primary"
            onClick={() => setShowCreate(true)}
          >
            + Raise Complaint
          </button>
        )}
      </div>

      {/* ── API error banner ────────────────────────────────────────────── */}
      {apiError && (
        <div className="c-banner c-banner--warn" style={{
          display: "flex", alignItems: "center", gap: 10,
        }}>
          <span>⚠️</span>
          <span style={{ flex: 1 }}>
            Could not load complaints — <em>{apiError}</em>.
          </span>
          <button
            className="c-btn c-btn--outline c-btn--sm"
            onClick={() => refetchRef.current()}
          >
            Retry
          </button>
        </div>
      )}

      {/* ── Stat bar ────────────────────────────────────────────────────── */}
      {!loading && !apiError && (
        <div className="complaints-stats">
          <div className="cstat cstat--open">
            <div className="cstat__value">{openCount}</div>
            <div className="cstat__label">Open</div>
          </div>
          <div className="cstat cstat--progress">
            <div className="cstat__value">{progressCount}</div>
            <div className="cstat__label">In Progress</div>
          </div>
          <div className="cstat cstat--resolved">
            <div className="cstat__value">{resolvedCount}</div>
            <div className="cstat__label">Resolved</div>
          </div>
          <div className="cstat cstat--total">
            <div className="cstat__value">{total}</div>
            <div className="cstat__label">Total (filtered)</div>
          </div>
        </div>
      )}

      {/* ── Filters ─────────────────────────────────────────────────────── */}
      <div className="complaints-filters">
        <label htmlFor="cf-status">Status</label>
        <select id="cf-status" value={filterStatus} onChange={(e) => changeStatus(e.target.value)}>
          <option value="">All</option>
          {(Object.keys(STATUS_LABELS) as ComplaintStatus[]).map((s) => (
            <option key={s} value={s}>{STATUS_LABELS[s]}</option>
          ))}
        </select>

        <label htmlFor="cf-priority">Priority</label>
        <select id="cf-priority" value={filterPriority} onChange={(e) => changePriority(e.target.value)}>
          <option value="">All</option>
          {(Object.keys(PRIORITY_LABELS) as ComplaintPriority[]).map((p) => (
            <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>
          ))}
        </select>

        <label htmlFor="cf-category">Category</label>
        <select id="cf-category" value={filterCategory} onChange={(e) => changeCategory(e.target.value)}>
          <option value="">All</option>
          {(Object.keys(CATEGORY_LABELS) as ComplaintCategory[]).map((c) => (
            <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
          ))}
        </select>
      </div>

      {/* ── List ────────────────────────────────────────────────────────── */}
      {loading ? (
        <div className="complaints-list">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="complaint-skel"
              style={{ height: 88, borderRadius: 12 }} />
          ))}
        </div>
      ) : complaints.length === 0 ? (
        <div className="complaints-empty">
          <div className="complaints-empty__icon">📋</div>
          <p className="complaints-empty__title">
            {apiError ? "Backend not connected" : "No complaints found"}
          </p>
          <p className="complaints-empty__sub">
            {apiError
              ? "Start the backend server to see complaints."
              : filterStatus || filterPriority || filterCategory
              ? "Try adjusting your filters."
              : isAdmin
              ? "No complaints have been raised yet."
              : "You haven't raised any complaints yet."}
          </p>
          {!isAdmin && !apiError && (
            <button
              className="c-btn c-btn--primary"
              style={{ marginTop: 16 }}
              onClick={() => setShowCreate(true)}
            >
              + Raise Complaint
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="complaints-list">
            {complaints.map((c) => (
              <div
                key={c.id}
                className="complaint-card"
                onClick={() => setSelectedId(c.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setSelectedId(c.id); }}
                aria-label={`View complaint: ${c.title}`}
              >
                {/* Priority color bar */}
                <div className={`complaint-card__priority cc-priority--${c.priority}`} />

                <div className="complaint-card__body">
                  <div className="complaint-card__top">
                    <h3 className="complaint-card__title">{c.title}</h3>
                    <div className="complaint-card__badges">
                      <span className={`c-status c-status--${c.status}`}>
                        {STATUS_LABELS[c.status]}
                      </span>
                      <span className={`c-priority c-priority--${c.priority}`}>
                        {PRIORITY_LABELS[c.priority]}
                      </span>
                    </div>
                  </div>

                  <div className="complaint-card__meta">
                    {isAdmin && (
                      <span style={{ fontWeight: 500 }}>
                        {c.flatNumber} · {c.blockName}
                      </span>
                    )}
                    {isAdmin && <span>·</span>}
                    <span className="c-category">{CATEGORY_LABELS[c.category]}</span>
                    <span>·</span>
                    <span>{c.timeAgo}</span>
                    {c.comments.length > 0 && (
                      <>
                        <span>·</span>
                        <span>💬 {c.comments.length}</span>
                      </>
                    )}
                  </div>

                  <p className="complaint-card__desc">{c.description}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="complaints-footer">
            <span>
              Showing {(currentPage - 1) * PAGE_SIZE + 1}–
              {Math.min(currentPage * PAGE_SIZE, total)} of {total}
            </span>
            {renderPagination()}
          </div>
        </>
      )}

      {/* ── Create Complaint Modal ───────────────────────────────────────── */}
      {showCreate && (
        <CreateComplaintModal
          onClose={() => setShowCreate(false)}
          onCreated={() => { refetchRef.current(); }}
        />
      )}

      {/* ── Detail Slide-Over ────────────────────────────────────────────── */}
      {selectedId && (
        <DetailPanel
          complaintId={selectedId}
          isAdmin={isAdmin}
          isSuperAdmin={isSuperAdmin}
          onClose={() => setSelectedId(null)}
          onUpdated={() => refetchRef.current()}
          onDeleted={() => { setSelectedId(null); refetchRef.current(); }}
        />
      )}
    </div>
  );
}
