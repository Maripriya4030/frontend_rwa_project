// =============================================================================
// layout/AppLayout.tsx — App shell: responsive sidebar + main content area
//
// Sidebar collapses to hamburger overlay on mobile (< 768 px).
// Desktop: sidebar always visible at 220px.
// =============================================================================

import { useState } from "react";
import type { AuthUser } from "../../types/auth";
import "./layout.css";

interface NavItem {
  id: string;
  label: string;
  icon: string;
  roles?: string[];   // undefined = all roles
}

const NAV_ITEMS: NavItem[] = [
  { id: "dashboard",  label: "Dashboard",          icon: "⊞" },
  { id: "billing",    label: "Maintenance Billing", icon: "₹",
    roles: ["superadmin","president","secretary","treasurer","committee_member","resident","tenant"] },
  { id: "payments",   label: "Payments",            icon: "💳",
    roles: ["superadmin","president","secretary","treasurer","committee_member","resident","tenant"] },
  { id: "complaints", label: "Complaints",          icon: "📋",
    roles: ["superadmin","president","secretary","treasurer","committee_member","resident","tenant"] },
  { id: "visitors",   label: "Visitors",            icon: "🧑",
    roles: ["superadmin","president","secretary","treasurer","committee_member","resident","guard"] },
  { id: "residents",  label: "Residents",           icon: "🏠",
    roles: ["superadmin","president","secretary","treasurer","committee_member"] },
  { id: "register",    label: "Register User",       icon: "➕",
    roles: ["superadmin"] },
  { id: "unit-setup",  label: "Unit Setup",          icon: "🏗️",
    roles: ["superadmin"] },
  { id: "notices",    label: "Notices & Events",    icon: "📢",
    roles: ["superadmin","president","secretary","treasurer","committee_member","resident","tenant","guard"] },
  { id: "facilities", label: "Facility Booking",    icon: "🏋",
    roles: ["superadmin","president","secretary","treasurer","committee_member","resident","tenant","guard"] },
  { id: "vendors",    label: "Vendors & Staff",     icon: "👥",
    roles: ["superadmin","president","secretary","treasurer","committee_member"] },
  { id: "reports",    label: "Reports",             icon: "📊",
    roles: ["superadmin","president","secretary","treasurer"] },
  { id: "settings",   label: "Settings",            icon: "⚙",
    roles: ["superadmin","treasurer"] },
];

interface AppLayoutProps {
  currentUser: AuthUser;
  activePage: string;
  onNavigate: (pageId: string) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export default function AppLayout({
  currentUser,
  activePage,
  onNavigate,
  onLogout,
  children,
}: AppLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const initials = (
    (currentUser.firstName[0] ?? "") + (currentUser.lastName[0] ?? "")
  ).toUpperCase();

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.roles || item.roles.includes(currentUser.role),
  );

  function handleNav(id: string) {
    onNavigate(id);
    setSidebarOpen(false);
  }

  return (
    <div className="app-shell">

      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* ── Sidebar ─────────────────────────────────────────────────────── */}
      <aside
        className={`sidebar${sidebarOpen ? " sidebar--open" : ""}`}
        aria-label="Main navigation"
      >
        {/* Logo */}
        <div className="sidebar__logo">
          <div className="sidebar__logo-icon" aria-hidden="true">🏢</div>
          <div className="sidebar__logo-text">
            <span className="sidebar__logo-name">RWA Portal</span>
            <span className="sidebar__logo-sub">Apartment Manager</span>
          </div>
        </div>

        {/* Nav links */}
        <nav className="sidebar__nav" aria-label="Module navigation">
          {visibleNav.map((item) => (
            <button
              key={item.id}
              className={`sidebar__link${activePage === item.id ? " sidebar__link--active" : ""}`}
              onClick={() => handleNav(item.id)}
              aria-current={activePage === item.id ? "page" : undefined}
            >
              <span className="sidebar__link-icon" aria-hidden="true">
                {item.icon}
              </span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        {/* User info + logout */}
        <div className="sidebar__user">
          <div className="sidebar__avatar" aria-hidden="true">{initials}</div>
          <div className="sidebar__user-info">
            <span className="sidebar__user-name">
              {currentUser.firstName} {currentUser.lastName}
            </span>
            <span className="sidebar__user-role">{currentUser.role}</span>
          </div>
          <button
            className="sidebar__logout"
            onClick={onLogout}
            aria-label="Sign out"
            title="Sign out"
          >
            ⏏
          </button>
        </div>
      </aside>

      {/* ── Main area ────────────────────────────────────────────────────── */}
      <div className="main-wrapper">

        {/* Mobile topbar (hamburger) */}
        <header className="topbar">
          <button
            className="topbar__hamburger"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation"
            aria-expanded={sidebarOpen}
          >
            ☰
          </button>
          <span className="topbar__title">RWA Portal</span>
          <div className="topbar__avatar" aria-hidden="true">{initials}</div>
        </header>

        {/* Page content */}
        <main className="main-content" id="main-content">
          {children}
        </main>
      </div>
    </div>
  );
}
