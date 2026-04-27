// =============================================================================
// flat/FlatRegistrationPage.tsx — Resident registers their flat details
//
// WHEN is this shown?
//   After a successful login, App.tsx calls GET /api/flats/my.
//   If the response is 404 ("no_flat"), this page is displayed so the
//   resident can register their flat before accessing the dashboard.
//
// FLOW:
//   1. Page loads → GET /api/blocks fills the block dropdown
//   2. Resident fills: Block, Flat Number, Flat Type, Area, Parking Charges
//   3. Submit → POST /api/flats (with JWT; backend assigns OwnerId from token)
//   4. On success → call onRegistered(flat) so App moves to Dashboard
//   5. On failure → show server error in Alert
//
// WHY does the resident not provide OwnerId?
//   The backend reads OwnerId from the JWT sub claim — the resident cannot
//   accidentally (or maliciously) assign the flat to another user.
// =============================================================================

import { useEffect, useState } from "react";
import { Card, FormField, Button, Alert, Spinner } from "../shared";
import { getBlocks, registerFlat } from "../../services/flatService";
import type { Block, FlatDetails, RegisterFlatRequest } from "../../types/flat";
import type { AuthUser } from "../../types/auth";
import "./flat.css";

// The flat types defined in the system spec
const FLAT_TYPES = ["1BHK", "2BHK", "3BHK", "4BHK", "Penthouse"];

