// =============================================================================
// shared/Input.tsx — Reusable text / password / email input
//
// WHY separate Input from FormField?
//   Input = the raw <input> element with styling.
//   FormField = Input + label + error message (the full form row).
//   Keeping them separate lets us use Input inside custom layouts while
//   FormField handles the standard label-input-error pattern automatically.
// =============================================================================

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Highlights the border red when true — driven by validation state */
  hasError?: boolean;
}

export default function Input({ hasError = false, className = "", ...rest }: InputProps) {
  const classes = [
    "rwa-input",
    hasError ? "rwa-input--error" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <input
      {...rest}
      className={classes}
      // WHY aria-invalid?
      //   Screen readers announce "invalid entry" when this is true, giving
      //   visually impaired users the same feedback sighted users see via
      //   the red border.
      aria-invalid={hasError || undefined}
    />
  );
}
