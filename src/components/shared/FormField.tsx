// =============================================================================
// shared/FormField.tsx — Label + Input + error message row
//
// WHY bundle label, input and error into one component?
//   Every form field in the RWA portal follows: label → input → error text.
//   Extracting that pattern here means each page just passes a label and an
//   error string — the consistent layout is handled for free.
// =============================================================================

import Input from "./Input";

interface FormFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  /** When non-empty, the field is marked invalid and this text is shown */
  error?: string;
  /** id must be provided so the <label> htmlFor links to the <input> —
      this is required for screen reader accessibility */
  id: string;
}

export default function FormField({
  label,
  error,
  id,
  ...inputProps
}: FormFieldProps) {
  // WHY a derived error id?
  //   aria-describedby links the input to the error paragraph so screen
  //   readers read the error message immediately after the field label.
  const errorId = `${id}-error`;

  return (
    <div className="rwa-field">
      <label className="rwa-field__label" htmlFor={id}>
        {label}
      </label>

      <Input
        {...inputProps}
        id={id}
        hasError={!!error}
        aria-describedby={error ? errorId : undefined}
      />

      {/* Only render the error element when there is a message — avoids
          an empty paragraph taking up vertical space */}
      {error && (
        <p id={errorId} className="rwa-field__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
