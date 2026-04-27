// =============================================================================
// auth/LoginPage.tsx — Module 1: Login page for the RWA Portal
//
// FLOW:
//   1. User enters email + password and clicks "Sign In"
//   2. We validate client-side (empty checks, email format)
//   3. POST /api/auth/login via authService.login()
//   4. On success → save JWT + refreshToken → call onLoginSuccess(user)
//   5. On failure → show the server error in an Alert
//
// WHY keep this component focused?
//   LoginPage only handles form state and UI feedback. The HTTP call lives in
//   authService.ts and the JWT storage lives in tokenStorage — easy to swap
//   either without touching this file.
// =============================================================================

import { useState } from "react";
import "./auth.css";
import { Card, FormField, Button, Alert } from "../shared";
import { login, tokenStorage } from "../../services/authService";
import type { AuthUser } from "../../types/auth";

interface LoginPageProps {
  /** Called when authentication succeeds — parent decides what to render next */
  onLoginSuccess: (user: AuthUser) => void;
  /** Called when the user clicks "Register" — parent switches the page */
  onGoToRegister?: () => void;
  /** Called when the user clicks "First-time setup" to create the superadmin */
  onGoToSetup?: () => void;
}

// ---------------------------------------------------------------------------
// Simple client-side validation
// WHY validate on the client at all if the server validates anyway?
//   Avoids a round-trip for obvious mistakes (empty field, bad email format).
//   Server validation is still the authoritative check — never skip it.
// ---------------------------------------------------------------------------
function validateForm(email: string, password: string) {
  const errors: { email?: string; password?: string } = {};

  if (!email.trim()) {
    errors.email = "Email is required.";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (!password) {
    errors.password = "Password is required.";
  } else if (password.length < 6) {
    errors.password = "Password must be at least 6 characters.";
  }

  return errors;
}

export default function LoginPage({ onLoginSuccess, onGoToRegister, onGoToSetup }: LoginPageProps) {
  // ---------------------------------------------------------------------------
  // State
  // WHY separate state for email, password, errors and loading instead of
  //   one big object?
  //   React batches updates automatically since React 18. Separate useState
  //   calls are simpler to read and easier to test in isolation.
  // ---------------------------------------------------------------------------
  const [email, setEmail]         = useState("");
  const [password, setPassword]   = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe]     = useState(false);
  const [fieldErrors, setFieldErrors]   = useState<{ email?: string; password?: string }>({});
  const [serverError, setServerError]   = useState("");
  const [loading, setLoading]           = useState(false);

  // ---------------------------------------------------------------------------
  // Submit handler
  // ---------------------------------------------------------------------------
  async function handleSubmit(e: React.FormEvent) {
    // WHY preventDefault()?
    //   Without it, form submission triggers a full page reload — React state
    //   is lost and our SPA navigation breaks.
    e.preventDefault();
    setServerError(""); // clear previous server error on each new attempt

    const errors = validateForm(email, password);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return; // stop here — don't call the API with invalid data
    }
    setFieldErrors({});

    setLoading(true);
    const result = await login({ email, password });
    setLoading(false);

    if (!result.success) {
      setServerError(result.error);
      return;
    }

    // Persist tokens — rememberMe could extend localStorage vs sessionStorage
    // in a future iteration. For now both use localStorage.
    // accessToken matches C# AuthResponse.AccessToken (not "token")
    tokenStorage.save(result.data.accessToken, result.data.refreshToken);
    onLoginSuccess(result.data.user);
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  return (
    <main className="auth-page">
      <Card className="login-card" ariaLabel="Login form">

        {/* ── Branding ── */}
        <div className="login-card__logo">
          <div className="login-card__logo-icon" aria-hidden="true">🏢</div>
          <h1 className="login-card__title">RWA Portal</h1>
          <p className="login-card__subtitle">Sign in to your apartment portal</p>
        </div>

        {/* ── Server-side error banner ── */}
        {serverError && (
          <Alert
            variant="error"
            message={serverError}
            onDismiss={() => setServerError("")}
          />
        )}

        {/* ── Login form ── */}
        <form className="login-form" onSubmit={handleSubmit} noValidate>
          {/*
            WHY noValidate?
              We handle validation ourselves (fieldErrors state) so the browser's
              native popups (which we can't style) don't appear alongside ours.
          */}

          <FormField
            id="email"
            label="Email address"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldErrors.email}
            autoComplete="email"
            autoFocus
          />

          {/* Password field with show/hide toggle */}
          <div className="rwa-field">
            <label className="rwa-field__label" htmlFor="password">
              Password
            </label>
            <div className="password-wrapper">
              <input
                id="password"
                className={`rwa-input${fieldErrors.password ? " rwa-input--error" : ""}`}
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                aria-invalid={!!fieldErrors.password || undefined}
                aria-describedby={fieldErrors.password ? "password-error" : undefined}
              />
              {/* Toggle button — lets users confirm they typed the password correctly */}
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
              <p id="password-error" className="rwa-field__error" role="alert">
                {fieldErrors.password}
              </p>
            )}
          </div>

          {/* Remember me + forgot password row */}
          <div className="login-form__options">
            <label className="login-form__remember">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              Remember me
            </label>
            {/* href="#" is a placeholder — wire to /forgot-password route later */}
            <a href="#" className="login-form__forgot">
              Forgot password?
            </a>
          </div>

          <Button type="submit" fullWidth loading={loading}>
            Sign In
          </Button>
        </form>

        <p className="login-card__footer">
          {onGoToRegister ? (
            <>
              New user?{" "}
              <button type="button" className="login-form__forgot"
                style={{ background: "none", border: "none", padding: 0, cursor: "pointer", font: "inherit" }}
                onClick={onGoToRegister}>
                Register here
              </button>
            </>
          ) : (
            "Problems signing in? Contact your society administrator."
          )}
        </p>

        {onGoToSetup && (
          <p style={{ textAlign: "center", marginTop: 8, fontSize: ".8rem", color: "#9ca3af" }}>
            First time?{" "}
            <button type="button"
              style={{ background: "none", border: "none", padding: 0, cursor: "pointer",
                       font: "inherit", fontSize: ".8rem", color: "#6b7280", textDecoration: "underline" }}
              onClick={onGoToSetup}>
              Create superadmin account
            </button>
          </p>
        )}
      </Card>
    </main>
  );
}
