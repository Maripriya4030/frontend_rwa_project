// =============================================================================
// NoticesPage.tsx — Module 6: Notices & Community Board
//
// Role-based access:
// ┌─────────────────────────────────────────────────────────────────┐
// │  Action                   │ SA │ PR │ SE │ TR│CM│ RE│ TE│ GU  │
// ├───────────────────────────┼────┼────┼────┼───┼──┼───┼───┼─────┤
// │  View notices             │ ✓  │ ✓  │ ✓  │ ✓ │✓ │ ✓ │ ✓ │ ✓  │
// │  View stats / read-stats  │ ✓  │ ✓  │ ✓  │ ✓ │✓ │   │   │    │
// │  Post / Edit / Delete     │ ✓  │ ✓  │ ✓  │   │  │   │   │    │
// │  Send reminder            │ ✓  │ ✓  │ ✓  │ ✓ │✓ │   │   │    │
// └─────────────────────────────────────────────────────────────────┘
// =============================================================================

import { useEffect, useRef, useState } from "react";
import {
  getNotices,
  getNoticeStats,
  createNotice,
  updateNotice,
  deleteNotice,
  markNoticeRead,
  sendReminder,
} from "../../services/noticesService";
import type {
  Notice,
  NoticeCategory,
  NoticePriority,
  TargetAudience,
  NoticeStats,
  NoticeResult,
  CreateNoticeRequest,
} from "../../types/notices";
import type { AuthUser } from "../../types/auth";
import "./notices.css";

interface Props { currentUser: AuthUser; }

// ── Role sets ─────────────────────────────────────────────────────────────────
const CAN_MANAGE   = new Set(["superadmin", "president", "secretary"]);
const CAN_SEE_STATS = new Set(["superadmin", "president", "secretary", "treasurer", "committee_member"]);

// ── Category config ───────────────────────────────────────────────────────────
const CATEGORIES: NoticeCategory[] = [
  "general", "urgent", "maintenance", "finance", "security", "community",
];

const CAT_LABEL: Record<NoticeCategory, string> = {
  general:     "General",
  urgent:      "Urgent",
  maintenance: "Maintenance",
  finance:     "Finance",
  security:    "Security",
  community:   "Community",
};

const CAT_COLOR: Record<NoticeCategory, string> = {
  general:     "#2563eb",
  urgent:      "#dc2626",
  maintenance: "#d97706",
  finance:     "#059669",
  security:    "#7c3aed",
  community:   "#0891b2",
};

const PRIORITY_COLOR: Record<NoticePriority, string> = {
  normal: "#6b7280",
  urgent: "#dc2626",
};

const AUDIENCE_LABEL: Record<TargetAudience, string> = {
  all:             "All residents",
  owners_only:     "Owners only",
  specific_blocks: "Specific blocks",
  specific_flats:  "Specific flats",
};

// ── Helpers ───────────────────────────────────────────────────────────────────
function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric",
  });
}

function blankForm(): CreateNoticeRequest {
  return {
    title:          "",
    content:        "",
    category:       "general",
    priority:       "normal",
    targetAudience: "all",
    isDraft:        false,
  };
}

// =============================================================================
// Notice Form Modal
// =============================================================================
interface NoticeModalProps {
  mode:    "post" | "edit";
  initial: CreateNoticeRequest;
  onClose: () => void;
  onSave:  (payload: CreateNoticeRequest) => Promise<NoticeResult>;
}

