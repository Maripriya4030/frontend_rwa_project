// =============================================================================
// SetupPage.tsx — First-time superadmin creation
//
// Calls POST /api/auth/seed-admin (no Authorization header required).
// The backend only allows this when the users table is empty.
// After successful setup, redirects to the login page.
// =============================================================================

import { useState } from "react";
import "./auth.css";
import { Card, FormField, Button, Alert } from "../shared";
import { seedAdmin } from "../../services/authService";

interface Props {
  onBack:    () => void;   // → back to login
  onSuccess: () => void;   // → login after setup
}

interface Fields {
  firstName:   string;
  lastName:    string;
  email:       string;
  phoneNumber: string;
  password:    string;
}

interface Errs {
  firstName?:   string;
  lastName?:    string;
  email?:       string;
  phoneNumber?: string;
  password?:    string;
}

function validate(f: Fields): Errs {
  const e: Errs = {};
  if (!f.firstName.trim())   e.firstName   = "First name is required.";
  if (!f.lastName.trim())    e.lastName    = "Last name is required.";
  if (!f.email.trim())       e.email       = "Email is required.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email))
                             e.email       = "Enter a valid email.";
  if (!f.phoneNumber.trim()) e.phoneNumber = "Phone number is required.";
  else if (!/^\d{10,15}$/.test(f.phoneNumber.replace(/\s/g, "")))
                             e.phoneNumber = "Enter a valid 10–15 digit number.";
  if (!f.password) {
    e.password = "Password is required.";
  } else if (f.password.length < 8
    || !/[A-Z]/.test(f.password)
    || !/\d/.test(f.password)
    || !/[^a-zA-Z0-9]/.test(f.password)) {
    e.password = "Min 8 characters with at least 1 uppercase, 1 number, and 1 special character (e.g. Admin@123).";
  }
  return e;
}

export default function SetupPage({ onBack, onSuccess }: Props) {
  const [form, setForm] = useState<Fields>({
    firstName: "", lastName: "", email: "", phoneNumber: "", password: "",
  });
  const [showPwd,  setShowPwd]  = useState(false);
  const [errs,     setErrs]     = useState<Errs>({});
  const [apiErr,   setApiErr]   = useState("");
  const [loading,  setLoading]  = useState(false);
  const [success,  setSuccess]  = useState(false);

  function set(k: keyof Fields, v: string) {
    setForm(f => ({ ...f, [k]: v }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setApiErr("");
    const errors = validate(form);
    if (Object.keys(errors).length > 0) { setErrs(errors); return; }
    setErrs({});

    setLoading(true);
    const result = await seedAdmin(form);
    setLoading(false);

    if (!result.success) {
      // If the backend rejects because users already exist, redirect to login
      // so the admin can log in and use the in-app register (Residents page).
      setApiErr(
        result.error +
        " — If a superadmin already exists, please log in and use the Residents page to register users."
      );
      return;
    }

    setSuccess(true);
    setTimeout(onSuccess, 2000);
  }

  return (
    <main className="auth-page">
      <Card className="login-card" ariaLabel="Superadmin setup form">

        <div className="login-card__logo">
          <div className="login-card__logo-icon" aria-hidden="true">🔑</div>
          <h1 className="login-card__title">First-Time Setup</h1>
          <p className="login-card__subtitle">Create the superadmin account</p>
        </div>

        {apiErr && (
          <Alert variant="error" message={apiErr} onDismiss={() => setApiErr("")} />
        )}
        {success && (
          <Alert
            variant="success"
            message="Superadmin created! Redirecting to login…"
          />
        )}

        <form className="login-form" onSubmit={handleSubmit} noValidate>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <FormField id="s-first" label="First name" type="text"
              placeholder="Raj" value={form.firstName}
              onChange={e => set("firstName", e.target.value)}
              error={errs.firstName} autoFocus />
            <FormField id="s-last" label="Last name" type="text"
              placeholder="Sharma" value={form.lastName}
              onChange={e => set("lastName", e.target.value)}
              error={errs.lastName} />
          </div>

          <FormField id="s-email" label="Email address" type="email"
            placeholder="admin@society.com" value={form.email}
            onChange={e => set("email", e.target.value)}
            error={errs.email} autoComplete="off" />

          <FormField id="s-phone" label="Phone number" type="tel"
            placeholder="9876543210" value={form.phoneNumber}
            onChange={e => set("phoneNumber", e.target.value)}
            error={errs.phoneNumber} autoComplete="off" />

          {/* Password with show/hide */}
          <div className="rwa-field">
            <label className="rwa-field__label" htmlFor="s-pwd">Password</label>
            <div className="password-wrapper">
              <input
                id="s-pwd"
                className={`rwa-input${errs.password ? " rwa-input--error" : ""}`}
                type={showPwd ? "text" : "password"}
                placeholder="Min 8 chars, uppercase, number, special"
                value={form.password}
                onChange={e => set("password", e.target.value)}
                autoComplete="new-password"
              />
              <button type="button" className="password-toggle"
                onClick={() => setShowPwd(v => !v)}
                aria-label={showPwd ? "Hide password" : "Show password"}>
                {showPwd ? "🙈" : "👁️"}
              </button>
            </div>
            {errs.password && (
              <p className="rwa-field__error" role="alert">{errs.password}</p>
            )}
          </div>

          {/* Role is fixed — always superadmin */}
          <div className="rwa-field">
            <label className="rwa-field__label">Role</label>
            <input className="rwa-input" value="Superadmin" disabled
              style={{ background: "#f3f4f6", color: "#6b7280" }} />
          </div>

          <Button type="submit" fullWidth loading={loading} disabled={success}>
            Create Superadmin
          </Button>

          <button
            type="button"
            className="login-form__forgot"
            style={{ background: "none", border: "none", padding: 0,
                     cursor: "pointer", font: "inherit", textAlign: "center" }}
            onClick={onBack}
          >
            ← Back to Login
          </button>
        </form>
      </Card>
    </main>
  );
}
