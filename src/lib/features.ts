/**
 * Feature flags for surfaces that aren't finished yet.
 *
 * Nothing here is deleted — the code stays in the repo and keeps working in
 * development, it just doesn't render for visitors in production. Flip a
 * surface back on by setting its NEXT_PUBLIC_ENABLE_* var to "true".
 *
 * Unset means: on in development, off in production. That way local work
 * continues normally without anyone landing on a half-built page.
 */

const isDevelopment = process.env.NODE_ENV === "development";

/**
 * `fallback` is what applies when the var is unset. It defaults to "on in
 * development" so local work is unaffected, but surfaces we want out of the way
 * everywhere — including dev — pass `false` explicitly.
 */
function flag(value: string | undefined, fallback: boolean = isDevelopment): boolean {
  if (value === "true") return true;
  if (value === "false") return false;
  return fallback;
}

export const features = {
  /**
   * Portfolio dashboard, incl. manual position entry. This is the paid
   * product — reaching it is gated by the flag, seeing inside it by the plan.
   */
  portfolio: flag(process.env.NEXT_PUBLIC_ENABLE_PORTFOLIO),
  /**
   * SnapTrade brokerage connection. Hidden everywhere by default while the
   * product is manual-entry only — the code stays, the entry points don't show.
   */
  brokerage: flag(process.env.NEXT_PUBLIC_ENABLE_BROKERAGE, false),
  /** AI-assisted screenshot and statement import. Hidden by default, as above. */
  aiImport: flag(process.env.NEXT_PUBLIC_ENABLE_AI_IMPORT, false),
  /** Repair Lab — still renders mock narration copy, keep dark until wired. */
  repairLab: flag(process.env.NEXT_PUBLIC_ENABLE_REPAIR_LAB),
  /** Scenario player on the strategy calculator pages. */
  scenarios: flag(process.env.NEXT_PUBLIC_ENABLE_SCENARIOS),
  /** Saved trades list and detail pages. */
  savedTrades: flag(process.env.NEXT_PUBLIC_ENABLE_SAVED_TRADES),
  /**
   * Pricing page and the Nerd upgrade path. On by default now that the
   * portfolio gives the plan something to sell.
   */
  pricing: flag(process.env.NEXT_PUBLIC_ENABLE_PRICING, true),
} as const;
