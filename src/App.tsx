// =============================================================================
// App.tsx — Root component: auth state, flat state, page routing
//
// URL routing via History API (no React Router):
//   http://localhost:5173/          → login
//   http://localhost:5173/dashboard → Dashboard
//   http://localhost:5173/billing   → Maintenance Billing
//   http://localhost:5173/payments  → Payments
//   … etc.
//
// navigateTo() calls window.history.pushState so the URL bar updates.
// popstate listener handles browser back/forward buttons.
// On hard refresh the URL path is read to restore the correct page.
// =============================================================================

import { useState, useEffect } from "react";
import LoginPage from "./components/auth/LoginPage";
import RegisterPage from "./components/auth/RegisterPage";
import SetupPage from "./components/auth/SetupPage";
import FlatRegistrationPage from "./components/flat/FlatRegistrationPage";
import UnitSetupPage from "./components/flat/UnitSetupPage";
import AppLayout from "./components/layout/AppLayout";
import MaintenanceBillingPage from "./components/billing/MaintenanceBillingPage";
import DashboardPage from "./components/dashboard/DashboardPage";
import PaymentsPage from "./components/payments/PaymentsPage";
import ComplaintsPage from "./components/complaints/ComplaintsPage";
import VisitorsPage from "./components/visitors/VisitorsPage";
import NoticesPage from "./components/notices/NoticesPage";
import FacilitiesPage from "./components/facilities/FacilitiesPage";
import ReportsPage from "./components/reports/ReportsPage";
import VendorsPage from "./components/vendors/VendorsPage";
import { NavigationProvider } from "./context/NavigationContext";
import type { AuthUser } from "./types/auth";
import type { FlatDetails } from "./types/flat";
import { tokenStorage, userStorage, isTokenExpired } from "./services/authService";
import { getMyFlat } from "./services/flatService";
import { registerUnauthorizedHandler } from "./services/apiFetch";

// All navigable pages inside the app shell
type Page =
  | "login" | "register" | "setup" | "flat-registration"
  | "dashboard" | "billing" | "payments" | "complaints"
  | "visitors" | "residents" | "notices" | "facilities"
  | "vendors" | "reports" | "settings" | "unit-setup";

// Pages that require authentication — unauthenticated access → redirect to login
const APP_PAGES = new Set<Page>([
  "dashboard", "billing", "payments", "complaints",
  "visitors", "residents", "notices", "facilities",
  "vendors", "reports", "settings", "register",
]);

// Roles that manage the building — skip flat registration
const ADMIN_ROLES = new Set([
  "superadmin", "president", "secretary", "treasurer", "committee_member",
]);

// ── URL ↔ Page helpers ────────────────────────────────────────────────────────

