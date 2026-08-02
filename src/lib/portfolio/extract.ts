import type { PositionLeg, PositionStockLeg } from "./types";
import type { ParsedPositionDraft } from "./importParser";
import { inferPositionStrategy } from "@/lib/strategies/recognize";

export interface ExtractedLeg {
  side: "long" | "short";
  option_type: "call" | "put";
  strike: number;
  quantity: number;
  entry_premium: number;
  expiration_date: string; // YYYY-MM-DD
}

export interface ExtractedPosition {
  ticker: string;
  description: string;
  legs: ExtractedLeg[];
  stock_leg?: {
    side: "long" | "short";
    quantity: number;
    entry_price: number;
  } | null;
  cost_basis: number | null;
}

export interface ExtractionResult {
  positions: ExtractedPosition[];
  notes?: string;
}

/**
 * Re-exported for the import paths that already depend on this name.
 * The implementation lives in @/lib/strategies/recognize — the one place
 * strategy shapes are defined.
 */
export function inferStrategy(
  legs: PositionLeg[],
  stockLeg: PositionStockLeg | null = null,
): string {
  return inferPositionStrategy(legs, stockLeg);
}

export function toParsedDraft(p: ExtractedPosition): ParsedPositionDraft {
  const legs: PositionLeg[] = p.legs.map((l) => ({
    side: l.side,
    type: l.option_type,
    strike: l.strike,
    entry_premium: l.entry_premium,
    quantity: l.quantity,
    expiration_date: l.expiration_date,
    implied_volatility: 0,
  }));
  const stockLeg = p.stock_leg
    ? {
        side: p.stock_leg.side,
        quantity: p.stock_leg.quantity,
        entry_price: p.stock_leg.entry_price,
      }
    : null;
  return {
    name: p.description,
    ticker: p.ticker.toUpperCase(),
    strategy: inferStrategy(legs, stockLeg),
    cost_basis: null,
    legs,
    stock_leg: stockLeg,
  };
}

export function isValidLeg(l: unknown): l is ExtractedLeg {
  if (!l || typeof l !== "object") return false;
  const x = l as Record<string, unknown>;
  return (
    (x.side === "long" || x.side === "short") &&
    (x.option_type === "call" || x.option_type === "put") &&
    typeof x.strike === "number" &&
    typeof x.quantity === "number" &&
    typeof x.entry_premium === "number" &&
    typeof x.expiration_date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(x.expiration_date)
  );
}

export function isValidStockLeg(l: unknown): l is NonNullable<ExtractedPosition["stock_leg"]> {
  if (!l || typeof l !== "object") return false;
  const x = l as Record<string, unknown>;
  return (
    (x.side === "long" || x.side === "short") &&
    typeof x.quantity === "number" &&
    x.quantity > 0 &&
    typeof x.entry_price === "number" &&
    x.entry_price > 0
  );
}

export function isValidExtractedPosition(
  p: unknown,
): p is ExtractedPosition {
  if (!p || typeof p !== "object") return false;
  const x = p as Record<string, unknown>;
  if (!Array.isArray(x.legs)) return false;
  const legs = x.legs;
  const stockLeg = x.stock_leg ?? null;
  return (
    typeof x.ticker === "string" &&
    typeof x.description === "string" &&
    legs.every(isValidLeg) &&
    (legs.length > 0 || isValidStockLeg(stockLeg)) &&
    (stockLeg == null || isValidStockLeg(stockLeg))
  );
}
