// =============================================================================
// components/dashboard/DashboardPage.tsx — Screen 2: Dashboard
//
// Role-aware KPI cards, collection trend chart, recent complaints,
// quick actions, upcoming events, and notice board.
// Calls GET /api/dashboard via dashboardService.
// =============================================================================

import { useEffect, useState } from "react";
import { getDashboard } from "../../services/dashboardService";
import { useAppNavigate } from "../../context/NavigationContext";
import type { AppPage } from "../../context/NavigationContext";
import type { DashboardData, CollectionTrendPoint } from "../../types/dashboard";
import type { AuthUser } from "../../types/auth";
import "./dashboard.css";

interface Props {
  currentUser: AuthUser;
  onLogout: () => void;
}

// Roles that see financial/admin KPIs
const FINANCIAL_ROLES = new Set([
  "superadmin", "president", "secretary", "treasurer", "committee_member",
]);
const BILLING_ROLES = new Set([
  "superadmin", "president", "treasurer",
]);
const VISITOR_ROLES = new Set([
  "superadmin", "president", "secretary", "treasurer", "committee_member",
  "guard", "resident",
]);
const NOTICE_ROLES = new Set([
  "superadmin", "president", "secretary", "treasurer", "committee_member",
  "resident", "tenant", "guard",
]);
const FACILITY_ROLES = new Set([
  "superadmin", "president", "secretary", "resident", "tenant",
]);

// ─────────────────────────────────────────────────────────────────────────────
// Quick Actions definition
// ─────────────────────────────────────────────────────────────────────────────
interface QuickAction {
  label:  string;
  icon:   string;
  bg:     string;
  page:   AppPage;
  roles?: Set<string>;   // undefined = all roles
}

