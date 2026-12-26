type CalculatorEvent =
  | "Calculator loaded"
  | "Chain unavailable"
  | "Calculator edited"
  | "Trade shared"
  | "Shared trade opened"
  | "Scenario explored"
  | "Scenario unavailable";

export function track(event: CalculatorEvent, source?: string) {
  // Keep the payload free of symbols, position details, and account data.
  try {
    const { plausible } = window as Window & {
      plausible?: (name: string, options?: { props: { source: string } }) => void;
    };
    plausible?.(event, source ? { props: { source } } : undefined);
  } catch {
    // Analytics must never interrupt a calculation.
  }
}
