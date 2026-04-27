// =============================================================================
// flat/UnitSetupPage.tsx — Superadmin: system initialisation
//
// Two tabs:
//   1. Blocks  — create building blocks/wings, view existing
//   2. Add Flat — create a single flat and assign it to a registered resident/tenant
//
// Backend:
//   POST /api/blocks  → create block
//   GET  /api/blocks  → list blocks
//   POST /api/flats   → create flat (ownerId must be a registered user)
//   GET  /api/users   → populate owner dropdown
// =============================================================================

import { useState, useEffect } from "react";
import { FormField, Button, Alert, Spinner } from "../shared";
import { getBlocks, createBlock, registerFlat } from "../../services/flatService";
import { getUsers } from "../../services/userService";
import type { Block } from "../../types/flat";
import type { UserSummary } from "../../types/user";
import "./flat.css";

const FLAT_TYPES = ["1BHK", "2BHK", "3BHK", "4BHK", "Penthouse"];
const OWNER_ROLES = ["resident", "tenant"];

type Tab = "blocks" | "flat";

interface FlatForm {
  blockId: string;
  flatNumber: string;
  flatType: string;
  areaSqft: number | "";
  parkingCharges: number | "";
  ownerId: string;
}

const EMPTY_FLAT: FlatForm = {
  blockId: "", flatNumber: "", flatType: "",
  areaSqft: "", parkingCharges: "", ownerId: "",
};