const ALL_QUICK_ACTIONS: QuickAction[] = [
  {
    label: "Generate Bills",
    icon: "₹",
    bg: "qa-bg--purple",
    page: "billing",
    roles: BILLING_ROLES,
  },
  {
    label: "Add Visitor",
    icon: "🧑",
    bg: "qa-bg--blue",
    page: "visitors",
    roles: VISITOR_ROLES,
  },
  {
    label: "Post Notice",
    icon: "📢",
    bg: "qa-bg--green",
    page: "notices",
    roles: new Set(["superadmin", "president", "secretary", "treasurer", "committee_member"]),
  },
  {
    label: "Book Facility",
    icon: "🏋",
    bg: "qa-bg--orange",
    page: "facilities",
    roles: FACILITY_ROLES,
  },
  {
    label: "Payments",
    icon: "💳",
    bg: "qa-bg--teal",
    page: "payments",
  },
  {
    label: "View Complaints",
    icon: "📋",
    bg: "qa-bg--red",
    page: "complaints",
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────
function formatCurrency(n: number): string {
  if (n >= 100000) return `₹${(n / 100000).toFixed(1)}L`;
  if (n >= 1000)   return `₹${(n / 1000).toFixed(1)}K`;
  return `₹${n}`;
}

function formatDate(): string {
  return new Date().toLocaleDateString("en-IN", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
}

function getGreeting(firstName: string): string {
  const h = new Date().getHours();
  const greet = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  return `${greet}, ${firstName}`;
}

// Parse ISO date into day + short-month for event date box
function parseEventDate(iso: string): { day: string; month: string } {
  const d = new Date(iso);
  return {
    day:   d.getDate().toString(),
    month: d.toLocaleString("en-IN", { month: "short" }).toUpperCase(),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────────

function CollectionChart({ trend }: { trend: CollectionTrendPoint[] }) {
  const maxPct = Math.max(...trend.map((t) => t.percentage), 1);

  return (
    <div className="widget__body">
      <div className="chart-bars">
        {trend.map((point, i) => {
          const barHeight = `${(point.percentage / maxPct) * 100}%`;
          const isCurrent = i === trend.length - 1;
          return (
            <div key={point.month} className="chart-bar-group">
              <div
                className={`chart-bar${isCurrent ? " chart-bar--current" : ""}`}
                style={{ height: barHeight }}
                title={`${point.month}: ${point.percentage}% — ${formatCurrency(point.amount)}`}
              >
                <span className="chart-bar__pct">{point.percentage}%</span>
              </div>
              <span className="chart-bar__label">{point.month}</span>
            </div>
          );
        })}
      </div>
      <div className="chart-legend">
        <div className="chart-legend__item">
          <div
            className="chart-legend__dot"
            style={{ background: "var(--accent)" }}
          />
          <span>Current month</span>
        </div>
        <div className="chart-legend__item">
          <div
            className="chart-legend__dot"
            style={{ background: "var(--accent-bg)", border: "1.5px solid var(--accent-border)" }}
          />
          <span>Previous months</span>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────────────────────────────────────
export default function DashboardPage({ currentUser, onLogout }: Props) {
  const [data, setData]       = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState<string | null>(null);
  const navigate              = useAppNavigate();

  const role         = currentUser.role;
  const isFinancial  = FINANCIAL_ROLES.has(role);
  const isGuard      = role === "guard";

  // Filtered quick actions for this role
  const quickActions = ALL_QUICK_ACTIONS.filter(
    (qa) => !qa.roles || qa.roles.has(role),
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getDashboard().then((result) => {
      if (cancelled) return;
      if (result.success) {
        setData(result.data);
      } else {
        setError(result.error);
      }
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, []);

  // ── Loading skeleton ───────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="dashboard-skeleton">
        <div className="skel" style={{ height: 48, width: "60%", maxWidth: 340 }} />
        <div className="dashboard-kpis">
          {[1, 2, 3, 4].map((k) => (
            <div key={k} className="skel" style={{ height: 100 }} />
          ))}
        </div>
        <div className="dashboard-body">
          <div className="skel" style={{ height: 260 }} />
          <div className="skel" style={{ height: 260 }} />
        </div>
        <div className="dashboard-bottom">
          <div className="skel" style={{ height: 200 }} />
          <div className="skel" style={{ height: 200 }} />
          <div className="skel" style={{ height: 200 }} />
        </div>
      </div>
    );
  }

  // Destructure data (may be null when API failed — gracefully degrade below)
  const kpis              = data?.kpis;
  const collectionTrend   = data?.collectionTrend   ?? [];
  const recentComplaints  = data?.recentComplaints  ?? [];
  const upcomingEvents    = data?.upcomingEvents    ?? [];
  const notices           = data?.notices           ?? [];

  // ── KPI cards (only when API data is available) ───────────────────────────
  type KpiCard = {
    label: string;
    value: string;
    badgeText: string;
    badgeClass: "up" | "down" | "neutral";
    show: boolean;
  };

  const kpiCards: KpiCard[] = kpis ? [
    {
      label: "Monthly Collection",
      value: formatCurrency(kpis.totalCollection),
      badgeText:
        kpis.collectionChange > 0 ? `↑ ${kpis.collectionChange}% vs last month`
        : kpis.collectionChange < 0 ? `↓ ${Math.abs(kpis.collectionChange)}% vs last month`
        : "Same as last month",
      badgeClass: kpis.collectionChange > 0 ? "up" : kpis.collectionChange < 0 ? "down" : "neutral",
      show: isFinancial,
    },
    {
      label: "Pending Dues",
      value: formatCurrency(kpis.pendingDues),
      badgeText: `${kpis.pendingFlatsCount} flat${kpis.pendingFlatsCount !== 1 ? "s" : ""}`,
      badgeClass: kpis.pendingFlatsCount > 0 ? "down" : "up",
      show: isFinancial,
    },
    {
      label: "My Pending Dues",
      value: formatCurrency(kpis.ownPendingDues),
      badgeText: kpis.ownPendingDues === 0 ? "All clear" : "Due now",
      badgeClass: kpis.ownPendingDues === 0 ? "up" : "down",
      show: !isFinancial && !isGuard,
    },
    {
      label: "My Complaints",
      value: String(kpis.ownOpenComplaints),
      badgeText: kpis.ownOpenComplaints === 0 ? "All resolved" : "Open",
      badgeClass: kpis.ownOpenComplaints === 0 ? "up" : "neutral",
      show: !isFinancial && !isGuard,
    },
    {
      label: "Open Complaints",
      value: String(kpis.openComplaints),
      badgeText:
        kpis.complaintsWeekChange < 0 ? `↓ ${Math.abs(kpis.complaintsWeekChange)} vs last week`
        : kpis.complaintsWeekChange > 0 ? `↑ ${kpis.complaintsWeekChange} vs last week`
        : "Same as last week",
      badgeClass: kpis.complaintsWeekChange < 0 ? "up" : kpis.complaintsWeekChange > 0 ? "down" : "neutral",
      show: isFinancial,
    },
    {
      label: "Today's Visitors",
      value: String(kpis.todayVisitors),
      badgeText:
        kpis.visitorsChange > 0 ? `↑ ${kpis.visitorsChange} vs yesterday`
        : kpis.visitorsChange < 0 ? `↓ ${Math.abs(kpis.visitorsChange)} vs yesterday`
        : "Same as yesterday",
      badgeClass: kpis.visitorsChange > 0 ? "up" : kpis.visitorsChange < 0 ? "down" : "neutral",
      show: true,
    },
  ] : [];

  const visibleKpis = kpiCards.filter((c) => c.show);

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="dashboard-page">

      {/* Header */}
      <div className="dashboard-header">
        <div>
          <h1>{getGreeting(currentUser.firstName)}</h1>
          <p>Here's what's happening in your community today.</p>
        </div>
        <div className="dashboard-header__right">
          <div className="dashboard-header__date">{formatDate()}</div>
          <button className="dashboard-logout-btn" onClick={onLogout} aria-label="Sign out">
            <span aria-hidden="true">⏏</span> Sign Out
          </button>
        </div>
      </div>

      {/* Soft API error banner — page still works, just no live data */}
      {error && (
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
            Live dashboard data unavailable — <em>{error}</em>.
            Use the sidebar or quick actions below to navigate.
          </span>
          <button
            onClick={() => { setError(null); setLoading(true); getDashboard().then((r) => {
              if (r.success) setData(r.data); else setError(r.error);
              setLoading(false);
            }); }}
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

      {/* KPI row — only when data loaded */}
      {visibleKpis.length > 0 && (
        <div className="dashboard-kpis">
          {visibleKpis.map((card) => (
            <div key={card.label} className="kpi-card">
              <div className="kpi-card__label">{card.label}</div>
              <div className="kpi-card__value">{card.value}</div>
              <div className={`kpi-card__badge kpi-card__badge--${card.badgeClass}`}>
                {card.badgeText}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Body: chart + complaints — only when API data exists */}
      {!isGuard && data && (
        <div className="dashboard-body">

          {/* Collection trend — admin only */}
          {isFinancial && collectionTrend.length > 0 && (
            <div className="widget">
              <div className="widget__header">
                <div>
                  <p className="widget__title">Monthly Collection Trend</p>
                  <p className="widget__sub">Collection rate (%) over 6 months</p>
                </div>
                <button
                  className="widget__action"
                  onClick={() => navigate("reports")}
                >
                  Full Report
                </button>
              </div>
              <CollectionChart trend={collectionTrend} />
            </div>
          )}

          {/* Recent complaints */}
          {recentComplaints.length > 0 && (
            <div className="widget">
              <div className="widget__header">
                <div>
                  <p className="widget__title">
                    {isFinancial ? "Recent Complaints" : "My Recent Complaints"}
                  </p>
                  <p className="widget__sub">Latest activity</p>
                </div>
                <button
                  className="widget__action"
                  onClick={() => navigate("complaints")}
                >
                  View All
                </button>
              </div>
              <div className="widget__body">
                {recentComplaints.slice(0, 5).map((c) => (
                  <div key={c.id} className="complaint-item">
                    <div
                      className={`priority-dot priority-dot--${c.priority}`}
                      title={c.priority}
                    />
                    <div className="complaint-item__info">
                      <p className="complaint-item__title">{c.title}</p>
                      <div className="complaint-item__meta">
                        <span>{c.flatNumber}</span>
                        <span>·</span>
                        <span>{c.category}</span>
                        <span>·</span>
                        <span>{c.timeAgo}</span>
                      </div>
                    </div>
                    <span
                      className={`complaint-status complaint-status--${c.status}`}
                    >
                      {c.status.replace("_", " ")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Resident: show my bills shortcut when no chart */}
          {!isFinancial && recentComplaints.length === 0 && (
            <div className="widget">
              <div className="widget__header">
                <p className="widget__title">My Complaints</p>
              </div>
              <div className="widget__body">
                <p style={{ fontSize: 13, color: "var(--text)", margin: 0 }}>
                  No open complaints. All issues resolved!
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bottom row: Events + Quick Actions + Notices */}
      <div className="dashboard-bottom">

        {/* Upcoming Events — only when API data exists */}
        {data && upcomingEvents.length > 0 && (
          <div className="widget">
            <div className="widget__header">
              <div>
                <p className="widget__title">Upcoming Events</p>
                <p className="widget__sub">Next 30 days</p>
              </div>
              <button
                className="widget__action"
                onClick={() => navigate("notices")}
              >
                All Events
              </button>
            </div>
            <div className="widget__body">
              {upcomingEvents.slice(0, 4).map((ev) => {
                const { day, month } = parseEventDate(ev.date);
                return (
                  <div key={ev.id} className="event-item">
                    <div className="event-item__date-box">
                      <span className="event-item__day">{day}</span>
                      <span className="event-item__month">{month}</span>
                    </div>
                    <div className="event-item__info">
                      <p className="event-item__title">{ev.title}</p>
                      <p className="event-item__time">
                        {ev.time}
                        {ev.venue ? ` · ${ev.venue}` : ""}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Quick Actions */}
        {quickActions.length > 0 && (
          <div className="widget">
            <div className="widget__header">
              <p className="widget__title">Quick Actions</p>
            </div>
            <div className="quick-actions">
              {quickActions.map((qa) => (
                <button
                  key={qa.label}
                  className="quick-action-btn"
                  onClick={() => navigate(qa.page)}
                >
                  <div className={`quick-action-btn__icon ${qa.bg}`}>
                    {qa.icon}
                  </div>
                  <span className="quick-action-btn__label">{qa.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Notice Board — only when API data exists */}
        {data && NOTICE_ROLES.has(role) && notices.length > 0 && (
          <div className="widget">
            <div className="widget__header">
              <div>
                <p className="widget__title">Notice Board</p>
                <p className="widget__sub">Recent announcements</p>
              </div>
              <button
                className="widget__action"
                onClick={() => navigate("notices")}
              >
                All Notices
              </button>
            </div>
            <div className="widget__body">
              {notices.slice(0, 4).map((n) => (
                <div key={n.id} className="notice-item">
                  <span
                    className={`notice-item__category notice-category--${n.category}`}
                  >
                    {n.category}
                  </span>
                  <div className="notice-item__body">
                    <p className="notice-item__title">{n.title}</p>
                    <p className="notice-item__meta">
                      {n.postedBy} · {n.postedAt}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