/** Read the current browser path and return the matching Page id, or null */
function pageFromPath(pathname: string): Page | null {
  const segment = pathname.replace(/^\//, "").toLowerCase() as Page;
  if (!segment) return null;
  const all: Page[] = [
    "login", "register", "setup", "flat-registration",
    "dashboard", "billing", "payments", "complaints",
    "visitors", "residents", "notices", "facilities",
    "vendors", "reports", "settings", "unit-setup",
  ];
  return all.includes(segment) ? segment : null;
}

/** Push a new URL to the browser address bar without a page reload */
function pushUrl(page: Page) {
  const path = page === "login" ? "/" : `/${page}`;
  if (window.location.pathname !== path) {
    window.history.pushState({ page }, "", path);
  }
}

// ── App ───────────────────────────────────────────────────────────────────────
export default function App() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [currentFlat, setCurrentFlat] = useState<FlatDetails | null>(null);
  // True while we are checking GET /api/flats/my after login
  const [checkingFlat, setCheckingFlat] = useState(false);
  // True while we restore an existing session on first mount (prevents login flash)
  const [restoring, setRestoring] = useState(true);

  // Initialise page from URL so hard-refresh lands on correct page
  const [page, setPageState] = useState<Page>(() => {
    const fromUrl = pageFromPath(window.location.pathname);
    return fromUrl ?? "login";
  });

  // Wrapper — always keeps URL in sync when page changes programmatically
  function setPage(next: Page) {
    setPageState(next);
    pushUrl(next);
  }

  // ── Restore session on hard-refresh / new tab ───────────────────────────
  useEffect(() => {
    const token    = tokenStorage.getAccessToken();
    const savedUser = userStorage.load();

    if (token && savedUser && !isTokenExpired(token)) {
      // Valid session — restore user and stay on whatever URL they were at
      setCurrentUser(savedUser);

      if (!ADMIN_ROLES.has(savedUser.role)) {
        // Resident / tenant: load their flat in the background
        setCheckingFlat(true);
        getMyFlat().then(result => {
          setCheckingFlat(false);
          if (result.success) {
            setCurrentFlat(result.data);
          } else if (result.error === "no_flat") {
            setPage("flat-registration");
          }
        });
      }
    } else {
      // No valid session — if the URL is a protected page, reset to login
      tokenStorage.clear();
      userStorage.clear();
      const fromUrl = pageFromPath(window.location.pathname);
      if (fromUrl && APP_PAGES.has(fromUrl)) {
        setPageState("login");
        window.history.replaceState({ page: "login" }, "", "/");
      }
    }

    setRestoring(false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Register apiFetch logout handler ────────────────────────────────────
  function handleLogout() {
    tokenStorage.clear();
    userStorage.clear();
    setCurrentUser(null);
    setCurrentFlat(null);
    setPage("login");
  }

  useEffect(() => {
    registerUnauthorizedHandler(handleLogout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Browser back / forward support ──────────────────────────────────────
  useEffect(() => {
    function onPopState(e: PopStateEvent) {
      const target = (e.state?.page as Page | undefined)
        ?? pageFromPath(window.location.pathname)
        ?? "login";

      // If user is not logged in and tries to navigate to an app page → login
      if (!currentUser && APP_PAGES.has(target)) {
        setPageState("login");
        pushUrl("login");
        return;
      }
      setPageState(target);
    }

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [currentUser]); // re-bind whenever auth state changes

  // ── Replace initial history entry so popstate fires on first back ────────
  useEffect(() => {
    window.history.replaceState({ page }, "", window.location.pathname);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Auth handlers ────────────────────────────────────────────────────────
  async function handleLoginSuccess(user: AuthUser) {
    userStorage.save(user);
    setCurrentUser(user);
    if (ADMIN_ROLES.has(user.role)) {
      setPage("dashboard");
      return;
    }
    // Resident / tenant: check if they already have a flat registered
    setCheckingFlat(true);
    const flatResult = await getMyFlat();
    setCheckingFlat(false);
    if (flatResult.success) {
      // Flat already registered — go straight to dashboard
      setCurrentFlat(flatResult.data);
      setPage("dashboard");
    } else if (flatResult.error === "no_flat") {
      // 404 sentinel — first login, need to register
      setPage("flat-registration");
    } else {
      // Network/server error — go to dashboard anyway, let user navigate
      setPage("dashboard");
    }
  }

  function handleFlatRegistered(flat: FlatDetails) {
    setCurrentFlat(flat);
    setPage("dashboard");
  }

  // ── navigateTo — used by NavigationProvider + AppLayout ─────────────────
  function navigateTo(id: string): void {
    // Admins: "Residents" nav item → register new user page
    if (id === "residents" && ADMIN_ROLES.has(currentUser?.role ?? "")) {
      setPage("register");
      return;
    }
    setPage(id as Page);
  }

  // ── Session restore in progress — show spinner to avoid login flash ────────
  if (restoring) {
    return (
      <div style={{
        minHeight: "100vh", display: "flex", alignItems: "center",
        justifyContent: "center", background: "#f9fafb",
      }}>
        <div style={{
          width: 36, height: 36, border: "3px solid #e5e7eb",
          borderTopColor: "#2563eb", borderRadius: "50%",
          animation: "spin .7s linear infinite",
        }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  // ── Not authenticated ────────────────────────────────────────────────────
  if (!currentUser) {
    if (page === "setup") {
      return (
        <SetupPage
          onBack={() => setPage("login")}
          onSuccess={() => setPage("login")}
        />
      );
    }
    return (
      <LoginPage
        onLoginSuccess={handleLoginSuccess}
        onGoToSetup={() => setPage("setup")}
      />
    );
  }

  // ── Checking if resident already has a flat (post-login async check) ─────
  if (checkingFlat) {
    return (
      <div style={{
        minHeight: "100vh", display: "flex", alignItems: "center",
        justifyContent: "center", flexDirection: "column", gap: 16,
        background: "#f9fafb", color: "#6b7280", fontFamily: "system-ui, sans-serif",
      }}>
        <div style={{
          width: 36, height: 36, border: "3px solid #e5e7eb",
          borderTopColor: "#2563eb", borderRadius: "50%",
          animation: "spin .7s linear infinite",
        }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        <p style={{ margin: 0, fontSize: ".9rem" }}>Loading your account…</p>
      </div>
    );
  }

  // ── Resident: flat registration step ────────────────────────────────────
  if (page === "flat-registration") {
    return (
      <FlatRegistrationPage
        currentUser={currentUser}
        onRegistered={handleFlatRegistered}
      />
    );
  }

  // ── App shell ────────────────────────────────────────────────────────────
  return (
    <NavigationProvider navigate={navigateTo}>
      <AppLayout
        currentUser={currentUser}
        activePage={page}
        onNavigate={navigateTo}
        onLogout={handleLogout}
      >
        {/* Admin: register new user */}
        {page === "register" && ADMIN_ROLES.has(currentUser.role) && (
          <RegisterPage
            currentUserRole={currentUser.role}
            onBack={() => setPage("dashboard")}
            onRegistered={() => setPage("dashboard")}
          />
        )}

        {/* Superadmin: create blocks and flats during system initialisation */}
        {page === "unit-setup" && currentUser.role === "superadmin" && (
          <UnitSetupPage />
        )}

        {page === "dashboard" && (
          <DashboardPage currentUser={currentUser} onLogout={handleLogout} />
        )}

        {page === "billing" && (
          <MaintenanceBillingPage currentUser={currentUser} currentFlat={currentFlat} />
        )}

        {page === "payments" && (
          <PaymentsPage currentUser={currentUser} currentFlat={currentFlat} />
        )}

        {page === "complaints" && (
          <ComplaintsPage currentUser={currentUser} />
        )}

        {page === "visitors" && (
          <VisitorsPage currentUser={currentUser} currentFlat={currentFlat} />
        )}

        {page === "notices" && (
          <NoticesPage currentUser={currentUser} />
        )}

        {page === "facilities" && (
          <FacilitiesPage currentUser={currentUser} />
        )}

        {page === "reports" && (
          <ReportsPage currentUser={currentUser} />
        )}

        {page === "vendors" && (
          <VendorsPage currentUser={currentUser} />
        )}

        {/* Placeholder for unbuilt modules */}
        {page !== "dashboard" && page !== "billing" && page !== "payments"
          && page !== "complaints" && page !== "visitors" && page !== "notices"
          && page !== "facilities" && page !== "reports" && page !== "vendors"
          && page !== "register" && page !== "unit-setup" && (
          <ComingSoon page={page} flat={currentFlat} />
        )}
      </AppLayout>
    </NavigationProvider>
  );
}

// ── Coming Soon placeholder ───────────────────────────────────────────────────
function ComingSoon({ page, flat }: { page: Page; flat: FlatDetails | null }) {
  const labels: Record<string, string> = {
    complaints: "Complaints",
    visitors:   "Visitors",
    residents:  "Residents",
    notices:    "Notices & Events",
    facilities: "Facility Booking",
    vendors:    "Vendors & Staff",
    reports:    "Reports",
    settings:   "Settings",
  };

  const icons: Record<string, string> = {
    complaints: "📋", visitors: "🧑", residents: "🏠",
    notices: "📢", facilities: "🏋", vendors: "👥",
    reports: "📊", settings: "⚙",
  };

  return (
    <div className="coming-soon">
      <div className="coming-soon__icon">{icons[page] ?? "🔧"}</div>
      <h2 className="coming-soon__title">{labels[page] ?? page}</h2>
      <p className="coming-soon__sub">This module is coming soon.</p>
      {flat && (
        <p className="coming-soon__sub" style={{ marginTop: 8 }}>
          Your flat: <strong>{flat.flatNumber}</strong> · {flat.blockName}
        </p>
      )}
    </div>
  );
}
