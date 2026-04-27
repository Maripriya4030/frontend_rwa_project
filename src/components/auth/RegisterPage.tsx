// =============================================================================
// auth/RegisterPage.tsx — Module 1: Create a new portal user (admin-only)
//
// Backend route: POST /api/auth/register
// Required role: superadmin, president, or secretary  [Authorize(Roles="...")]
//
// FLOW:
//   1. Admin fills the form (name, email, phone, password, role)
//   2. Client-side validation runs first (avoids pointless API round-trips)
//   3. POST /api/auth/register with the admin's JWT in the Authorization header
//   4. On success → show a success banner, then call onRegistered() after 2s
//   5. On failure → show the server error in an Alert
//
// WHY is this admin-only?
//   The RWA portal is a closed community — only verified residents get accounts.
//   A secretary vets each resident before creating their account. There is no
//   self-registration, which prevents unauthorized access to billing/notices.
// =============================================================================

import { useState } from "react";
import "./auth.css";
import { Card, FormField, Button, Alert } from "../shared";
import { register, tokenStorage } from "../../services/authService";
import type { RegisterRequest } from "../../types/auth";

// All 8 roles seeded in AppDbContext.cs → OnModelCreating → HasData()
const ALL_ROLES: { id: number; label: string; icon: string; desc: string }[] = [
  { id: 1, label: "Superadmin",       icon: "🛡️", desc: "Full system access" },
  { id: 2, label: "President",        icon: "👑", desc: "Association president" },
  { id: 3, label: "Secretary",        icon: "📋", desc: "Manages records & notices" },
  { id: 4, label: "Treasurer",        icon: "💰", desc: "Handles billing & payments" },
  { id: 5, label: "Committee Member", icon: "🤝", desc: "Governing committee" },
  { id: 6, label: "Resident",         icon: "🏠", desc: "Flat owner or permanent resident" },
  { id: 7, label: "Tenant",           icon: "🔑", desc: "Renting a flat" },
  { id: 8, label: "Guard",            icon: "🪪", desc: "Security / gate staff" },
];

// Which role IDs each logged-in role is allowed to register
const REGISTERABLE_BY: Record<string, number[]> = {
  superadmin:       [1, 2, 3, 4, 5, 6, 7, 8],
  president:        [3, 4, 5, 6, 7, 8],
  secretary:        [6, 7, 8],
  treasurer:        [6, 7],
  committee_member: [6, 7],
};