function NoticeModal({ mode, initial, onClose, onSave }: NoticeModalProps) {
  const [form,   setForm]   = useState<CreateNoticeRequest>(initial);
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState<string | null>(null);
  const overlayRef          = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [onClose]);

  function set<K extends keyof CreateNoticeRequest>(k: K, v: CreateNoticeRequest[K]) {
    setForm(f => ({ ...f, [k]: v }));
  }

  async function handleSubmit(e: { preventDefault(): void }) {
    e.preventDefault();
    if (!form.title.trim())   { setError("Title is required.");   return; }
    if (!form.content.trim()) { setError("Content is required."); return; }
    setSaving(true); setError(null);
    const result = await onSave(form);
    setSaving(false);
    if (result.success) onClose();
    else setError(result.error);
  }

  return (
    <div
      className="n-modal-overlay"
      ref={overlayRef}
      onClick={e => { if (e.target === overlayRef.current) onClose(); }}
      role="dialog" aria-modal="true"
    >
      <div className="n-modal">

        <div className="n-modal__header">
          <h2 className="n-modal__title">{mode === "post" ? "Post Notice" : "Edit Notice"}</h2>
          <button className="n-modal__close" onClick={onClose} aria-label="Close">×</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="n-modal__body">

            {error && <div className="n-banner n-banner--error">{error}</div>}

            {/* Title */}
            <div className="n-form-field">
              <label htmlFor="nm-title">Title *</label>
              <input
                id="nm-title" type="text"
                placeholder="Brief subject of the notice…"
                value={form.title}
                onChange={e => set("title", e.target.value)}
                required
              />
            </div>

            {/* Category + Priority row */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div className="n-form-field">
                <label htmlFor="nm-cat">Category</label>
                <select
                  id="nm-cat"
                  value={form.category}
                  onChange={e => set("category", e.target.value as NoticeCategory)}
                >
                  {CATEGORIES.map(c => (
                    <option key={c} value={c}>{CAT_LABEL[c]}</option>
                  ))}
                </select>
              </div>

              <div className="n-form-field">
                <label htmlFor="nm-priority">Priority</label>
                <select
                  id="nm-priority"
                  value={form.priority ?? "normal"}
                  onChange={e => set("priority", e.target.value as NoticePriority)}
                >
                  <option value="normal">Normal</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>

            {/* Target Audience */}
            <div className="n-form-field">
              <label htmlFor="nm-audience">Target Audience</label>
              <select
                id="nm-audience"
                value={form.targetAudience ?? "all"}
                onChange={e => set("targetAudience", e.target.value as TargetAudience)}
              >
                <option value="all">All Residents</option>
                <option value="owners_only">Owners Only</option>
                <option value="specific_blocks">Specific Blocks</option>
                <option value="specific_flats">Specific Flats</option>
              </select>
            </div>

            {/* Content */}
            <div className="n-form-field">
              <label htmlFor="nm-content">Content *</label>
              <textarea
                id="nm-content" rows={5}
                placeholder="Full text of the notice…"
                value={form.content}
                onChange={e => set("content", e.target.value)}
                required
              />
            </div>

            {/* Expires + Draft row */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 12, alignItems: "end" }}>
              <div className="n-form-field" style={{ marginBottom: 0 }}>
                <label htmlFor="nm-exp">
                  Expires On
                  <span style={{ fontWeight: 400, color: "#6b7280" }}> (optional)</span>
                </label>
                <input
                  id="nm-exp" type="date"
                  value={form.expiresAt ?? ""}
                  onChange={e => set("expiresAt", e.target.value || undefined)}
                  min={new Date().toISOString().slice(0, 10)}
                />
              </div>

              <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer", paddingBottom: 2, whiteSpace: "nowrap", fontSize: ".875rem", color: "#374151" }}>
                <input
                  type="checkbox"
                  checked={form.isDraft ?? false}
                  onChange={e => set("isDraft", e.target.checked)}
                />
                Save as draft
              </label>
            </div>

          </div>

          <div className="n-modal__footer">
            <button type="button" className="n-btn n-btn--outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="n-btn n-btn--primary" disabled={saving}>
              {saving
                ? <><span className="n-spinner" /> {mode === "post" ? "Posting…" : "Saving…"}</>
                : mode === "post" ? "Post Notice" : "Save Changes"
              }
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}

// =============================================================================
// Stats Bar (admin / committee only)
// =============================================================================
function StatsBar({ stats }: { stats: NoticeStats }) {
  return (
    <div style={{
      display: "flex", flexWrap: "wrap", gap: 10, padding: "12px 16px",
      background: "#f9fafb", borderRadius: 10, border: "1px solid #e5e7eb",
      marginBottom: 16, fontSize: ".8rem", color: "#374151",
    }}>
      <span style={{ fontWeight: 600, marginRight: 4 }}>Total: {stats.total}</span>
      {Object.entries(stats.byCategory).map(([cat, count]) => (
        <span key={cat} style={{
          background: `${CAT_COLOR[cat as NoticeCategory] ?? "#6b7280"}18`,
          color: CAT_COLOR[cat as NoticeCategory] ?? "#6b7280",
          border: `1px solid ${CAT_COLOR[cat as NoticeCategory] ?? "#6b7280"}40`,
          borderRadius: 6, padding: "2px 8px",
        }}>
          {CAT_LABEL[cat as NoticeCategory] ?? cat}: {count}
        </span>
      ))}
      {stats.byPriority["urgent"] != null && stats.byPriority["urgent"] > 0 && (
        <span style={{
          background: "#fef2f2", color: "#dc2626",
          border: "1px solid #fca5a5", borderRadius: 6, padding: "2px 8px",
        }}>
          Urgent: {stats.byPriority["urgent"]}
        </span>
      )}
    </div>
  );
}

