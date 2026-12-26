import type { OptionChain, OptionContract } from "@/types/market";
import type { OptionType } from "@/types/options";
import { strategyTemplates } from "@/lib/strategies/templates";

export function manualContract(ticker: string, expirationDate: string, strikePrice: number,
  optionType: OptionType, impliedVolatility = 0.3): OptionContract {
  return {
    ticker, expirationDate, strikePrice, optionType, impliedVolatility,
    contractSymbol: `${ticker}-${expirationDate}-${optionType}-${strikePrice}`,
    volume: 0, openInterest: 0, bid: 0, ask: 0, mid: 0, last: 0,
    delta: 0, gamma: 0, theta: 0, vega: 0, rho: 0, inTheMoney: false,
  };
}

// A small grid for seeding the strategy templates. Manual edits accept arbitrary strikes.
export function manualChain(ticker: string, underlyingPrice: number): OptionChain {
  const expiry = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const offsets = new Set([0, ...Object.values(strategyTemplates).flatMap(t => t.legs.map(l => l.strikeOffset))]);
  const strikes = [...offsets].map(offset => underlyingPrice + offset * Math.min(1, underlyingPrice / 100));
  const contracts = (type: OptionType) => strikes.map(strike =>
    manualContract(ticker, expiry, Number(strike.toFixed(4)), type));
  return {
    ticker, underlyingPrice, manual: true,
    expirations: [{ expirationDate: expiry, daysToExpiry: 30, calls: contracts("call"), puts: contracts("put") }],
  };
}
