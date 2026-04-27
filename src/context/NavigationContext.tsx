// =============================================================================
// context/NavigationContext.tsx — App-wide navigation without prop drilling
//
// Usage (inside any component):
//   const navigate = useAppNavigate();
//   navigate("billing");          // go to billing page
//   navigate("dashboard");        // go to dashboard
// =============================================================================

import { createContext, useContext } from "react";

// All navigable page IDs — keep in sync with the Page type in App.tsx
export type AppPage =
  | "dashboard" | "billing" | "payments" | "complaints"
  | "visitors"  | "residents" | "notices" | "facilities"
  | "vendors"   | "reports"   | "settings";

export type NavigateFn = (page: AppPage) => void;

const NavigationContext = createContext<NavigateFn | null>(null);

/** Wrap your app with this provider and pass the navigate function */
export function NavigationProvider({
  navigate,
  children,
}: {
  navigate: (page: string) => void;  // accepts string so App.tsx doesn't need a cast
  children: React.ReactNode;
}) {
  return (
    <NavigationContext.Provider value={navigate}>
      {children}
    </NavigationContext.Provider>
  );
}

/**
 * Call this hook inside any component to get the navigate function.
 *
 * Example:
 *   const navigate = useAppNavigate();
 *   <button onClick={() => navigate("billing")}>Go to Billing</button>
 */
export function useAppNavigate(): NavigateFn {
  const fn = useContext(NavigationContext);
  if (!fn) throw new Error("useAppNavigate must be used inside NavigationProvider");
  return fn;
}
