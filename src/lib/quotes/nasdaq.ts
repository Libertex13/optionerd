import "server-only";
import type { OptionChain, OptionChainExpiry, OptionContract } from "@/types/market";
import type { NasdaqChainResponse } from "@/lib/quotes/types";
import { cacheGet, cacheSet } from "@/lib/quotes/cache";
import { calculateGreeks } from "@/lib/pricing/greeks";
import { solveImpliedVolatility } from "@/lib/pricing/implied-vol";
import {
  CALENDAR_DAYS_PER_YEAR,
  DEFAULT_RISK_FREE_RATE,
  IV_INITIAL_GUESS,
} from "@/lib/utils/constants";

const BASE = "https://api.nasdaq.com";

const HEADERS = {
  "User-Agent": "optionerd/1.0 (+https://optionerd.com/contact)",
  Accept: "application/json",
};

const CHAIN_TTL_SECONDS = 90;
const REQUEST_TIMEOUT_MS = 2_500;

// The chain and spot routes share one upstream. Give it a minute to recover
// across serverless instances, but never let a missing symbol pause the feed.
const PAUSE_KEY = "nasdaq:unavailable-until";
const RETRY_SECONDS = 60;

export class NasdaqPaused extends Error {}

async function fetchJson(url: string): Promise<NasdaqChainResponse> {
  const until = await cacheGet<number>(PAUSE_KEY);
  if (until && until > Date.now()) throw new NasdaqPaused("Nasdaq temporarily unavailable");

  let response: Response | undefined;
  try {
    response = await fetch(url, {
      headers: HEADERS,
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Nasdaq HTTP ${response.status}`);
    return await response.json();
  } catch (error) {
    const status = response?.status;
    if (!status || status === 403 || status === 429 || status >= 500 ||
        (error instanceof Error && error.name === "TimeoutError")) {
      const retryAfter = Number(response?.headers.get("retry-after"));
      const seconds = Number.isSafeInteger(retryAfter) && retryAfter > RETRY_SECONDS
        ? Math.min(retryAfter, 3600) : RETRY_SECONDS;
      await cacheSet(PAUSE_KEY, Date.now() + seconds * 1000, seconds);
    }
    throw error;
  }
}

function num(v: string | number | null | undefined): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (!v || v === "--" || v === "N/A") return 0;
  const n = Number(v.replace(/[$,%\s,]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function mid(bid: number, ask: number): number {
  return bid > 0 && ask >= bid ? (bid + ask) / 2 : 0;
}

function parseUnderlyingFromLastTrade(s?: string): number {
  // "LAST TRADE: $271.06 (AS OF APR 24, 2026)"
  if (!s) return 0;
  const match = s.match(/\$([\d,]+(?:\.\d+)?)/);
  return num(match?.[1]);
}

function buildOcc(ticker: string, expiry: string, type: "C" | "P", strike: number): string {
  const [y, m, d] = expiry.split("-");
  const yymmdd = y.slice(2) + m + d;
  const strike8 = String(Math.round(strike * 1000)).padStart(8, "0");
  return `${ticker}${yymmdd}${type}${strike8}`;
}

function parseExpiryGroup(label: string): string | null {
  // labels look like "April 24, 2026" or "May 1, 2026"
  const d = new Date(label.trim() + " 00:00:00 UTC");
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10); // YYYY-MM-DD
}

function daysUntil(dateIso: string): number {
  const ms = new Date(dateIso + "T16:00:00Z").getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / 86_400_000));
}

function enrichContractGreeks(
  contract: Omit<OptionContract, "impliedVolatility" | "delta" | "gamma" | "theta" | "vega" | "rho">,
  underlyingPrice: number,
  dte: number,
): OptionContract {
  const timeToExpiry = Math.max(dte / CALENDAR_DAYS_PER_YEAR, 1 / CALENDAR_DAYS_PER_YEAR);
  const marketPrice = contract.mid;
  const impliedVolatility =
    underlyingPrice > 0 && marketPrice > 0
      ? solveImpliedVolatility({
          marketPrice,
          spotPrice: underlyingPrice,
          strikePrice: contract.strikePrice,
          timeToExpiry,
          riskFreeRate: DEFAULT_RISK_FREE_RATE,
          optionType: contract.optionType,
        }) ?? IV_INITIAL_GUESS
      : IV_INITIAL_GUESS;
  const greeks = calculateGreeks({
    spotPrice: underlyingPrice,
    strikePrice: contract.strikePrice,
    timeToExpiry,
    riskFreeRate: DEFAULT_RISK_FREE_RATE,
    volatility: impliedVolatility,
    optionType: contract.optionType,
  });

  return {
    ...contract,
    impliedVolatility,
    delta: greeks.delta,
    gamma: greeks.gamma,
    theta: greeks.theta,
    vega: greeks.vega,
    rho: greeks.rho,
  };
}

/**
 * Fetch chain from Nasdaq. Single call returns rows interleaved by expiry,
 * with group-header rows marking expiry transitions. We walk the rows and
 * bucket into expiries. Limit defaults to a generous value — Nasdaq's API
 * has a documented `limit` param but caps server-side.
 */
export async function fetchNasdaqChain(
  ticker: string,
  underlyingPriceHint?: number,
): Promise<OptionChain> {
  const t = ticker.toUpperCase();
  const cacheKey = `nasdaq:v3:chain:${t}`;
  const cached = await cacheGet<OptionChain>(cacheKey);
  if (cached) return cached;

  // Nasdaq's default response only includes the next ~5 weekly expiries.
  // An explicit fromdate/todate widens it to the full LEAPS curve.
  const today = new Date().toISOString().slice(0, 10);
  const todate = new Date(Date.now() + 1000 * 60 * 60 * 24 * 365 * 3).toISOString().slice(0, 10);
  const url = `${BASE}/api/quote/${t}/option-chain?assetclass=stocks&limit=10000&fromdate=${today}&todate=${todate}`;
  const body = await fetchJson(url);

  const rows = body.data?.table?.rows ?? [];
  const underlyingPrice =
    underlyingPriceHint ?? parseUnderlyingFromLastTrade(body.data?.lastTrade);

  if (!(underlyingPrice > 0)) throw new Error("Missing Nasdaq underlying price");
  if (!underlyingPriceHint) await cacheSet(`nasdaq:v3:spot:${t}`, underlyingPrice, 60);

  // Walk rows: group-header rows have expirygroup set, subsequent rows have strike + bid/ask.
  const expiryMap = new Map<string, { calls: OptionContract[]; puts: OptionContract[] }>();
  let currentExpiry: string | null = null;

  for (const row of rows) {
    if (row.expirygroup?.trim()) {
      currentExpiry = parseExpiryGroup(row.expirygroup);
      if (currentExpiry && !expiryMap.has(currentExpiry)) {
        expiryMap.set(currentExpiry, { calls: [], puts: [] });
      }
    }
    if (!currentExpiry || currentExpiry < today || !row.strike) continue;

    const strike = num(row.strike);
    if (strike <= 0) continue;

    const cBid = num(row.c_Bid);
    const cAsk = num(row.c_Ask);
    const cLast = num(row.c_Last);
    const pBid = num(row.p_Bid);
    const pAsk = num(row.p_Ask);
    const pLast = num(row.p_Last);

    const dte = daysUntil(currentExpiry);
    const call = enrichContractGreeks({
      contractSymbol: buildOcc(t, currentExpiry, "C", strike),
      ticker: t,
      expirationDate: currentExpiry,
      strikePrice: strike,
      optionType: "call",
      bid: cBid,
      ask: cAsk,
      last: cLast,
      mid: mid(cBid, cAsk),
      volume: num(row.c_Volume),
      openInterest: num(row.c_Openinterest),
      inTheMoney: underlyingPrice > strike,
    }, underlyingPrice, dte);
    const put = enrichContractGreeks({
      contractSymbol: buildOcc(t, currentExpiry, "P", strike),
      ticker: t,
      expirationDate: currentExpiry,
      strikePrice: strike,
      optionType: "put",
      bid: pBid,
      ask: pAsk,
      last: pLast,
      mid: mid(pBid, pAsk),
      volume: num(row.p_Volume),
      openInterest: num(row.p_Openinterest),
      inTheMoney: underlyingPrice < strike,
    }, underlyingPrice, dte);

    expiryMap.get(currentExpiry)!.calls.push(call);
    expiryMap.get(currentExpiry)!.puts.push(put);
  }

  const expirations: OptionChainExpiry[] = Array.from(expiryMap.entries())
    .filter(([, group]) => group.calls.length && group.puts.length)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([exp, buckets]) => ({
      expirationDate: exp,
      daysToExpiry: daysUntil(exp),
      calls: buckets.calls.sort((a, b) => a.strikePrice - b.strikePrice),
      puts: buckets.puts.sort((a, b) => a.strikePrice - b.strikePrice),
    }));

  if (!expirations.some((e) => e.calls.some(c => c.mid > 0) || e.puts.some(p => p.mid > 0))) {
    throw new Error("No two-sided Nasdaq quotes");
  }

  const chain: OptionChain = {
    ticker: t,
    underlyingPrice,
    expirations,
    quoteSource: "nasdaq",
    quoteDelayMinutes: 15,
    quoteFetchedAt: Date.now(),
  };
  await cacheSet(cacheKey, chain, CHAIN_TTL_SECONDS);
  return chain;
}

/** Fetch just the underlying spot price by parsing the chain endpoint's lastTrade string. */
export async function fetchNasdaqSpot(ticker: string): Promise<number> {
  const t = ticker.toUpperCase();
  const cacheKey = `nasdaq:v3:spot:${t}`;
  const cached = await cacheGet<number>(cacheKey);
  if (cached !== null && cached > 0) return cached;

  const url = `${BASE}/api/quote/${t}/option-chain?assetclass=stocks&limit=1`;
  const body = await fetchJson(url);
  const px = parseUnderlyingFromLastTrade(body.data?.lastTrade);
  if (px > 0) await cacheSet(cacheKey, px, 60);
  return px;
}