interface RegisterPageProps {
  /** The role of the currently logged-in admin — drives the role dropdown */
  currentUserRole: string;
  /** Called when the user clicks "Back" */
  onBack: () => void;
  /** Called after a successful registration so App can navigate away */
  onRegistered: () => void;
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------
interface FieldErrors {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  password?: string;
  roleId?: string;
}

function validate(fields: RegisterRequest): FieldErrors {
  const e: FieldErrors = {};

  if (!fields.firstName.trim())        e.firstName = "First name is required.";
  if (!fields.lastName.trim())         e.lastName  = "Last name is required.";

  if (!fields.email.trim())            e.email = "Email is required.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email))
                                       e.email = "Enter a valid email address.";

  if (!fields.phoneNumber.trim())      e.phone = "Phone number is required.";
  else if (!/^\d{10,15}$/.test(fields.phoneNumber.replace(/\s/g, "")))
                                       e.phone = "Enter a valid 10–15 digit phone number.";

  if (!fields.password) {
    e.password = "Password is required.";
  } else if (fields.password.length < 8
    || !/[A-Z]/.test(fields.password)
    || !/\d/.test(fields.password)
    || !/[^a-zA-Z0-9]/.test(fields.password)) {
    e.password = "Min 8 characters with at least 1 uppercase, 1 number, and 1 special character (e.g. Admin@123).";
  }

  if (!fields.roleId)                  e.roleId = "Please select a role.";

  return e;
}

export default function RegisterPage({ currentUserRole, onBack, onRegistered }: RegisterPageProps) {
  const allowedIds = REGISTERABLE_BY[currentUserRole] ?? [6, 7];
  const ROLES = ALL_ROLES.filter((r) => allowedIds.includes(r.id));

  const [form, setForm] = useState<RegisterRequest>({
    firstName: "",
    lastName: "",
    email: "",
    phoneNumber: "",
    password: "",
    roleId: 0,
  });

  const [showPassword, setShowPassword]   = useState(false);
  const [fieldErrors, setFieldErrors]     = useState<FieldErrors>({});
  const [serverError, setServerError]     = useState("");
  const [successMsg, setSuccessMsg]       = useState("");
  const [loading, setLoading]             = useState(false);

  function handleChange(field: keyof RegisterRequest, value: string | number) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError("");
    setSuccessMsg("");

    const errors = validate(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    // WHY read token here?
    //   POST /api/auth/register requires a valid admin JWT.
    //   The logged-in admin's token is in localStorage (saved at login).
    //   We pass it explicitly to register() so the function is easy to test.
    const token = tokenStorage.getAccessToken() ?? "";

    setLoading(true);
    const result = await register(form, token);
    setLoading(false);

    if (!result.success) {
      setServerError(result.error);
      return;
    }

    // Show the server's confirmation message (includes temp-password SMS note)
    setSuccessMsg(
      `${result.data.firstName} ${result.data.lastName} registered as ${result.data.role}. ${result.data.message}`
    );

    // Navigate back after 2 s so the admin can read the success message
    setTimeout(onRegistered, 2000);
  }

  return (
    <main className="auth-page">
      <Card className="login-card" ariaLabel="Register new user form">

        {/* ── Branding ── */}
        <div className="login-card__logo">
          <div className="login-card__logo-icon" aria-hidden="true">👤</div>
          <h1 className="login-card__title">Register User</h1>
          <p className="login-card__subtitle">Create a new portal account</p>
        </div>

        {/* ── Feedback banners ── */}
        {serverError && (
          <Alert variant="error" message={serverError} onDismiss={() => setServerError("")} />
        )}
        {successMsg && (
          <Alert variant="success" message={successMsg} />
        )}

        {/* ── Form ── */}
        <form className="login-form" onSubmit={handleSubmit} noValidate>

          {/* Name row — two fields side by side */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <FormField
              id="firstName"
              label="First name"
              type="text"
              placeholder="Raj"
              value={form.firstName}
              onChange={(e) => handleChange("firstName", e.target.value)}
              error={fieldErrors.firstName}
              autoComplete="given-name"
              autoFocus
            />
            <FormField
              id="lastName"
              label="Last name"
              type="text"
              placeholder="Sharma"
              value={form.lastName}
              onChange={(e) => handleChange("lastName", e.target.value)}
              error={fieldErrors.lastName}
              autoComplete="family-name"
            />
          </div>

          <FormField
            id="reg-email"
            label="Email address"
            type="email"
            placeholder="raj.sharma@example.com"
            value={form.email}
            onChange={(e) => handleChange("email", e.target.value)}
            error={fieldErrors.email}
            autoComplete="off"
          />

          <FormField
            id="phone"
            label="Phone number"
            type="tel"
            placeholder="9876543210"
            value={form.phoneNumber}
            onChange={(e) => handleChange("phoneNumber", e.target.value)}
            error={fieldErrors.phone}
            autoComplete="off"
          />

          {/* Password with show/hide toggle */}
          <div className="rwa-field">
            <label className="rwa-field__label" htmlFor="reg-password">
              Temporary password
            </label>
            <div className="password-wrapper">
              <input
                id="reg-password"
                className={`rwa-input${fieldErrors.password ? " rwa-input--error" : ""}`}
                type={showPassword ? "text" : "password"}
                placeholder="Min 8 characters"
                value={form.password}
                onChange={(e) => handleChange("password", e.target.value)}
                autoComplete="new-password"
                aria-invalid={!!fieldErrors.password || undefined}
                aria-describedby={fieldErrors.password ? "reg-password-error" : undefined}
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "🙈" : "👁️"}
              </button>
            </div>
            {fieldErrors.password && (
              <p id="reg-password-error" className="rwa-field__error" role="alert">
                {fieldErrors.password}
              </p>
            )}
          </div>

          {/* Role card list */}
          <div className="rwa-field">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <label className="rwa-field__label" style={{ marginBottom: 0 }}>Role</label>
              {form.roleId !== 0 && (
                <button
                  type="button"
                  className="login-form__forgot"
                  style={{ background: "none", border: "none", padding: 0, cursor: "pointer", font: "inherit", fontSize: "0.8rem" }}
                  onClick={() => handleChange("roleId", 0)}
                >
                  Change
                </button>
              )}
            </div>
            <div
              className={`role-list${fieldErrors.roleId ? " role-list--error" : ""}`}
              role="radiogroup"
              aria-label="Select a role"
              style={{ marginTop: 8 }}
            >
              {ROLES.filter((r) => form.roleId === 0 || form.roleId === r.id).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className={`role-card${form.roleId === r.id ? " role-card--selected" : ""}`}
                  onClick={() => handleChange("roleId", r.id)}
                  aria-pressed={form.roleId === r.id}
                >
                  <span className="role-card__icon">{r.icon}</span>
                  <span className="role-card__body">
                    <span className="role-card__label">{r.label}</span>
                    <span className="role-card__desc">{r.desc}</span>
                  </span>
                  {form.roleId === r.id && (
                    <span className="role-card__check">✓</span>
                  )}
                </button>
              ))}
            </div>
            {fieldErrors.roleId && (
              <p id="roleId-error" className="rwa-field__error" role="alert">
                {fieldErrors.roleId}
              </p>
            )}
          </div>

          <Button type="submit" fullWidth loading={loading}>
            Create Account
          </Button>

          {/* Back link */}
          <button
            type="button"
            className="login-form__forgot"
            style={{ background: "none", border: "none", padding: 0, cursor: "pointer", font: "inherit", textAlign: "center" }}
            onClick={onBack}
          >
            ← Back
          </button>
        </form>
      </Card>
    </main>
  );
}
