// =============================================================================
// shared/Button.tsx — Reusable button for every module in the RWA Portal
//
// WHY a shared Button instead of using <button> directly?
//   • Enforces a consistent look (primary, ghost, danger) across all pages.
//   • Centralises the loading state (spinner + disabled) so no page has to
//     re-implement it.
//   • One design change here updates every button site-wide.
// =============================================================================

import Spinner from "./Spinner";

// We extend React's built-in ButtonHTMLAttributes so callers can still pass
// onClick, type, aria-*, data-* — anything a native <button> accepts.
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Visual style preset */
  variant?: "primary" | "ghost" | "danger";
  /** When true, replaces text with a spinner and disables the button */
  loading?: boolean;
  /** Makes the button stretch to fill its container width */
  fullWidth?: boolean;
}

export default function Button({
  variant = "primary",
  loading = false,
  fullWidth = false,
  children,
  disabled,
  className = "",
  ...rest
}: ButtonProps) {
  // WHY disabled when loading?
  //   Prevents double-submit. If the user clicks "Login" and we're already
  //   waiting for the API, a second click would fire another request.
  const isDisabled = disabled || loading;

  const classes = [
    "rwa-btn",
    `rwa-btn--${variant}`,
    fullWidth ? "rwa-btn--full" : "",
    isDisabled ? "rwa-btn--disabled" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button {...rest} disabled={isDisabled} className={classes}>
      {loading ? (
        <>
          {/* aria-hidden hides the spinner from screen readers — the button
              text ("Signing in…") already conveys the state */}
          <Spinner size={16} aria-hidden="true" />
          <span style={{ marginLeft: 8 }}>Please wait…</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