interface FlatRegistrationPageProps {
  currentUser: AuthUser;
  /** Called after successful registration — App switches to Dashboard */
  onRegistered: (flat: FlatDetails) => void;
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------
interface FieldErrors {
  blockId?: string;
  flatNumber?: string;
  flatType?: string;
  areaSqft?: string;
}

function validate(f: RegisterFlatRequest): FieldErrors {
  const e: FieldErrors = {};
  if (!f.blockId)               e.blockId    = "Please select a block.";
  if (!f.flatNumber.trim())     e.flatNumber  = "Flat number is required.";
  else if (!/^[A-Za-z0-9-]+$/.test(f.flatNumber))
                                e.flatNumber  = "Use letters, numbers and hyphens only (e.g. A-101).";
  if (!f.flatType)              e.flatType    = "Please select a flat type.";
  if (!f.areaSqft || f.areaSqft <= 0)
                                e.areaSqft    = "Area must be greater than 0.";
  return e;
}

export default function FlatRegistrationPage({
  currentUser,
  onRegistered,
}: FlatRegistrationPageProps) {
  // ── Blocks dropdown data ─────────────────────────────────────────────────
  const [blocks, setBlocks]           = useState<Block[]>([]);
  const [blocksLoading, setBlocksLoading] = useState(true);
  const [blocksError, setBlocksError] = useState("");

  // ── Form state ───────────────────────────────────────────────────────────
  const [form, setForm] = useState<RegisterFlatRequest>({
    blockId: "",
    flatNumber: "",
    flatType: "",
    areaSqft: 0,
    parkingCharges: 0,
    // ownerId intentionally omitted — backend reads it from JWT
  });

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState("");
  const [loading, setLoading]         = useState(false);

  // ── Load blocks on mount ─────────────────────────────────────────────────
  // WHY useEffect with empty deps?
  //   We only need the block list once when the page first appears.
  //   Re-fetching on every render would spam the API unnecessarily.
  useEffect(() => {
    (async () => {
      const result = await getBlocks();
      setBlocksLoading(false);
      if (!result.success) {
        setBlocksError("Could not load blocks. Please refresh the page.");
        return;
      }
      setBlocks(result.data);
    })();
  }, []);

  function handleChange(field: keyof RegisterFlatRequest, value: string | number) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError("");

    const errors = validate(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    setLoading(true);
    const result = await registerFlat({
      ...form,
      // normalise flat number to uppercase before sending
      flatNumber: form.flatNumber.trim().toUpperCase(),
    });
    setLoading(false);

    if (!result.success) {
      setServerError(result.error);
      return;
    }

    onRegistered(result.data);
  }

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <main className="auth-page">
      <Card className="flat-reg-card" ariaLabel="Flat registration form">

        {/* Header */}
        <div className="login-card__logo">
          <div className="login-card__logo-icon" aria-hidden="true">🏠</div>
          <h1 className="login-card__title">Register Your Flat</h1>
          <p className="login-card__subtitle">
            Welcome, {currentUser.firstName}! Please enter your flat details to get started.
          </p>
        </div>

        {/* Error banners */}
        {blocksError && <Alert variant="error" message={blocksError} />}
        {serverError && (
          <Alert variant="error" message={serverError} onDismiss={() => setServerError("")} />
        )}

        {/* Show spinner while blocks are loading */}
        {blocksLoading ? (
          <div className="flat-reg-loading">
            <Spinner size={28} label="Loading blocks…" />
            <p>Loading building blocks…</p>
          </div>
        ) : (
          <form className="login-form" onSubmit={handleSubmit} noValidate>

            {/* Block dropdown */}
            <div className="rwa-field">
              <label className="rwa-field__label" htmlFor="blockId">
                Block / Wing
              </label>
              <select
                id="blockId"
                className={`rwa-input${fieldErrors.blockId ? " rwa-input--error" : ""}`}
                value={form.blockId}
                onChange={(e) => handleChange("blockId", e.target.value)}
                aria-invalid={!!fieldErrors.blockId || undefined}
                aria-describedby={fieldErrors.blockId ? "blockId-error" : undefined}
              >
                <option value="" disabled>Select your block…</option>
                {blocks.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
              {fieldErrors.blockId && (
                <p id="blockId-error" className="rwa-field__error" role="alert">
                  {fieldErrors.blockId}
                </p>
              )}
            </div>

            {/* Flat Number + Flat Type side by side */}
            <div className="flat-reg-row">
              <FormField
                id="flatNumber"
                label="Flat number"
                type="text"
                placeholder="A-101"
                value={form.flatNumber}
                onChange={(e) => handleChange("flatNumber", e.target.value)}
                error={fieldErrors.flatNumber}
                autoFocus
              />

              <div className="rwa-field">
                <label className="rwa-field__label" htmlFor="flatType">
                  Flat type
                </label>
                <select
                  id="flatType"
                  className={`rwa-input${fieldErrors.flatType ? " rwa-input--error" : ""}`}
                  value={form.flatType}
                  onChange={(e) => handleChange("flatType", e.target.value)}
                  aria-invalid={!!fieldErrors.flatType || undefined}
                  aria-describedby={fieldErrors.flatType ? "flatType-error" : undefined}
                >
                  <option value="" disabled>Select…</option>
                  {FLAT_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
                {fieldErrors.flatType && (
                  <p id="flatType-error" className="rwa-field__error" role="alert">
                    {fieldErrors.flatType}
                  </p>
                )}
              </div>
            </div>

            {/* Area + Parking side by side */}
            <div className="flat-reg-row">
              <FormField
                id="areaSqft"
                label="Area (sq. ft.)"
                type="number"
                placeholder="1200"
                min={1}
                value={form.areaSqft || ""}
                onChange={(e) => handleChange("areaSqft", Number(e.target.value))}
                error={fieldErrors.areaSqft}
              />

              <div className="rwa-field">
                <label className="rwa-field__label" htmlFor="parkingCharges">
                  Monthly parking (₹)
                </label>
                {/* WHY a hint below the label?
                    Parking charges vary per flat. 0 = no parking slot. */}
                <input
                  id="parkingCharges"
                  className="rwa-input"
                  type="number"
                  placeholder="0"
                  min={0}
                  value={form.parkingCharges || ""}
                  onChange={(e) => handleChange("parkingCharges", Number(e.target.value))}
                />
                <p style={{ fontSize: 12, color: "var(--text)", margin: 0 }}>
                  Enter 0 if no parking slot
                </p>
              </div>
            </div>

            <Button type="submit" fullWidth loading={loading}>
              Register Flat
            </Button>
          </form>
        )}
      </Card>
    </main>
  );
}
