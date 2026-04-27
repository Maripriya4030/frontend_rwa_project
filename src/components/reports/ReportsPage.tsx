// =============================================================================
// ReportsPage.tsx — Module 8: Reports & Analytics
//
// Role-based access:
// ┌──────────────────────────────────────────────────────────────────┐
// │  Report                     │ SA │ PR │ SE │ TR│CM│ RE│ TE│ GU │
// ├─────────────────────────────┼────┼────┼────┼───┼──┼───┼───┼────┤
// │  Collection summary         │ ✓  │ ✓  │ ✓  │ ✓ │  │   │   │   │
// │  Overdue list               │ ✓  │ ✓  │ ✓  │ ✓ │  │   │   │   │
// │  Fund summary / P&L         │ ✓  │ ✓  │ ✓  │ ✓ │  │   │   │   │
// │  Complaint stats            │ ✓  │ ✓  │ ✓  │   │  │   │   │   │
// │  Visitor stats              │ ✓  │ ✓  │ ✓  │   │  │   │   │   │
// │  Audit logs                 │ ✓  │    │    │   │  │   │   │   │
// └──────────────────────────────────────────────────────────────────┘
// =============================================================================

import { useEffect, useState } from "react";
import {
  getCollectionSummary, getOverdueList, getFundSummary,
  getComplaintStats, getVisitorStats, getPnl, getAuditLogs,
} from "../../services/reportsService";
import type {
  CollectionSummary, OverdueFlat, FundSummary,
  ComplaintStats, VisitorStats, PnlMonth, AuditLog,
} from "../../types/reports";
import type { AuthUser } from "../../types/auth";
import "./reports.css";

interface Props { currentUser: AuthUser; }

// ── Role constants ────────────────────────────────────────────────────────────
const CAN_FINANCIALS  = new Set(["superadmin", "president", "secretary", "treasurer"]);
const CAN_OPS         = new Set(["superadmin", "president", "secretary"]);
const IS_SUPERADMIN   = (role: string) => role === "superadmin";

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmtCurrency(n: number) {
  return `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 0 })}`;
}

function fmtMonth(ym: string) {
  const [y, m] = ym.split("-");
  const d = new Date(parseInt(y), parseInt(m) - 1, 1);
  return d.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}

function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}

// ── Progress bar sub-component ────────────────────────────────────────────────
function ProgressBar({ pct }: { pct: number }) {
  const cls =
    pct >= 85 ? "" :
    pct >= 60 ? " rpt-progress-fill--warn" :
    " rpt-progress-fill--danger";
  return (
    <div className="rpt-progress-wrap">
      <div className="rpt-progress-bar">
        <div
          className={`rpt-progress-fill${cls}`}
          style={{ width: `${Math.min(pct, 100)}%` }}
        />
      </div>
      <span className="rpt-progress-label">{pct.toFixed(1)}%</span>
    </div>
  );
}

