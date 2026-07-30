/**
 * Structural specs for manual position entry.
 *
 * The user picks a strategy first, then fills in numbers. Side and type are
 * fixed by the spec and never editable, legs that must share a strike or an
 * expiry share a single input, and any stock leg is derived from the contract
 * count. That makes an invalid position unrepresentable rather than something
 * we have to catch and reject afterwards.
 *
 * Strike ordering is enforced by labelling — "lower strike" / "higher strike" —
 * and by sorting on save, so the user cannot enter a bull spread backwards and
 * end up with a bear spread.
 */

export interface StrategyLegSpec {
  side: "long" | "short";
  type: "call" | "put";
  /** Legs sharing an expiryGroup share one expiry input. */
  expiryGroup: number;
  /** Legs sharing a strikeGroup share one strike input. */
  strikeGroup: number;
  /** Contracts as a multiple of the position's base quantity. */
  ratio: number;
}

export interface StrategyStockSpec {
  side: "long" | "short";
  /**
   * Shares that must back each contract to count as covered — 100 for standard
   * US equity options. This is a floor, not a fixed size: 350 shares against
   * three calls is covered, with 50 shares left unencumbered.
   */
  sharesPerContract: number;
}

export interface StrategyStrikeInput {
  /** Matches StrategyLegSpec.strikeGroup. */
  group: number;
  label: string;
}

export interface StrategyExpiryInput {
  /** Matches StrategyLegSpec.expiryGroup. */
  group: number;
  label: string;
}

export interface StrategySpec {
  slug: string;
  label: string;
  /** One-liner shown under the dropdown. */
  blurb: string;
  sentiment: "bullish" | "bearish" | "neutral" | "volatile";
  legs: StrategyLegSpec[];
  stock: StrategyStockSpec | null;
  /**
   * Strike inputs in ascending order. Rendering them in this order and sorting
   * the entered values ascending is what keeps the structure correct.
   */
  strikes: StrategyStrikeInput[];
  expiries: StrategyExpiryInput[];
}

const SHARES_PER_CONTRACT = 100;

/** Most strategies have a single expiry across every leg. */
const ONE_EXPIRY: StrategyExpiryInput[] = [{ group: 0, label: "Expiry" }];

/** Calendars and diagonals span a near and a far expiry. */
const TWO_EXPIRIES: StrategyExpiryInput[] = [
  { group: 0, label: "Near expiry" },
  { group: 1, label: "Far expiry" },
];

