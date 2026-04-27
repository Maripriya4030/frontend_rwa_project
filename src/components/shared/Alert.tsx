// =============================================================================
// shared/Alert.tsx — Inline feedback banner (error, success, info, warning)
//
// WHY an Alert component instead of <p style="color:red">?
//   • role="alert" causes screen readers to announce the message immediately
//     when it appears — critical for login error feedback.
//   • Centralises icon + color logic so every module gets consistent feedback
//     messages without copying markup.
// =============================================================================

type AlertVariant = "error" | "success" | "info" | "warning";

interface AlertProps {
  variant?: AlertVariant;
  message: string;
  onDismiss?: () => void;
}

// Simple SVG icons inline — avoids pulling in an icon library for just 4 icons
const ICONS: Record<AlertVariant, string> = {
  error: "✕",
  success: "✓",
  info: "ℹ",
  warning: "⚠",
};

export default function Alert({
  variant = "error",
  message,
  onDismiss,
}: AlertProps) {
  if (!message) return null;

  return (
    // role="alert" is a live region — the browser announces the content to
    // screen readers the moment this element mounts, even without focus.
    <div className={`rwa-alert rwa-alert--${variant}`} role="alert">
      <span className="rwa-alert__icon" aria-hidden="true">
        {ICONS[variant]}
      </span>
      <span className="rwa-alert__message">{message}</span>

      {onDismiss && (
        <button
          className="rwa-alert__dismiss"
          onClick={onDismiss}
          aria-label="Dismiss message"
        >
          ×
        </button>
      )}
    </div>
  );
}
