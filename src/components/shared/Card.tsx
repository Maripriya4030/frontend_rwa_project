// =============================================================================
// shared/Card.tsx — White elevated container used across all portal pages
//
// WHY a Card component?
//   The login box, billing summary, notice board — all share the same
//   "rounded box with shadow" pattern. One Card component means one place
//   to adjust padding, border-radius, or shadow for the whole app.
// =============================================================================

interface CardProps {
  children: React.ReactNode;
  className?: string;
  /** Optional accessible heading for the card region (used by screen readers) */
  ariaLabel?: string;
}

export default function Card({ children, className = "", ariaLabel }: CardProps) {
  return (
    // role="region" + aria-label turns the card into a landmark that screen
    // reader users can navigate to directly (like skipping to "Login form").
    <div
      className={`rwa-card ${className}`.trim()}
      role={ariaLabel ? "region" : undefined}
      aria-label={ariaLabel}
    >
      {children}
    </div>
  );
}
