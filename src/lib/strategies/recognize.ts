/**
 * Map a set of legs to a strategy slug — the single source of truth.
 *
 * Detection is structural, not strike-exact: we match on leg count, each leg's
 * type and side, relative strike ordering, quantity ratios, and whether strikes
 * and expiries align across legs. Template strike offsets are defaults for
 * auto-population, never a fingerprint.
 *
 * The leg shape here is deliberately neutral so both sides of the app can use
 * it — the calculator stores legs as SavedTradeLeg, the portfolio stores them as
 * PositionLeg. Use the adapters at the bottom rather than reshaping by hand.
 *
 * Returns null when nothing matches; callers should fall back to "custom".
 */

export type StrategySlug =
  // singles
  | "long-call"
  | "long-put"
  | "short-call"
  | "short-put"
  // stock combinations
  | "covered-call"
  | "covered-put"
  | "protective-put"
  | "collar"
  // verticals
  | "bull-call-spread"
  | "bear-call-spread"
  | "bull-put-spread"
  | "bear-put-spread"
  // same strike, different expiry
  | "call-calendar"
  | "put-calendar"
  // different strike, different expiry
  | "call-diagonal"
  | "put-diagonal"
  // volatility
  | "long-straddle"
  | "short-straddle"
  | "long-strangle"
  | "short-strangle"
  // three and four leg
  | "call-butterfly"
  | "iron-condor"
  | "iron-butterfly";

export interface RecognizerLeg {
  side: "long" | "short";
  type: "call" | "put";
  strike: number;
  quantity: number;
  /** ISO date, YYYY-MM-DD */
  expiry: string;
}

export interface RecognizerStockLeg {
  side: "long" | "short";
  quantity: number;
}