export default function UnitSetupPage() {
  const [tab, setTab] = useState<Tab>("blocks");

  // ── Block state ──────────────────────────────────────────────────────────
  const [blocks, setBlocks]             = useState<Block[]>([]);
  const [blocksLoading, setBlocksLoading] = useState(true);
  const [blockName, setBlockName]       = useState("");
  const [blockNameError, setBlockNameError] = useState("");
  const [blockServerError, setBlockServerError] = useState("");
  const [blockSuccess, setBlockSuccess] = useState("");
  const [blockLoading, setBlockLoading] = useState(false);

  // ── Flat state ───────────────────────────────────────────────────────────
  const [users, setUsers]               = useState<UserSummary[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [flatForm, setFlatForm]         = useState<FlatForm>(EMPTY_FLAT);
  const [flatErrors, setFlatErrors]     = useState<Partial<Record<keyof FlatForm, string>>>({});
  const [flatServerError, setFlatServerError] = useState("");
  const [flatSuccess, setFlatSuccess]   = useState("");
  const [flatLoading, setFlatLoading]   = useState(false);

  // ── Load data on mount ───────────────────────────────────────────────────
  useEffect(() => {
    loadBlocks();
    loadUsers();
  }, []);

  async function loadBlocks() {
    setBlocksLoading(true);
    const result = await getBlocks();
    setBlocksLoading(false);
    if (result.success) setBlocks(result.data);
  }

  async function loadUsers() {
    setUsersLoading(true);
    const result = await getUsers();
    setUsersLoading(false);
    if (result.success) setUsers(result.data);
  }

  // ── Create block ─────────────────────────────────────────────────────────
  async function handleCreateBlock(e: React.FormEvent) {
    e.preventDefault();
    setBlockNameError("");
    setBlockServerError("");
    setBlockSuccess("");

    if (!blockName.trim()) {
      setBlockNameError("Block name is required.");
      return;
    }

    setBlockLoading(true);
    const result = await createBlock(blockName.trim());
    setBlockLoading(false);

    if (!result.success) {
      setBlockServerError(result.error);
      return;
    }

    setBlockSuccess(`"${result.data.name}" added successfully.`);
    setBlockName("");
    setBlocks((prev) =>
      [...prev, result.data].sort((a, b) => a.name.localeCompare(b.name))
    );
  }

  // ── Create flat ──────────────────────────────────────────────────────────
  function validateFlat(): Partial<Record<keyof FlatForm, string>> {
    const e: Partial<Record<keyof FlatForm, string>> = {};
    if (!flatForm.blockId)                   e.blockId    = "Please select a block.";
    if (!flatForm.flatNumber.trim())         e.flatNumber = "Flat number is required.";
    else if (!/^[A-Za-z0-9-]+$/.test(flatForm.flatNumber))
                                             e.flatNumber = "Letters, numbers and hyphens only (e.g. A-101).";
    if (!flatForm.flatType)                  e.flatType   = "Please select a flat type.";
    if (!flatForm.areaSqft || flatForm.areaSqft <= 0)
                                             e.areaSqft   = "Area must be greater than 0.";
    if (!flatForm.ownerId)                   e.ownerId    = "Please select an owner.";
    return e;
  }

  async function handleCreateFlat(e: React.FormEvent) {
    e.preventDefault();
    setFlatServerError("");
    setFlatSuccess("");

    const errors = validateFlat();
    if (Object.keys(errors).length) { setFlatErrors(errors); return; }
    setFlatErrors({});

    setFlatLoading(true);
    const result = await registerFlat({
      blockId:        flatForm.blockId,
      flatNumber:     flatForm.flatNumber.trim().toUpperCase(),
      flatType:       flatForm.flatType,
      areaSqft:       Number(flatForm.areaSqft),
      parkingCharges: Number(flatForm.parkingCharges) || 0,
      ownerId:        flatForm.ownerId,
    });
    setFlatLoading(false);

    if (!result.success) {
      setFlatServerError(result.error);
      return;
    }

    const owner = users.find((u) => u.id === flatForm.ownerId);
    setFlatSuccess(
      `Flat ${result.data.flatNumber} created in ${result.data.blockName}` +
      (owner ? ` and assigned to ${owner.firstName} ${owner.lastName}.` : ".")
    );
    setFlatForm(EMPTY_FLAT);
  }

  const ownerOptions = users.filter((u) =>
    OWNER_ROLES.includes(u.roleName.toLowerCase())
  );

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="unit-setup">

      {/* Page header */}
      <div className="unit-setup__header">
        <h1 className="unit-setup__title">Unit Setup</h1>
        <p className="unit-setup__sub">
          System initialisation — create building blocks and assign flat units to registered residents.
        </p>
      </div>

      {/* Tabs */}
      <div className="unit-setup__tabs">
        <button
          className={`unit-tab${tab === "blocks" ? " unit-tab--active" : ""}`}
          onClick={() => setTab("blocks")}
        >
          🏗️ Blocks
        </button>
        <button
          className={`unit-tab${tab === "flat" ? " unit-tab--active" : ""}`}
          onClick={() => setTab("flat")}
        >
          🏠 Add Flat
        </button>
      </div>

      {/* ── TAB: Blocks ──────────────────────────────────────────────────── */}
      {tab === "blocks" && (
        <div className="unit-setup__panel">

          {/* Create block */}
          <div className="unit-card">
            <h2 className="unit-card__title">Create Block / Wing</h2>

            {blockServerError && (
              <Alert variant="error" message={blockServerError} onDismiss={() => setBlockServerError("")} />
            )}
            {blockSuccess && (
              <Alert variant="success" message={blockSuccess} onDismiss={() => setBlockSuccess("")} />
            )}

            <form className="unit-inline-form" onSubmit={handleCreateBlock} noValidate>
              <div style={{ flex: 1 }}>
                <input
                  className={`rwa-input${blockNameError ? " rwa-input--error" : ""}`}
                  type="text"
                  placeholder="e.g. Block A, Tower 1, Wing B"
                  value={blockName}
                  onChange={(e) => { setBlockName(e.target.value); setBlockNameError(""); }}
                  maxLength={60}
                  aria-label="Block name"
                />
                {blockNameError && (
                  <p className="rwa-field__error" role="alert">{blockNameError}</p>
                )}
              </div>
              <Button type="submit" loading={blockLoading}>Add Block</Button>
            </form>
          </div>

          {/* Existing blocks */}
          <div className="unit-card">
            <h2 className="unit-card__title">
              Existing Blocks
              <span className="unit-badge">{blocks.length}</span>
            </h2>

            {blocksLoading ? (
              <div className="flat-reg-loading">
                <Spinner size={24} label="Loading blocks…" />
              </div>
            ) : blocks.length === 0 ? (
              <p className="unit-empty">No blocks yet. Add the first one above.</p>
            ) : (
              <div className="unit-block-grid">
                {blocks.map((b) => (
                  <div key={b.id} className="unit-block-card">
                    <span className="unit-block-card__icon">🏢</span>
                    <span className="unit-block-card__name">{b.name}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── TAB: Add Flat ────────────────────────────────────────────────── */}
      {tab === "flat" && (
        <div className="unit-setup__panel">
          <div className="unit-card">
            <h2 className="unit-card__title">Create Flat / Unit</h2>

            {flatServerError && (
              <Alert variant="error" message={flatServerError} onDismiss={() => setFlatServerError("")} />
            )}
            {flatSuccess && (
              <Alert variant="success" message={flatSuccess} onDismiss={() => setFlatSuccess("")} />
            )}

            <form className="login-form" onSubmit={handleCreateFlat} noValidate>

              {/* Block */}
              <div className="rwa-field">
                <label className="rwa-field__label" htmlFor="us-blockId">Block / Wing</label>
                <select
                  id="us-blockId"
                  className={`rwa-input${flatErrors.blockId ? " rwa-input--error" : ""}`}
                  value={flatForm.blockId}
                  onChange={(e) => setFlatForm((p) => ({ ...p, blockId: e.target.value }))}
                >
                  <option value="" disabled>Select a block…</option>
                  {blocks.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
                {flatErrors.blockId && (
                  <p className="rwa-field__error" role="alert">{flatErrors.blockId}</p>
                )}
              </div>

              {/* Flat Number + Type */}
              <div className="flat-reg-row">
                <FormField
                  id="us-flatNumber"
                  label="Flat number"
                  type="text"
                  placeholder="A-101"
                  value={flatForm.flatNumber}
                  onChange={(e) => setFlatForm((p) => ({ ...p, flatNumber: e.target.value }))}
                  error={flatErrors.flatNumber}
                />
                <div className="rwa-field">
                  <label className="rwa-field__label" htmlFor="us-flatType">Flat type</label>
                  <select
                    id="us-flatType"
                    className={`rwa-input${flatErrors.flatType ? " rwa-input--error" : ""}`}
                    value={flatForm.flatType}
                    onChange={(e) => setFlatForm((p) => ({ ...p, flatType: e.target.value }))}
                  >
                    <option value="" disabled>Select…</option>
                    {FLAT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  {flatErrors.flatType && (
                    <p className="rwa-field__error" role="alert">{flatErrors.flatType}</p>
                  )}
                </div>
              </div>

              {/* Area + Parking */}
              <div className="flat-reg-row">
                <FormField
                  id="us-areaSqft"
                  label="Area (sq. ft.)"
                  type="number"
                  placeholder="1200"
                  min={1}
                  value={flatForm.areaSqft}
                  onChange={(e) => setFlatForm((p) => ({ ...p, areaSqft: e.target.value === "" ? "" : Number(e.target.value) }))}
                  error={flatErrors.areaSqft}
                />
                <div className="rwa-field">
                  <label className="rwa-field__label" htmlFor="us-parking">Monthly parking (₹)</label>
                  <input
                    id="us-parking"
                    className="rwa-input"
                    type="number"
                    placeholder="0"
                    min={0}
                    value={flatForm.parkingCharges}
                    onChange={(e) => setFlatForm((p) => ({ ...p, parkingCharges: e.target.value === "" ? "" : Number(e.target.value) }))}
                  />
                  <p style={{ fontSize: 12, color: "var(--text)", margin: 0 }}>Enter 0 if no parking</p>
                </div>
              </div>

              {/* Owner */}
              <div className="rwa-field">
                <label className="rwa-field__label" htmlFor="us-owner">Assign Owner</label>

                {usersLoading ? (
                  <div style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14, color: "var(--text)" }}>
                    <Spinner size={16} label="Loading users…" /> Loading registered users…
                  </div>
                ) : ownerOptions.length === 0 ? (
                  <p className="unit-empty" style={{ textAlign: "left", padding: "8px 0" }}>
                    No residents or tenants registered yet. Register users first via the "Register User" page.
                  </p>
                ) : (
                  <select
                    id="us-owner"
                    className={`rwa-input${flatErrors.ownerId ? " rwa-input--error" : ""}`}
                    value={flatForm.ownerId}
                    onChange={(e) => setFlatForm((p) => ({ ...p, ownerId: e.target.value }))}
                  >
                    <option value="" disabled>Select a resident or tenant…</option>
                    {ownerOptions.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.firstName} {u.lastName} — {u.email} ({u.roleName})
                      </option>
                    ))}
                  </select>
                )}
                {flatErrors.ownerId && (
                  <p className="rwa-field__error" role="alert">{flatErrors.ownerId}</p>
                )}
              </div>

              <Button type="submit" fullWidth loading={flatLoading} disabled={usersLoading || ownerOptions.length === 0}>
                Create Flat
              </Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