// =============================================================================
// Main Page
// =============================================================================
export default function NoticesPage({ currentUser }: Props) {

  const canManage   = CAN_MANAGE.has(currentUser.role);
  const canSeeStats = CAN_SEE_STATS.has(currentUser.role);

  const [notices,      setNotices]      = useState<Notice[]>([]);
  const [stats,        setStats]        = useState<NoticeStats | null>(null);
  const [loading,      setLoading]      = useState(true);
  const [apiError,     setApiError]     = useState<string | null>(null);
  const [expandedId,   setExpandedId]   = useState<string | null>(null);
  const [deletingId,   setDeletingId]   = useState<string | null>(null);
  const [remindingId,  setRemindingId]  = useState<string | null>(null);
  const [flash,        setFlash]        = useState<string | null>(null);

  // Filters
  const [filterCategory, setFilterCategory] = useState<string>("");
  const [filterPriority, setFilterPriority] = useState<string>("");
  const [showDrafts,     setShowDrafts]     = useState(false);

  // Modal
  const [showPost,   setShowPost]   = useState(false);
  const [editTarget, setEditTarget] = useState<Notice | null>(null);

  const loadRef = useRef<() => void>(() => {});

  // ── Load notices ──────────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true); setApiError(null);

      const [noticesRes, statsRes] = await Promise.all([
        getNotices({
          category:     filterCategory  || undefined,
          priority:     filterPriority  || undefined,
          includeDrafts: showDrafts && canManage ? true : undefined,
        }),
        canSeeStats ? getNoticeStats() : Promise.resolve(null),
      ]);

      if (cancelled) return;
      setLoading(false);

      if (noticesRes.success) {
        setNotices(noticesRes.data);
      } else {
        setApiError(noticesRes.error);
        setNotices([]);
      }

      if (statsRes && statsRes.success) setStats(statsRes.data);
    }

    loadRef.current = load;
    load();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterCategory, filterPriority, showDrafts]);

  // ── Flash auto-dismiss ────────────────────────────────────────────────────
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 3500);
    return () => clearTimeout(t);
  }, [flash]);

  // ── Mark read on expand ───────────────────────────────────────────────────
  async function handleExpand(notice: Notice) {
    const next = expandedId === notice.id ? null : notice.id;
    setExpandedId(next);
    if (next && !notice.isRead) {
      await markNoticeRead(notice.id);
      setNotices(ns => ns.map(n => n.id === notice.id ? { ...n, isRead: true } : n));
    }
  }

  // ── Post ──────────────────────────────────────────────────────────────────
  async function handlePost(payload: CreateNoticeRequest): Promise<NoticeResult> {
    const result = await createNotice(payload);
    if (result.success) {
      setFlash("Notice posted successfully.");
      loadRef.current();
    }
    return result;
  }

  // ── Edit ──────────────────────────────────────────────────────────────────
  async function handleEdit(payload: CreateNoticeRequest): Promise<NoticeResult> {
    if (!editTarget) return { success: false, error: "No notice selected." };
    const result = await updateNotice(editTarget.id, payload);
    if (result.success) {
      setEditTarget(null);
      setFlash("Notice updated.");
      loadRef.current();
    }
    return result;
  }

  // ── Delete ────────────────────────────────────────────────────────────────
  async function handleDelete(id: string) {
    if (!window.confirm("Delete this notice? This cannot be undone.")) return;
    setDeletingId(id);
    const result = await deleteNotice(id);
    setDeletingId(null);
    if (result.success) {
      setNotices(ns => ns.filter(n => n.id !== id));
      setFlash("Notice removed.");
    } else {
      setApiError(result.error);
    }
  }

  // ── Send Reminder ─────────────────────────────────────────────────────────
  async function handleReminder(id: string) {
    setRemindingId(id);
    const result = await sendReminder(id);
    setRemindingId(null);
    if (result.success) setFlash(result.message);
    else setApiError(result.error);
  }

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="notices-page">

      {/* ── Page header ─────────────────────────────────────────────────── */}
      <div className="notices-header">
        <div>
          <h1>Notice Board</h1>
          <p>Community announcements for all residents</p>
        </div>
        {canManage && (
          <div className="notices-header__actions">
            <button className="n-btn n-btn--primary" onClick={() => setShowPost(true)}>
              + Post Notice
            </button>
          </div>
        )}
      </div>

      {/* ── Stats bar (admin/committee) ──────────────────────────────────── */}
      {canSeeStats && stats && <StatsBar stats={stats} />}

      {/* ── Filters ─────────────────────────────────────────────────────── */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16, alignItems: "center" }}>
        {/* Category pills */}
        <button
          className={`n-filter-pill${filterCategory === "" ? " n-filter-pill--active" : ""}`}
          onClick={() => setFilterCategory("")}
        >All</button>
        {CATEGORIES.map(c => (
          <button
            key={c}
            className={`n-filter-pill${filterCategory === c ? " n-filter-pill--active" : ""}`}
            style={filterCategory === c ? { background: CAT_COLOR[c], color: "#fff", borderColor: CAT_COLOR[c] } : {}}
            onClick={() => setFilterCategory(filterCategory === c ? "" : c)}
          >
            {CAT_LABEL[c]}
          </button>
        ))}

        {/* Priority filter */}
        <select
          style={{ marginLeft: "auto", fontSize: ".8rem", padding: "4px 8px", borderRadius: 6, border: "1px solid #d1d5db" }}
          value={filterPriority}
          onChange={e => setFilterPriority(e.target.value)}
        >
          <option value="">All priorities</option>
          <option value="normal">Normal</option>
          <option value="urgent">Urgent</option>
        </select>

        {/* Drafts toggle (managers only) */}
        {canManage && (
          <label style={{ display: "flex", alignItems: "center", gap: 4, fontSize: ".8rem", color: "#6b7280", cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={showDrafts}
              onChange={e => setShowDrafts(e.target.checked)}
            />
            Show drafts
          </label>
        )}
      </div>

      {/* ── Role info banner ─────────────────────────────────────────────── */}
      {!canManage && (
        <div className="n-banner n-banner--info" style={{ marginBottom: 16 }}>
          Viewing as <strong>{currentUser.role}</strong>. Contact your secretary or president to post notices.
        </div>
      )}

      {/* ── Flash ────────────────────────────────────────────────────────── */}
      {flash && (
        <div className="n-banner n-banner--success" style={{ marginBottom: 16 }}>✓ {flash}</div>
      )}

      {/* ── API error ────────────────────────────────────────────────────── */}
      {apiError && (
        <div className="n-banner n-banner--warn"
          style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}
        >
          <span>⚠️</span>
          <span style={{ flex: 1 }}>Could not load notices — <em>{apiError}</em></span>
          <button className="n-btn n-btn--outline" style={{ fontSize: 12, padding: "4px 10px" }}
            onClick={() => loadRef.current()}>
            Retry
          </button>
        </div>
      )}

      {/* ── Loading skeletons ────────────────────────────────────────────── */}
      {loading && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {[1, 2, 3].map(i => (
            <div key={i} className="n-skel" style={{ height: 96, borderRadius: 12 }} />
          ))}
        </div>
      )}

      {/* ── Empty state ──────────────────────────────────────────────────── */}
      {!loading && !apiError && notices.length === 0 && (
        <div className="notices-empty">
          <div className="notices-empty__icon">📢</div>
          <p className="notices-empty__text">No active notices at the moment.</p>
          {canManage && (
            <button className="n-btn n-btn--primary" style={{ marginTop: 16 }}
              onClick={() => setShowPost(true)}>
              Post the first notice
            </button>
          )}
        </div>
      )}

      {/* ── Notices list ─────────────────────────────────────────────────── */}
      {!loading && notices.length > 0 && (
        <div className="notices-list">
          {notices.map(n => {
            const isExpanded = expandedId === n.id;
            const isLong     = n.content.length > 180;
            const catColor   = CAT_COLOR[n.category as NoticeCategory] ?? "#6b7280";
            const isUrgent   = n.priority === "urgent";

            return (
              <div
                key={n.id}
                className={`notice-card${!n.isRead ? " notice-card--unread" : ""}${isUrgent ? " notice-card--urgent" : ""}`}
              >

                {/* Top row */}
                <div className="notice-card__top">
                  <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                    {/* Category badge */}
                    <span
                      className="n-cat"
                      style={{ background: `${catColor}18`, color: catColor, borderColor: `${catColor}40` }}
                    >
                      {CAT_LABEL[n.category as NoticeCategory] ?? n.category}
                    </span>

                    {/* Priority badge (urgent only) */}
                    {isUrgent && (
                      <span style={{
                        background: "#fef2f2", color: PRIORITY_COLOR.urgent,
                        border: "1px solid #fca5a5", borderRadius: 6,
                        padding: "2px 8px", fontSize: ".7rem", fontWeight: 600,
                      }}>
                        URGENT
                      </span>
                    )}

                    {/* Draft badge */}
                    {n.isDraft && (
                      <span style={{
                        background: "#fef9c3", color: "#92400e",
                        border: "1px solid #fde68a", borderRadius: 6,
                        padding: "2px 8px", fontSize: ".7rem", fontWeight: 600,
                      }}>
                        DRAFT
                      </span>
                    )}

                    {/* Unread dot */}
                    {!n.isRead && (
                      <span style={{
                        width: 8, height: 8, borderRadius: "50%",
                        background: "#2563eb", display: "inline-block",
                      }} title="Unread" />
                    )}
                  </div>

                  {/* Admin actions */}
                  {canManage && (
                    <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                      {canSeeStats && (
                        <button
                          className="n-action-btn"
                          title="Send reminder"
                          disabled={remindingId === n.id}
                          onClick={() => handleReminder(n.id)}
                        >
                          {remindingId === n.id ? "…" : "🔔"}
                        </button>
                      )}
                      <button
                        className="n-action-btn"
                        title="Edit notice"
                        onClick={() => setEditTarget(n)}
                      >
                        ✏️ Edit
                      </button>
                      <button
                        className="n-action-btn n-action-btn--danger"
                        title="Delete notice"
                        disabled={deletingId === n.id}
                        onClick={() => handleDelete(n.id)}
                      >
                        {deletingId === n.id ? "…" : "🗑 Delete"}
                      </button>
                    </div>
                  )}
                </div>

                {/* Title */}
                <h3 className="notice-card__title">{n.title}</h3>

                {/* Content */}
                <p className="notice-card__content">
                  {isExpanded || !isLong ? n.content : `${n.content.slice(0, 180)}…`}
                </p>
                {isLong && (
                  <button className="n-read-btn" onClick={() => handleExpand(n)}>
                    {isExpanded ? "Show less" : "Read more"}
                  </button>
                )}

                {/* Footer */}
                <div className="notice-card__meta">
                  <span className="notice-card__by">
                    Posted by <strong>{n.postedBy}</strong>
                    {n.postedByRole && <span style={{ color: "#9ca3af" }}> · {n.postedByRole}</span>}
                  </span>
                  <span className="notice-card__time">
                    {n.timeAgo} · {formatDate(n.createdAt)}
                  </span>
                  {n.targetAudience !== "all" && (
                    <span style={{ fontSize: ".75rem", color: "#7c3aed" }}>
                      {AUDIENCE_LABEL[n.targetAudience]}
                    </span>
                  )}
                  {canSeeStats && n.readCount > 0 && (
                    <span style={{ fontSize: ".75rem", color: "#6b7280" }}>
                      {n.readCount} read
                    </span>
                  )}
                  {n.expiresAt && (
                    <span style={{ fontSize: ".75rem", color: "#d97706" }}>
                      Expires {formatDate(n.expiresAt)}
                    </span>
                  )}
                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* ── Modals ──────────────────────────────────────────────────────── */}
      {showPost && (
        <NoticeModal
          mode="post"
          initial={blankForm()}
          onClose={() => setShowPost(false)}
          onSave={handlePost}
        />
      )}

      {editTarget && (
        <NoticeModal
          mode="edit"
          initial={{
            title:          editTarget.title,
            content:        editTarget.content,
            category:       editTarget.category as NoticeCategory,
            priority:       editTarget.priority,
            targetAudience: editTarget.targetAudience,
            isDraft:        editTarget.isDraft,
            expiresAt:      editTarget.expiresAt ?? undefined,
          }}
          onClose={() => setEditTarget(null)}
          onSave={handleEdit}
        />
      )}

    </div>
  );
}
