export interface StockQuote {
  source: "nasdaq" | "massive-prev-close";
  asOfDate?: string;
  ticker: string;
  name: string;
  price: number;
  change: number | null;
  changePercent: number | null;
  volume: number | null;
  previousClose: number | null;
  timestamp: number;
}

export interface OptionContract {
  contractSymbol: string;
  ticker: string;
  expirationDate: string;
  strikePrice: number;
  optionType: "call" | "put";
  bid: number;
  ask: number;
  last: number;
  mid: number;
  volume: number;
  openInterest: number;
  impliedVolatility: number;
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
  rho: number;
  inTheMoney: boolean;
}

export interface OptionChainExpiry {
  expirationDate: string;
  daysToExpiry: number;
  calls: OptionContract[];
  puts: OptionContract[];
}

export interface OptionChain {
  ticker: string;
  underlyingPrice: number;
  expirations: OptionChainExpiry[];
  quoteSource?: "nasdaq" | "optionwatch";
  /** Limited contracts for modeling when two-sided quotes are unavailable. */
  modelReferenceDate?: string;
  manual?: boolean;
  quoteDelayMinutes?: number;
  quoteFetchedAt?: number;
}

export interface TickerSearchResult {
  ticker: string;
  name: string;
  market: string;
  type: string;
}
