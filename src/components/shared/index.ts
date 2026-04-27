// =============================================================================
// shared/index.ts — Barrel export for all shared components
//
// WHY a barrel file?
//   Instead of: import Button from "../../components/shared/Button"
//               import Alert  from "../../components/shared/Alert"
//   Callers write: import { Button, Alert } from "../shared"
//   One import line, and renaming/moving a file only needs to be fixed here.
// =============================================================================

export { default as Button } from "./Button";
export { default as Input } from "./Input";
export { default as FormField } from "./FormField";
export { default as Card } from "./Card";
export { default as Spinner } from "./Spinner";
export { default as Alert } from "./Alert";
