/**
 * One source of truth for what Nerd costs and what it includes.
 *
 * The price and the feature list were previously duplicated across the pricing
 * page and the upgrade modal, and had drifted — both still advertised brokerage
 * import and AI portfolio analysis after those were removed. Anything shown to
 * a prospective subscriber should be imported from here.
 */

export const NERD_MONTHLY = 29;
export const NERD_ANNUAL = 290;
export const NERD_ANNUAL_MONTHLY = NERD_ANNUAL / 12;
export const NERD_SAVE_PCT = Math.round(
  (1 - NERD_ANNUAL_MONTHLY / NERD_MONTHLY) * 100,
);

/** Short list for the upgrade modal — the reasons someone pays. */
export const NERD_HIGHLIGHTS = [
  "Track every position with live marks and Greeks",
  "Stress test the whole book against your own scenarios",
  "Ranked repair ideas when a trade goes against you",
  "Max pain and best-structure suggestions",
  "Unlimited saved trades",
];

/** The portfolio is the paid product, so it gets its own framing. */
export const PORTFOLIO_PITCH = [
  {
    title: "Your book, marked live",
    body: "Enter positions by strategy — covered calls, spreads, calendars, diagonals — and see P/L, Greeks and days to expiry update against delayed quotes.",
  },
  {
    title: "Scenarios you define",
    body: "Move the underlying, shock volatility, roll time forward, and watch what every position does before it happens.",
  },
  {
    title: "Repair ideas, ranked",
    body: "When a trade goes against you, see the rolls and adjustments worth considering — scored on real numbers, with the trade-offs spelled out.",
  },
];