export const strategySpecs: Record<string, StrategySpec> = {
  // ---------------------------------------------------------------- singles
  "long-call": {
    slug: "long-call",
    label: "Long Call",
    blurb: "Buy a call. Unlimited upside, premium at risk.",
    sentiment: "bullish",
    legs: [{ side: "long", type: "call", expiryGroup: 0, strikeGroup: 0, ratio: 1 }],
    stock: null,
    strikes: [{ group: 0, label: "Strike" }],
    expiries: ONE_EXPIRY,
  },
  "long-put": {
    slug: "long-put",
    label: "Long Put",
    blurb: "Buy a put. Profits as the underlying falls.",
    sentiment: "bearish",
    legs: [{ side: "long", type: "put", expiryGroup: 0, strikeGroup: 0, ratio: 1 }],
    stock: null,
    strikes: [{ group: 0, label: "Strike" }],
    expiries: ONE_EXPIRY,
  },
  "short-put": {
    slug: "short-put",
    label: "Cash-Secured Put",
    blurb: "Sell a put and hold cash to buy the shares if assigned.",
    sentiment: "bullish",
    legs: [{ side: "short", type: "put", expiryGroup: 0, strikeGroup: 0, ratio: 1 }],
    stock: null,
    strikes: [{ group: 0, label: "Strike" }],
    expiries: ONE_EXPIRY,
  },
  "short-call": {
    slug: "short-call",
    label: "Naked Call",
    blurb: "Sell a call without owning the shares. Unlimited risk.",
    sentiment: "bearish",
    legs: [{ side: "short", type: "call", expiryGroup: 0, strikeGroup: 0, ratio: 1 }],
    stock: null,
    strikes: [{ group: 0, label: "Strike" }],
    expiries: ONE_EXPIRY,
  },

  // ------------------------------------------------------ stock combinations
  "covered-call": {
    slug: "covered-call",
    label: "Covered Call",
    blurb: "Own the shares, sell a call against them for income.",
    sentiment: "neutral",
    legs: [{ side: "short", type: "call", expiryGroup: 0, strikeGroup: 0, ratio: 1 }],
    stock: { side: "long", sharesPerContract: SHARES_PER_CONTRACT },
    strikes: [{ group: 0, label: "Call strike" }],
    expiries: ONE_EXPIRY,
  },
  "covered-put": {
    slug: "covered-put",
    label: "Covered Put",
    blurb: "Short the shares, sell a put against the position.",
    sentiment: "bearish",
    legs: [{ side: "short", type: "put", expiryGroup: 0, strikeGroup: 0, ratio: 1 }],
    stock: { side: "short", sharesPerContract: SHARES_PER_CONTRACT },
    strikes: [{ group: 0, label: "Put strike" }],
    expiries: ONE_EXPIRY,
  },
  "protective-put": {
    slug: "protective-put",
    label: "Protective Put",
    blurb: "Own the shares, buy a put as downside insurance.",
    sentiment: "bullish",
    legs: [{ side: "long", type: "put", expiryGroup: 0, strikeGroup: 0, ratio: 1 }],
    stock: { side: "long", sharesPerContract: SHARES_PER_CONTRACT },
    strikes: [{ group: 0, label: "Put strike" }],
    expiries: ONE_EXPIRY,
  },
  collar: {
    slug: "collar",
    label: "Collar",
    blurb: "Own the shares, buy a put below and sell a call above.",
    sentiment: "neutral",
    legs: [
      { side: "long", type: "put", expiryGroup: 0, strikeGroup: 0, ratio: 1 },
      { side: "short", type: "call", expiryGroup: 0, strikeGroup: 1, ratio: 1 },
    ],
    stock: { side: "long", sharesPerContract: SHARES_PER_CONTRACT },
    strikes: [
      { group: 0, label: "Put strike (lower)" },
      { group: 1, label: "Call strike (higher)" },
    ],
    expiries: ONE_EXPIRY,
  },

  // -------------------------------------------------------------- verticals
  "bull-call-spread": {
    slug: "bull-call-spread",
    label: "Bull Call Spread",
    blurb: "Buy a call, sell a higher one. Defined risk, defined reward.",
    sentiment: "bullish",
    legs: [
      { side: "long", type: "call", expiryGroup: 0, strikeGroup: 0, ratio: 1 },
      { side: "short", type: "call", expiryGroup: 0, strikeGroup: 1, ratio: 1 },
    ],
    stock: null,
    strikes: [
      { group: 0, label: "Buy strike (lower)" },
      { group: 1, label: "Sell strike (higher)" },
    ],
    expiries: ONE_EXPIRY,
  },
  "bear-call-spread": {
    slug: "bear-call-spread",
    label: "Bear Call Spread",
    blurb: "Sell a call, buy a higher one. Credit received up front.",
    sentiment: "bearish",
    legs: [
      { side: "short", type: "call", expiryGroup: 0, strikeGroup: 0, ratio: 1 },
      { side: "long", type: "call", expiryGroup: 0, strikeGroup: 1, ratio: 1 },
    ],
    stock: null,
    strikes: [
      { group: 0, label: "Sell strike (lower)" },
      { group: 1, label: "Buy strike (higher)" },
    ],
    expiries: ONE_EXPIRY,
  },
  "bull-put-spread": {
    slug: "bull-put-spread",
    label: "Bull Put Spread",
    blurb: "Sell a put, buy a lower one. Credit received up front.",
    sentiment: "bullish",
    legs: [
      { side: "long", type: "put", expiryGroup: 0, strikeGroup: 0, ratio: 1 },
      { side: "short", type: "put", expiryGroup: 0, strikeGroup: 1, ratio: 1 },
    ],
    stock: null,
    strikes: [
      { group: 0, label: "Buy strike (lower)" },
      { group: 1, label: "Sell strike (higher)" },
    ],
    expiries: ONE_EXPIRY,
  },
  "bear-put-spread": {
    slug: "bear-put-spread",
    label: "Bear Put Spread",
    blurb: "Buy a put, sell a lower one. Defined risk, defined reward.",
    sentiment: "bearish",
    legs: [
      { side: "short", type: "put", expiryGroup: 0, strikeGroup: 0, ratio: 1 },
      { side: "long", type: "put", expiryGroup: 0, strikeGroup: 1, ratio: 1 },
    ],
    stock: null,
    strikes: [
      { group: 0, label: "Sell strike (lower)" },
      { group: 1, label: "Buy strike (higher)" },
    ],
    expiries: ONE_EXPIRY,
  },

  // -------------------------------------------- calendars and diagonals
  "call-calendar": {
    slug: "call-calendar",
    label: "Call Calendar",
    blurb: "Sell a near-dated call, buy a longer-dated one at the same strike.",
    sentiment: "neutral",
    legs: [
      { side: "short", type: "call", expiryGroup: 0, strikeGroup: 0, ratio: 1 },
      { side: "long", type: "call", expiryGroup: 1, strikeGroup: 0, ratio: 1 },
    ],
    stock: null,
    strikes: [{ group: 0, label: "Strike (both legs)" }],
    expiries: TWO_EXPIRIES,
  },
  "put-calendar": {
    slug: "put-calendar",
    label: "Put Calendar",
    blurb: "Sell a near-dated put, buy a longer-dated one at the same strike.",
    sentiment: "neutral",
    legs: [
      { side: "short", type: "put", expiryGroup: 0, strikeGroup: 0, ratio: 1 },
      { side: "long", type: "put", expiryGroup: 1, strikeGroup: 0, ratio: 1 },
    ],
    stock: null,
    strikes: [{ group: 0, label: "Strike (both legs)" }],
    expiries: TWO_EXPIRIES,
  },
  "call-diagonal": {
    slug: "call-diagonal",
    label: "Call Diagonal",
    blurb: "Sell a near-dated call, buy a longer-dated one at a different strike.",
    sentiment: "bullish",
    legs: [
      { side: "long", type: "call", expiryGroup: 1, strikeGroup: 0, ratio: 1 },
      { side: "short", type: "call", expiryGroup: 0, strikeGroup: 1, ratio: 1 },
    ],
    stock: null,
    strikes: [
      { group: 0, label: "Long strike (lower)" },
      { group: 1, label: "Short strike (higher)" },
    ],
    expiries: TWO_EXPIRIES,
  },
  "put-diagonal": {
    slug: "put-diagonal",
    label: "Put Diagonal",
    blurb: "Sell a near-dated put, buy a longer-dated one at a different strike.",
    sentiment: "bearish",
    legs: [
      { side: "short", type: "put", expiryGroup: 0, strikeGroup: 0, ratio: 1 },
      { side: "long", type: "put", expiryGroup: 1, strikeGroup: 1, ratio: 1 },
    ],
    stock: null,
    strikes: [
      { group: 0, label: "Short strike (lower)" },
      { group: 1, label: "Long strike (higher)" },
    ],
    expiries: TWO_EXPIRIES,
  },

  // ------------------------------------------------------------- volatility
  "long-straddle": {
    slug: "long-straddle",
    label: "Long Straddle",
    blurb: "Buy a call and a put at the same strike. Pays on a big move either way.",
    sentiment: "volatile",
    legs: [
      { side: "long", type: "put", expiryGroup: 0, strikeGroup: 0, ratio: 1 },
      { side: "long", type: "call", expiryGroup: 0, strikeGroup: 0, ratio: 1 },
    ],
    stock: null,
    strikes: [{ group: 0, label: "Strike (both legs)" }],
    expiries: ONE_EXPIRY,
  },
  "short-straddle": {
    slug: "short-straddle",
    label: "Short Straddle",
    blurb: "Sell a call and a put at the same strike. Maximum premium, unlimited risk.",
    sentiment: "neutral",
    legs: [
      { side: "short", type: "put", expiryGroup: 0, strikeGroup: 0, ratio: 1 },
      { side: "short", type: "call", expiryGroup: 0, strikeGroup: 0, ratio: 1 },
    ],
    stock: null,
    strikes: [{ group: 0, label: "Strike (both legs)" }],
    expiries: ONE_EXPIRY,
  },
  "long-strangle": {
    slug: "long-strangle",
    label: "Long Strangle",
    blurb: "Buy an out-of-the-money call and put. Cheaper than a straddle.",
    sentiment: "volatile",
    legs: [
      { side: "long", type: "put", expiryGroup: 0, strikeGroup: 0, ratio: 1 },
      { side: "long", type: "call", expiryGroup: 0, strikeGroup: 1, ratio: 1 },
    ],
    stock: null,
    strikes: [
      { group: 0, label: "Put strike (lower)" },
      { group: 1, label: "Call strike (higher)" },
    ],
    expiries: ONE_EXPIRY,
  },
  "short-strangle": {
    slug: "short-strangle",
    label: "Short Strangle",
    blurb: "Sell an out-of-the-money call and put. Collect premium in a range.",
    sentiment: "neutral",
    legs: [
      { side: "short", type: "put", expiryGroup: 0, strikeGroup: 0, ratio: 1 },
      { side: "short", type: "call", expiryGroup: 0, strikeGroup: 1, ratio: 1 },
    ],
    stock: null,
    strikes: [
      { group: 0, label: "Put strike (lower)" },
      { group: 1, label: "Call strike (higher)" },
    ],
    expiries: ONE_EXPIRY,
  },

  // ------------------------------------------------------ three and four leg
  "iron-condor": {
    slug: "iron-condor",
    label: "Iron Condor",
    blurb: "Sell a put spread and a call spread. Profits if price stays in range.",
    sentiment: "neutral",
    legs: [
      { side: "long", type: "put", expiryGroup: 0, strikeGroup: 0, ratio: 1 },
      { side: "short", type: "put", expiryGroup: 0, strikeGroup: 1, ratio: 1 },
      { side: "short", type: "call", expiryGroup: 0, strikeGroup: 2, ratio: 1 },
      { side: "long", type: "call", expiryGroup: 0, strikeGroup: 3, ratio: 1 },
    ],
    stock: null,
    strikes: [
      { group: 0, label: "Long put (lowest)" },
      { group: 1, label: "Short put" },
      { group: 2, label: "Short call" },
      { group: 3, label: "Long call (highest)" },
    ],
    expiries: ONE_EXPIRY,
  },
  "iron-butterfly": {
    slug: "iron-butterfly",
    label: "Iron Butterfly",
    blurb: "Short straddle with protective wings. Both short legs at one strike.",
    sentiment: "neutral",
    legs: [
      { side: "long", type: "put", expiryGroup: 0, strikeGroup: 0, ratio: 1 },
      { side: "short", type: "put", expiryGroup: 0, strikeGroup: 1, ratio: 1 },
      { side: "short", type: "call", expiryGroup: 0, strikeGroup: 1, ratio: 1 },
      { side: "long", type: "call", expiryGroup: 0, strikeGroup: 2, ratio: 1 },
    ],
    stock: null,
    strikes: [
      { group: 0, label: "Long put (lower wing)" },
      { group: 1, label: "Body (both short legs)" },
      { group: 2, label: "Long call (upper wing)" },
    ],
    expiries: ONE_EXPIRY,
  },
  "call-butterfly": {
    slug: "call-butterfly",
    label: "Call Butterfly",
    blurb: "Buy one call, sell two above, buy one higher still. Peaks at the body.",
    sentiment: "neutral",
    legs: [
      { side: "long", type: "call", expiryGroup: 0, strikeGroup: 0, ratio: 1 },
      { side: "short", type: "call", expiryGroup: 0, strikeGroup: 1, ratio: 2 },
      { side: "long", type: "call", expiryGroup: 0, strikeGroup: 2, ratio: 1 },
    ],
    stock: null,
    strikes: [
      { group: 0, label: "Lower wing" },
      { group: 1, label: "Body (2 contracts)" },
      { group: 2, label: "Upper wing" },
    ],
    expiries: ONE_EXPIRY,
  },
};

