// =============================================================================
// shared/Spinner.tsx — Animated loading indicator (CSS-only, no library)
//
// WHY CSS animation instead of an animated GIF or icon library?
//   • Zero extra dependencies — no react-icons, no lottie.
//   • The spin is driven by the CSS @keyframes in shared.css, so it respects
//     the user's "prefers-reduced-motion" media query automatically.
// =============================================================================

interface SpinnerProps {
  /** Diameter in pixels — defaults to 24 */
  size?: number;
  /** Used when spinner is the sole loading indicator (not inside a button) */
  label?: string;
  "aria-hidden"?: boolean | "true" | "false";
}

export default function Spinner({
  size = 24,
  label = "Loading…",
  "aria-hidden": ariaHidden,
}: SpinnerProps) {
  return (
    // WHY role="status"?
    //   Announces "Loading" to screen readers without interrupting current
    //   focus. role="alert" would be too aggressive — it interrupts the user.
    <span
      role={ariaHidden ? undefined : "status"}
      aria-label={ariaHidden ? undefined : label}
      aria-hidden={ariaHidden}
      className="rwa-spinner"
      style={{ width: size, height: size }}
    />
  );
}