// =============================================================================
// Main Page
// =============================================================================
export default function ReportsPage({ currentUser }: Props) {
  const { role } = currentUser;
  const hasFinancials = CAN_FINANCIALS.has(role);
  const hasOps        = CAN_OPS.has(role);
  const isSuperAdmin  = IS_SUPERADMIN(role);

  // Available tabs based on role
  type TabId = "collection" | "overdue" | "fund" | "pnl" | "complaints" | "visitors" | "audit";
  const tabs: { id: TabId; label: string }[] = [
    ...(hasFinancials ? [{ id: "collection" as TabId, label: "Collection" }] : []),
    ...(hasFinancials ? [{ id: "overdue"    as TabId, label: "Overdue"    }] : []),
    ...(hasFinancials ? [{ id: "fund"       as TabId, label: "Funds"      }] : []),
    ...(hasFinancials ? [{ id: "pnl"        as TabId, label: "P&L"        }] : []),
    ...(hasOps        ? [{ id: "complaints" as TabId, label: "Complaints" }] : []),
    ...(hasOps        ? [{ id: "visitors"   as TabId, label: "Visitors"   }] : []),
    ...(isSuperAdmin  ? [{ id: "audit"      as TabId, label: "Audit Logs" }] : []),
  ];

  const [tab, setTab] = useState<TabId>(tabs[0]?.id ?? "collection");

  // ── State per report ─────────────────────────────────────────────────────
  const [month,       setMonth]       = useState(currentMonth());

  const [collection,  setCollection]  = useState<CollectionSummary | null>(null);
  const [overdue,     setOverdue]     = useState<OverdueFlat[]>([]);
  const [fund,        setFund]        = useState<FundSummary | null>(null);
  const [pnl,         setPnl]         = useState<PnlMonth[]>([]);
  const [complaints,  setComplaints]  = useState<ComplaintStats | null>(null);
  const [visitors,    setVisitors]    = useState<VisitorStats | null>(null);
  const [auditLogs,   setAuditLogs]   = useState<AuditLog[]>([]);

  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState<string | null>(null);

  // ── Load data when tab or month changes ─────────────────────────────────
  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true); setError(null);

      if (tab === "collection") {
        const r = await getCollectionSummary(month);
        if (!cancelled) {
          setLoading(false);
          if (r.success) setCollection(r.data);
          else setError(r.error);
        }
      }

      else if (tab === "overdue") {
        const r = await getOverdueList();
        if (!cancelled) {
          setLoading(false);
          if (r.success) setOverdue(r.data);
          else setError(r.error);
        }
      }

      else if (tab === "fund") {
        const r = await getFundSummary();
        if (!cancelled) {
          setLoading(false);
          if (r.success) setFund(r.data);
          else setError(r.error);
        }
      }

      else if (tab === "pnl") {
        const r = await getPnl(6);
        if (!cancelled) {
          setLoading(false);
          if (r.success) setPnl(r.data);
          else setError(r.error);
        }
      }

      else if (tab === "complaints") {
        const r = await getComplaintStats();
        if (!cancelled) {
          setLoading(false);
          if (r.success) setComplaints(r.data);
          else setError(r.error);
        }
      }

      else if (tab === "visitors") {
        const r = await getVisitorStats();
        if (!cancelled) {
          setLoading(false);
          if (r.success) setVisitors(r.data);
          else setError(r.error);
        }
      }

      else if (tab === "audit") {
        const r = await getAuditLogs();
        if (!cancelled) {
          setLoading(false);
          if (r.success) setAuditLogs(r.data);
          else setError(r.error);
        }
      }
    }

    load();
    return () => { cancelled = true; };
  }, [tab, month]);

  // ─────────────────────────────────────────────────────────────────────────
  if (!hasFinancials && !hasOps && !isSuperAdmin) {
    return (
      <div className="reports-page">
        <div className="rpt-banner rpt-banner--warn">
          You do not have permission to view reports.
        </div>
      </div>
    );
  }

  return (
    <div className="reports-page">

      {/* ── Page header ──────────────────────────────────────────────────── */}
      <div className="rpt-header">
        <div>
          <h1>Reports & Analytics</h1>
          <p>Financial summaries, operational metrics, and audit data</p>
        </div>
      </div>

      {/* ── Tabs ─────────────────────────────────────────────────────────── */}
      <div className="rpt-tabs">
        {tabs.map(t => (
          <button
            key={t.id}
            className={`rpt-tab${tab === t.id ? " rpt-tab--active" : ""}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Error ────────────────────────────────────────────────────────── */}
      {error && (
        <div className="rpt-banner rpt-banner--error">
          ⚠️ {error}
        </div>
      )}

      {/* ── Loading skeleton ─────────────────────────────────────────────── */}
      {loading && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="rpt-skel" style={{ height: 80 }} />
          <div className="rpt-skel" style={{ height: 200 }} />
        </div>
      )}

      {/* ── COLLECTION SUMMARY ───────────────────────────────────────────── */}
      {!loading && tab === "collection" && (
        <>
          <div className="rpt-month-row">
            <label htmlFor="rpt-month">Month:</label>
            <input
              id="rpt-month" type="month"
              value={month}
              max={currentMonth()}
              onChange={e => setMonth(e.target.value)}
            />
          </div>

          {collection && (
            <>
              <div className="rpt-stat-grid">
                <div className="rpt-stat rpt-stat--blue">
                  <div className="rpt-stat__label">Total Billed</div>
                  <div className="rpt-stat__value">{fmtCurrency(collection.totalBilled)}</div>
                  <div className="rpt-stat__sub">{fmtMonth(collection.month)}</div>
                </div>
                <div className="rpt-stat rpt-stat--green">
                  <div className="rpt-stat__label">Collected</div>
                  <div className="rpt-stat__value">{fmtCurrency(collection.totalCollected)}</div>
                </div>
                <div className="rpt-stat rpt-stat--amber">
                  <div className="rpt-stat__label">Outstanding</div>
                  <div className="rpt-stat__value">{fmtCurrency(collection.outstanding)}</div>
                </div>
                <div className="rpt-stat rpt-stat--red">
                  <div className="rpt-stat__label">Overdue Bills</div>
                  <div className="rpt-stat__value">{collection.overdueCount}</div>
                </div>
              </div>

              <div className="rpt-section">
                <h3 className="rpt-section__title">Collection Rate</h3>
                <ProgressBar pct={collection.collectionRate} />
                <p style={{ marginTop: 10, fontSize: ".85rem", color: "#6b7280" }}>
                  {fmtCurrency(collection.totalCollected)} collected of{" "}
                  {fmtCurrency(collection.totalBilled)} billed in {fmtMonth(collection.month)}.
                </p>
              </div>
            </>
          )}

          {!collection && !error && (
            <div className="rpt-empty">
              <div className="rpt-empty__icon">📊</div>
              <p className="rpt-empty__text">No billing data for {fmtMonth(month)}.</p>
            </div>
          )}
        </>
      )}

      {/* ── OVERDUE LIST ─────────────────────────────────────────────────── */}
      {!loading && tab === "overdue" && (
        <>
          {overdue.length === 0 && !error && (
            <div className="rpt-empty">
              <div className="rpt-empty__icon">✅</div>
              <p className="rpt-empty__text">No overdue payments — all flats are up to date!</p>
            </div>
          )}

          {overdue.length > 0 && (
            <div className="rpt-table-wrap">
              <table className="rpt-table">
                <thead>
                  <tr>
                    <th>Flat</th>
                    <th>Owner</th>
                    <th>Amount Due</th>
                    <th>Due Date</th>
                    <th>Overdue By</th>
                  </tr>
                </thead>
                <tbody>
                  {overdue.map(o => (
                    <tr key={o.flatId}>
                      <td><strong>{o.blockName} – {o.flatNumber}</strong></td>
                      <td>{o.ownerName}</td>
                      <td><span className="rpt-neg">{fmtCurrency(o.amountDue)}</span></td>
                      <td>{new Date(o.dueDate).toLocaleDateString("en-IN", {
                        day: "numeric", month: "short", year: "numeric"
                      })}</td>
                      <td>
                        <span className={`rpt-badge ${o.monthsOverdue >= 3 ? "rpt-badge--red" : "rpt-badge--amber"}`}>
                          {o.monthsOverdue} month{o.monthsOverdue !== 1 ? "s" : ""}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* ── FUND SUMMARY ─────────────────────────────────────────────────── */}
      {!loading && tab === "fund" && fund && (
        <>
          <div className="rpt-stat-grid">
            <div className="rpt-stat rpt-stat--green">
              <div className="rpt-stat__label">Total Income</div>
              <div className="rpt-stat__value">{fmtCurrency(fund.totalIncome)}</div>
            </div>
            <div className="rpt-stat rpt-stat--red">
              <div className="rpt-stat__label">Total Expense</div>
              <div className="rpt-stat__value">{fmtCurrency(fund.totalExpense)}</div>
            </div>
            <div className={`rpt-stat ${fund.netBalance >= 0 ? "rpt-stat--blue" : "rpt-stat--red"}`}>
              <div className="rpt-stat__label">Net Balance</div>
              <div className={`rpt-stat__value ${fund.netBalance >= 0 ? "rpt-pos" : "rpt-neg"}`}>
                {fmtCurrency(fund.netBalance)}
              </div>
              <div className="rpt-stat__sub">
                As of {new Date(fund.lastUpdated).toLocaleDateString("en-IN")}
              </div>
            </div>
          </div>
        </>
      )}
      {!loading && tab === "fund" && !fund && !error && (
        <div className="rpt-empty">
          <div className="rpt-empty__icon">💰</div>
          <p className="rpt-empty__text">No fund data available.</p>
        </div>
      )}

      {/* ── P&L ──────────────────────────────────────────────────────────── */}
      {!loading && tab === "pnl" && (
        <>
          {pnl.length === 0 && !error && (
            <div className="rpt-empty">
              <div className="rpt-empty__icon">📈</div>
              <p className="rpt-empty__text">No P&L data available.</p>
            </div>
          )}

          {pnl.length > 0 && (
            <div className="rpt-table-wrap">
              <table className="rpt-table">
                <thead>
                  <tr>
                    <th>Month</th>
                    <th>Income</th>
                    <th>Expense</th>
                    <th>Net</th>
                    <th>Collection Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {pnl.map(row => (
                    <tr key={row.month}>
                      <td><strong>{fmtMonth(row.month)}</strong></td>
                      <td>{fmtCurrency(row.income)}</td>
                      <td>{fmtCurrency(row.expense)}</td>
                      <td>
                        <span className={row.net >= 0 ? "rpt-pos" : "rpt-neg"}>
                          {row.net >= 0 ? "+" : ""}{fmtCurrency(row.net)}
                        </span>
                      </td>
                      <td>
                        <ProgressBar pct={row.collectionRate} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* ── COMPLAINT STATS ───────────────────────────────────────────────── */}
      {!loading && tab === "complaints" && complaints && (
        <div className="rpt-stat-grid">
          <div className="rpt-stat rpt-stat--blue">
            <div className="rpt-stat__label">Total Complaints</div>
            <div className="rpt-stat__value">{complaints.total}</div>
          </div>
          <div className="rpt-stat rpt-stat--red">
            <div className="rpt-stat__label">Open</div>
            <div className="rpt-stat__value">{complaints.open}</div>
          </div>
          <div className="rpt-stat rpt-stat--amber">
            <div className="rpt-stat__label">In Progress</div>
            <div className="rpt-stat__value">{complaints.inProgress}</div>
          </div>
          <div className="rpt-stat rpt-stat--green">
            <div className="rpt-stat__label">Resolved</div>
            <div className="rpt-stat__value">{complaints.resolved}</div>
          </div>
          <div className="rpt-stat rpt-stat--purple">
            <div className="rpt-stat__label">Avg. Resolution</div>
            <div className="rpt-stat__value">
              {complaints.avgResolutionHours < 1
                ? `${Math.round(complaints.avgResolutionHours * 60)} min`
                : `${complaints.avgResolutionHours.toFixed(1)} hrs`
              }
            </div>
          </div>
        </div>
      )}
      {!loading && tab === "complaints" && !complaints && !error && (
        <div className="rpt-empty">
          <div className="rpt-empty__icon">📋</div>
          <p className="rpt-empty__text">No complaint data available.</p>
        </div>
      )}

      {/* ── VISITOR STATS ─────────────────────────────────────────────────── */}
      {!loading && tab === "visitors" && visitors && (
        <div className="rpt-stat-grid">
          <div className="rpt-stat rpt-stat--blue">
            <div className="rpt-stat__label">This Month</div>
            <div className="rpt-stat__value">{visitors.totalThisMonth}</div>
            <div className="rpt-stat__sub">Total visitors</div>
          </div>
          <div className="rpt-stat rpt-stat--amber">
            <div className="rpt-stat__label">Expected Today</div>
            <div className="rpt-stat__value">{visitors.expectedToday}</div>
          </div>
          <div className="rpt-stat rpt-stat--green">
            <div className="rpt-stat__label">Checked In</div>
            <div className="rpt-stat__value">{visitors.checkedInToday}</div>
            <div className="rpt-stat__sub">Today</div>
          </div>
          <div className="rpt-stat rpt-stat--purple">
            <div className="rpt-stat__label">Checked Out</div>
            <div className="rpt-stat__value">{visitors.checkedOutToday}</div>
            <div className="rpt-stat__sub">Today</div>
          </div>
        </div>
      )}
      {!loading && tab === "visitors" && !visitors && !error && (
        <div className="rpt-empty">
          <div className="rpt-empty__icon">🧑</div>
          <p className="rpt-empty__text">No visitor data available.</p>
        </div>
      )}

      {/* ── AUDIT LOGS ───────────────────────────────────────────────────── */}
      {!loading && tab === "audit" && (
        <>
          {auditLogs.length === 0 && !error && (
            <div className="rpt-empty">
              <div className="rpt-empty__icon">🔍</div>
              <p className="rpt-empty__text">No audit log entries found.</p>
            </div>
          )}

          {auditLogs.length > 0 && (
            <div className="rpt-table-wrap">
              <table className="rpt-table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>User</th>
                    <th>Action</th>
                    <th>IP Address</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map(log => (
                    <tr key={log.id}>
                      <td style={{ whiteSpace: "nowrap", color: "#6b7280", fontSize: ".8rem" }}>
                        {fmtDateTime(log.createdAt)}
                      </td>
                      <td>{log.userEmail}</td>
                      <td>
                        <span className={`rpt-badge ${
                          log.action.toLowerCase().includes("fail") ? "rpt-badge--red" :
                          log.action.toLowerCase().includes("login") ? "rpt-badge--green" :
                          "rpt-badge--amber"
                        }`}>
                          {log.action}
                        </span>
                      </td>
                      <td style={{ color: "#9ca3af", fontSize: ".82rem" }}>
                        {log.ipAddress ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

    </div>
  );
}