export function recognizeStrategy(
  legs: RecognizerLeg[],
  stockLeg: RecognizerStockLeg | null = null,
): StrategySlug | null {
  if (legs.length === 0) return null;

  if (stockLeg) return withStock(legs, stockLeg);

  switch (legs.length) {
    case 1:
      return single(legs[0]);
    case 2:
      return twoLeg(legs);
    case 3:
      return threeLeg(legs);
    case 4:
      return fourLeg(legs);
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Stock combinations
// ---------------------------------------------------------------------------

function withStock(
  legs: RecognizerLeg[],
  stock: RecognizerStockLeg,
): StrategySlug | null {
  if (legs.length === 1) {
    const [leg] = legs;

    if (stock.side === "long" && leg.type === "call" && leg.side === "short") {
      return "covered-call";
    }
    if (stock.side === "long" && leg.type === "put" && leg.side === "long") {
      return "protective-put";
    }
    // Short stock hedged with a short put — the mirror of a covered call.
    if (stock.side === "short" && leg.type === "put" && leg.side === "short") {
      return "covered-put";
    }
    return null;
  }

  // Collar: long stock, long protective put below, short call above.
  if (legs.length === 2 && stock.side === "long") {
    const call = legs.find((l) => l.type === "call");
    const put = legs.find((l) => l.type === "put");
    if (!call || !put) return null;
    if (call.side !== "short" || put.side !== "long") return null;
    if (call.quantity !== put.quantity) return null;
    if (put.strike >= call.strike) return null;
    return "collar";
  }

  return null;
}

// ---------------------------------------------------------------------------
// Single leg
// ---------------------------------------------------------------------------

function single(leg: RecognizerLeg): StrategySlug {
  if (leg.type === "call") return leg.side === "long" ? "long-call" : "short-call";
  return leg.side === "long" ? "long-put" : "short-put";
}

// ---------------------------------------------------------------------------
// Two legs
// ---------------------------------------------------------------------------

function twoLeg(legs: RecognizerLeg[]): StrategySlug | null {
  const [a, b] = legs;
  const calls = legs.filter((l) => l.type === "call");
  const puts = legs.filter((l) => l.type === "put");
  const sameExpiry = a.expiry === b.expiry;

  // One call + one put — straddles and strangles, same expiry only.
  if (calls.length === 1 && puts.length === 1) {
    if (!sameExpiry) return null;
    const [call] = calls;
    const [put] = puts;
    if (call.side !== put.side) return null;
    if (call.quantity !== put.quantity) return null;

    const sameStrike = call.strike === put.strike;
    if (call.side === "long") return sameStrike ? "long-straddle" : "long-strangle";
    return sameStrike ? "short-straddle" : "short-strangle";
  }

  // Two of the same type, opposite sides, matched size. Which structure it is
  // depends entirely on whether the strikes and expiries differ.
  const pair = calls.length === 2 ? calls : puts.length === 2 ? puts : null;
  if (!pair) return null;

  const [first, second] = pair;
  if (first.side === second.side) return null;
  if (first.quantity !== second.quantity) return null;

  const isCall = pair === calls;
  const sameStrike = first.strike === second.strike;

  if (sameExpiry) {
    // Same expiry and same strike is a closed-out position, not a strategy.
    if (sameStrike) return null;
    return vertical(pair, isCall);
  }

  // Different expiry: same strike is a calendar, different strike a diagonal.
  if (sameStrike) return isCall ? "call-calendar" : "put-calendar";
  return isCall ? "call-diagonal" : "put-diagonal";
}

function vertical(pair: RecognizerLeg[], isCall: boolean): StrategySlug {
  const long = pair.find((l) => l.side === "long")!;
  const short = pair.find((l) => l.side === "short")!;

  if (isCall) {
    // Debit call spread is bullish, credit call spread is bearish.
    return long.strike < short.strike ? "bull-call-spread" : "bear-call-spread";
  }
  // Credit put spread is bullish, debit put spread is bearish.
  return short.strike > long.strike ? "bull-put-spread" : "bear-put-spread";
}

// ---------------------------------------------------------------------------
// Three legs
// ---------------------------------------------------------------------------

function threeLeg(legs: RecognizerLeg[]): StrategySlug | null {
  if (!allSameExpiry(legs)) return null;

  const calls = legs.filter((l) => l.type === "call");
  if (calls.length !== 3) return null;

  const [low, mid, high] = [...calls].sort((a, b) => a.strike - b.strike);

  const isButterfly =
    low.side === "long" &&
    mid.side === "short" &&
    high.side === "long" &&
    low.quantity === high.quantity &&
    mid.quantity === low.quantity * 2 &&
    high.strike - mid.strike === mid.strike - low.strike;

  return isButterfly ? "call-butterfly" : null;
}

// ---------------------------------------------------------------------------
// Four legs
// ---------------------------------------------------------------------------

function fourLeg(legs: RecognizerLeg[]): StrategySlug | null {
  if (!allSameExpiry(legs)) return null;

  const calls = legs.filter((l) => l.type === "call");
  const puts = legs.filter((l) => l.type === "put");
  if (calls.length !== 2 || puts.length !== 2) return null;

  const [putLow, putHigh] = [...puts].sort((a, b) => a.strike - b.strike);
  const [callLow, callHigh] = [...calls].sort((a, b) => a.strike - b.strike);

  // Short body, long wings: the defining shape of both iron structures.
  const structural =
    putLow.side === "long" &&
    putHigh.side === "short" &&
    callLow.side === "short" &&
    callHigh.side === "long" &&
    legs.every((l) => l.quantity === legs[0].quantity);

  if (!structural) return null;

  // Bodies at the same strike is a butterfly; a gap between them is a condor.
  if (putHigh.strike === callLow.strike) return "iron-butterfly";
  if (putHigh.strike < callLow.strike) return "iron-condor";

  return null;
}

function allSameExpiry(legs: RecognizerLeg[]): boolean {
  return legs.every((l) => l.expiry === legs[0].expiry);
}

// ---------------------------------------------------------------------------
// Adapters — reshape the app's two stored leg formats into RecognizerLeg
// ---------------------------------------------------------------------------

/** Shape stored on saved trades (calculator side). */
interface SavedTradeLegLike {
  position_type: "long" | "short";
  option_type: "call" | "put";
  strike_price: number;
  quantity: number;
  expiration_date: string;
}

interface SavedStockLegLike {
  position_type: "long" | "short";
  quantity: number;
}

export function fromSavedTradeLegs(
  legs: SavedTradeLegLike[],
  stockLeg: SavedStockLegLike | null,
): { legs: RecognizerLeg[]; stockLeg: RecognizerStockLeg | null } {
  return {
    legs: legs.map((l) => ({
      side: l.position_type,
      type: l.option_type,
      strike: l.strike_price,
      quantity: l.quantity,
      expiry: l.expiration_date,
    })),
    stockLeg: stockLeg
      ? { side: stockLeg.position_type, quantity: stockLeg.quantity }
      : null,
  };
}

/** Shape stored on portfolio positions. */
interface PositionLegLike {
  side: "long" | "short";
  type: "call" | "put";
  strike: number;
  quantity: number;
  expiration_date: string;
}

interface PositionStockLegLike {
  side: "long" | "short";
  quantity: number;
}

export function fromPositionLegs(
  legs: PositionLegLike[],
  stockLeg: PositionStockLegLike | null,
): { legs: RecognizerLeg[]; stockLeg: RecognizerStockLeg | null } {
  return {
    legs: legs.map((l) => ({
      side: l.side,
      type: l.type,
      strike: l.strike,
      quantity: l.quantity,
      expiry: l.expiration_date,
    })),
    stockLeg: stockLeg ? { side: stockLeg.side, quantity: stockLeg.quantity } : null,
  };
}

// ---------------------------------------------------------------------------
// Labelling wrappers — always return something displayable
// ---------------------------------------------------------------------------

/**
 * Shares-only holdings have no strategy slug of their own, and anything the
 * structural matcher can't place is "custom" rather than nothing.
 */
function label(
  shaped: { legs: RecognizerLeg[]; stockLeg: RecognizerStockLeg | null },
  hasStock: boolean,
): string {
  if (shaped.legs.length === 0) return hasStock ? "stock" : "custom";
  return recognizeStrategy(shaped.legs, shaped.stockLeg) ?? "custom";
}

/** Label a position stored in the portfolio's leg format. */
export function inferPositionStrategy(
  legs: PositionLegLike[],
  stockLeg: PositionStockLegLike | null = null,
): string {
  return label(fromPositionLegs(legs, stockLeg), !!stockLeg);
}

/** Label a position stored in the calculator's saved-trade format. */
export function inferSavedTradeStrategy(
  legs: SavedTradeLegLike[],
  stockLeg: SavedStockLegLike | null = null,
): string {
  return label(fromSavedTradeLegs(legs, stockLeg), !!stockLeg);
}