/** Dropdown order — most common income structures first. */
export const strategySpecOrder = [
  "covered-call",
  "short-put",
  "bull-put-spread",
  "bear-call-spread",
  "iron-condor",
  "call-calendar",
  "put-calendar",
  "call-diagonal",
  "put-diagonal",
  "short-strangle",
  "short-straddle",
  "collar",
  "protective-put",
  "covered-put",
  "bull-call-spread",
  "bear-put-spread",
  "long-call",
  "long-put",
  "short-call",
  "long-straddle",
  "long-strangle",
  "iron-butterfly",
  "call-butterfly",
] as const;

export function getStrategySpec(slug: string): StrategySpec | null {
  return strategySpecs[slug] ?? null;
}

/** Fewest shares that still cover the contracts. Holding more is allowed. */
export function minimumShares(spec: StrategySpec, contracts: number): number {
  if (!spec.stock) return 0;
  return contracts * spec.stock.sharesPerContract;
}

// ---------------------------------------------------------------------------
// Turning form values into stored legs
// ---------------------------------------------------------------------------

export interface SpecEntryValues {
  contracts: number;
  /** Keyed by strikeGroup. */
  strikes: Record<number, number>;
  /** Keyed by expiryGroup. ISO YYYY-MM-DD. */
  expiries: Record<number, string>;
  /** Keyed by index into spec.legs. */
  premiums: Record<number, number>;
  /** Entry price per share, only used when the spec has a stock leg. */
  stockEntryPrice?: number;
  /** Shares actually held. Defaults to the minimum that covers the contracts. */
  stockQuantity?: number;
  impliedVolatility?: number;
}

