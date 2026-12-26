import "server-only";
import type { MassivePrevDayResponse, MassiveSnapshotResponse } from "@/lib/massive/types";
import type { OptionChain, OptionChainExpiry, OptionContract } from "@/types/market";

const origin = "https://api.massive.com";

async function load<T>(url: URL, signal: AbortSignal): Promise<T> {
  const key = process.env.MASSIVE_API_KEY;
  if (!key) throw new Error("Missing market data configuration");
  if (url.origin !== origin) throw new Error("Unexpected pagination origin");
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${key}` },
    next: { revalidate: 300 },
    signal,
  });
  if (!response.ok) throw new Error(`Snapshot unavailable (${response.status})`);
  return response.json();
}

export async function fetchPreviousClose(ticker: string, signal = AbortSignal.timeout(4_000)) {
  const url = new URL(`/v2/aggs/ticker/${ticker}/prev`, origin);
  const previous = await load<MassivePrevDayResponse>(url, signal);
  const bar = previous.results?.[0];
  if (!bar || !(bar.c > 0) || !Number.isFinite(bar.c) || !Number.isFinite(bar.t)) {
    throw new Error("Missing previous close");
  }
  return bar;
}

// The account includes contract metadata and IV, but may have no bid/ask.
// Never use a last trade as a quote or let modeled prices into portfolio marks.
export async function fetchModelChain(ticker: string): Promise<OptionChain> {
  const signal = AbortSignal.timeout(8_000);
  const bar = await fetchPreviousClose(ticker, signal);
  const today = new Date().toISOString().slice(0, 10);
  const start = Date.parse(today);
  const url = new URL(`/v3/snapshot/options/${ticker}`, origin);
  url.search = new URLSearchParams({
    limit: "250", sort: "ticker", order: "asc",
    "strike_price.gte": String(Math.max(0, bar.c - Math.max(15, bar.c * 0.1))),
    "strike_price.lte": String(bar.c + Math.max(15, bar.c * 0.1)),
    "expiration_date.gt": today,
    "expiration_date.lte": new Date(start + 60 * 86400000).toISOString().slice(0, 10),
  }).toString();

  const groups = new Map<string, OptionChainExpiry>();
  let next: URL | undefined = url;
  let lastExpiry = "";
  for (let page = 0; next && page < 4; page++) {
    const data: MassiveSnapshotResponse = await load(next, signal);
    for (const row of data.results ?? []) {
      const { expiration_date: expiry, strike_price: strike, contract_type: type,
        shares_per_contract: shares, ticker: symbol } = row.details;
      lastExpiry = expiry;
      const daysToExpiry = (Date.parse(expiry) - start) / 86400000;
      if (!(daysToExpiry > 0) || !(strike > 0) || shares !== 100 ||
          (type !== "call" && type !== "put")) continue;
      const group = groups.get(expiry) ?? { expirationDate: expiry, daysToExpiry, calls: [], puts: [] };
      const contract: OptionContract = {
        ticker, contractSymbol: symbol, optionType: type, expirationDate: expiry, strikePrice: strike,
        bid: 0, ask: 0, last: 0, mid: 0, volume: row.day?.volume ?? 0,
        openInterest: row.open_interest ?? 0, impliedVolatility: row.implied_volatility ?? 0,
        delta: row.greeks?.delta ?? 0, gamma: row.greeks?.gamma ?? 0,
        theta: row.greeks?.theta ?? 0, vega: row.greeks?.vega ?? 0, rho: 0,
        inTheMoney: type === "call" ? strike < bar.c : strike > bar.c,
      };
      if (type === "call") group.calls.push(contract);
      else group.puts.push(contract);
      groups.set(expiry, group);
    }
    next = data.next_url ? new URL(data.next_url) : undefined;
  }
  // Contracts are sorted by OCC symbol. The last page may end midway through an expiry.
  if (next) groups.delete(lastExpiry);
  const expirations = [...groups.values()].filter((group) => group.calls.length && group.puts.length);
  if (!expirations.length) throw new Error("No complete expirations");
  return { ticker, underlyingPrice: bar.c, expirations, modelReferenceDate: new Date(bar.t).toISOString().slice(0, 10) };
}