export interface BuiltLeg {
  side: "long" | "short";
  type: "call" | "put";
  strike: number;
  entry_premium: number;
  quantity: number;
  expiration_date: string;
  implied_volatility: number;
}

export interface BuiltStockLeg {
  side: "long" | "short";
  quantity: number;
  entry_price: number;
}

/**
 * Expand a spec plus the numbers the user typed into stored legs. Strikes and
 * expiries come from their groups, so legs that must agree cannot disagree.
 */
export function buildLegsFromSpec(
  spec: StrategySpec,
  values: SpecEntryValues,
): BuiltLeg[] {
  return spec.legs.map((legSpec, index) => ({
    side: legSpec.side,
    type: legSpec.type,
    strike: values.strikes[legSpec.strikeGroup] ?? 0,
    entry_premium: values.premiums[index] ?? 0,
    quantity: values.contracts * legSpec.ratio,
    expiration_date: values.expiries[legSpec.expiryGroup] ?? "",
    implied_volatility: values.impliedVolatility ?? 0,
  }));
}

export function buildStockLegFromSpec(
  spec: StrategySpec,
  values: SpecEntryValues,
): BuiltStockLeg | null {
  if (!spec.stock) return null;

  // Extra shares beyond the covered amount are fine and are kept as entered;
  // fewer than the floor would leave contracts naked, so the floor wins.
  const floor = minimumShares(spec, values.contracts);
  return {
    side: spec.stock.side,
    quantity: Math.max(values.stockQuantity ?? floor, floor),
    entry_price: values.stockEntryPrice ?? 0,
  };
}
