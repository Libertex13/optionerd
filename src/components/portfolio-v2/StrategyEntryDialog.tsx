"use client";

import { useEffect, useMemo, useState } from "react";
import styles from "./portfolio.module.css";
import { TickerSearch } from "@/components/calculator/TickerSearch";
import { useOptionChains } from "@/hooks/useOptionChains";
import {
  buildLegsFromSpec,
  buildStockLegFromSpec,
  getStrategySpec,
  minimumShares,
  strategySpecOrder,
  strategySpecs,
  type SpecEntryValues,
  type StrategySpec,
} from "@/lib/strategies/specs";
import type { OptionChain, OptionContract } from "@/types/market";

interface StrategyEntryDialogProps {
  onClose: () => void;
  onCreated: () => Promise<void> | void;
}

function isoDaysFromNow(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Expiry slices, tolerating a chain that hasn't loaded or came back malformed. */
function expirySlices(chain: OptionChain | undefined) {
  return chain?.expirations ?? [];
}

/** Every strike quoted at an expiry, calls and puts pooled and sorted. */
function strikesAtExpiry(chain: OptionChain | undefined, expiry: string): number[] {
  const slice = expirySlices(chain).find((e) => e.expirationDate === expiry);
  if (!slice) return [];
  const all = new Set<number>();
  for (const c of slice.calls ?? []) all.add(c.strikePrice);
  for (const p of slice.puts ?? []) all.add(p.strikePrice);
  return Array.from(all).sort((a, b) => a - b);
}

function findContract(
  chain: OptionChain | undefined,
  expiry: string,
  type: "call" | "put",
  strike: number,
): OptionContract | undefined {
  const slice = expirySlices(chain).find((e) => e.expirationDate === expiry);
  if (!slice) return undefined;
  const side = (type === "call" ? slice.calls : slice.puts) ?? [];
  return side.find((c) => c.strikePrice === strike);
}

/** The expiry a strike input belongs to, via the first leg using that group. */
function expiryGroupForStrikeGroup(spec: StrategySpec, strikeGroup: number): number {
  return spec.legs.find((l) => l.strikeGroup === strikeGroup)?.expiryGroup ?? 0;
}

const DEFAULT_STRATEGY = "covered-call";

export function StrategyEntryDialog({ onClose, onCreated }: StrategyEntryDialogProps) {
  const [ticker, setTicker] = useState("");
  const [slug, setSlug] = useState(DEFAULT_STRATEGY);
  const [contracts, setContracts] = useState(1);
  const [strikes, setStrikes] = useState<Record<number, string>>({});
  const [expiries, setExpiries] = useState<Record<number, string>>({});
  const [premiums, setPremiums] = useState<Record<number, string>>({});
  const [touchedPremiums, setTouchedPremiums] = useState<Set<number>>(new Set());
  const [stockPrice, setStockPrice] = useState("");
  const [stockPriceTouched, setStockPriceTouched] = useState(false);
  const [shares, setShares] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const spec = getStrategySpec(slug)!;

  // Same engine the calculator uses: one live chain, polled, server-cached.
  const tickers = useMemo(() => (ticker ? [ticker] : []), [ticker]);
  const { chains } = useOptionChains(tickers);
  const chain = ticker ? chains[ticker] : undefined;

  const chainExpiries = useMemo(
    () => expirySlices(chain).map((e) => e.expirationDate),
    [chain],
  );

  /**
   * Strikes are sorted ascending before they reach their groups, because the
   * spec lists strike inputs low to high. Picking them out of order rearranges
   * the structure rather than producing an invalid one, and the preview below
   * renders from these resolved values so nothing changes silently.
   */
  const values: SpecEntryValues = useMemo(() => {
    const entered = spec.strikes
      .map((s) => parseFloat(strikes[s.group] ?? ""))
      .map((n) => (Number.isFinite(n) ? n : 0));
    const ascending = [...entered].sort((a, b) => a - b);

    const resolvedStrikes: Record<number, number> = {};
    spec.strikes.forEach((s, i) => {
      resolvedStrikes[s.group] = ascending[i];
    });

    const resolvedExpiries: Record<number, string> = {};
    spec.expiries.forEach((e) => {
      resolvedExpiries[e.group] =
        expiries[e.group] ?? isoDaysFromNow(e.group === 0 ? 30 : 90);
    });

    const resolvedPremiums: Record<number, number> = {};
    spec.legs.forEach((_, i) => {
      const n = parseFloat(premiums[i] ?? "");
      resolvedPremiums[i] = Number.isFinite(n) ? n : 0;
    });

    return {
      contracts,
      strikes: resolvedStrikes,
      expiries: resolvedExpiries,
      premiums: resolvedPremiums,
      stockEntryPrice: parseFloat(stockPrice) || 0,
      stockQuantity: parseInt(shares, 10) || undefined,
    };
  }, [spec, strikes, expiries, premiums, contracts, stockPrice, shares]);

  // Once a chain lands, snap the expiry inputs onto real expirations — roughly
  // a month out for the near leg, a quarter for the far one.
  useEffect(() => {
    if (chainExpiries.length === 0) return;
    setExpiries((prev) => {
      const next = { ...prev };
      let changed = false;
      spec.expiries.forEach((input) => {
        if (next[input.group] && chainExpiries.includes(next[input.group])) return;
        const target = isoDaysFromNow(input.group === 0 ? 30 : 90);
        const pick =
          chainExpiries.find((e) => e >= target) ??
          chainExpiries[chainExpiries.length - 1];
        if (pick && next[input.group] !== pick) {
          next[input.group] = pick;
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [chainExpiries, spec]);

  // Prefill premiums from the quoted mid for whatever contract each leg now
  // points at. Anything the user has edited is left alone.
  const premiumSignature = spec.legs
    .map((l, i) => `${i}:${values.strikes[l.strikeGroup]}:${values.expiries[l.expiryGroup]}`)
    .join("|");

  useEffect(() => {
    if (!chain) return;
    setPremiums((prev) => {
      const next = { ...prev };
      let changed = false;
      spec.legs.forEach((legSpec, i) => {
        if (touchedPremiums.has(i)) return;
        const contract = findContract(
          chain,
          values.expiries[legSpec.expiryGroup],
          legSpec.type,
          values.strikes[legSpec.strikeGroup],
        );
        if (!contract) return;
        const mid = contract.mid > 0 ? contract.mid : contract.last;
        const asText = mid > 0 ? mid.toFixed(2) : "";
        if (asText && next[i] !== asText) {
          next[i] = asText;
          changed = true;
        }
      });
      return changed ? next : prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chain, premiumSignature, touchedPremiums]);

  // Share price follows the underlying until the user overrides it.
  useEffect(() => {
    if (!chain || stockPriceTouched || !spec.stock) return;
    setStockPrice(chain.underlyingPrice.toFixed(2));
  }, [chain, stockPriceTouched, spec.stock]);

  const legs = useMemo(() => buildLegsFromSpec(spec, values), [spec, values]);
  const stockLeg = useMemo(() => buildStockLegFromSpec(spec, values), [spec, values]);

  // Carry each leg's quoted IV through so the position marks correctly later.
  const legsWithIv = useMemo(
    () =>
      legs.map((leg, i) => {
        const legSpec = spec.legs[i];
        const contract = findContract(
          chain,
          values.expiries[legSpec.expiryGroup],
          legSpec.type,
          values.strikes[legSpec.strikeGroup],
        );
        return contract
          ? { ...leg, implied_volatility: contract.impliedVolatility }
          : leg;
      }),
    [legs, spec, chain, values],
  );

  const costBasis = useMemo(() => {
    const fromLegs = legs.reduce((sum, l) => {
      const sign = l.side === "long" ? 1 : -1;
      return sum + sign * l.entry_premium * l.quantity * 100;
    }, 0);
    const fromStock = stockLeg
      ? (stockLeg.side === "long" ? 1 : -1) * stockLeg.entry_price * stockLeg.quantity
      : 0;
    return fromLegs + fromStock;
  }, [legs, stockLeg]);

  function selectStrategy(next: string) {
    setSlug(next);
    // Inputs are keyed by group, and groups mean different things per strategy.
    setStrikes({});
    setPremiums({});
    setTouchedPremiums(new Set());
    setError(null);
  }

  function editPremium(index: number, value: string) {
    setPremiums((p) => ({ ...p, [index]: value }));
    setTouchedPremiums((p) => new Set(p).add(index));
  }

  async function submit() {
    setError(null);
    if (!ticker) {
      setError("Pick a ticker");
      return;
    }
    if (spec.expiries.length > 1 && values.expiries[0] >= values.expiries[1]) {
      setError("Far expiry must be later than near expiry");
      return;
    }
    if (legs.some((l) => l.strike <= 0)) {
      setError("Every strike needs a value");
      return;
    }
    if (spec.stock && !(parseFloat(stockPrice) > 0)) {
      setError("Share entry price is required for this strategy");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/positions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `${ticker} ${spec.label}`,
          ticker,
          strategy: spec.slug,
          entry_date: new Date().toISOString().slice(0, 10),
          entry_underlying_price: chain?.underlyingPrice ?? null,
          cost_basis: costBasis,
          legs: legsWithIv,
          stock_leg: stockLeg,
          state: "open",
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? "Failed to create position");
        return;
      }
      await onCreated();
      onClose();
    } catch {
      setError("Network error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.dialogBackdrop} onClick={onClose}>
      <div
        className={styles.dialog}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Add position"
      >
        <div className={styles.dialogHdr}>
          <div>
            <div className={styles.dialogTitle}>Add position</div>
            <div className={styles.dialogSub}>
              Pick the strategy, then adjust the prefilled quotes to your fills.
            </div>
          </div>
          <button
            className={`${styles.btn} ${styles.btnSm} ${styles.btnGhost}`}
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className={styles.dialogBody}>
          <div className={styles.seStack}>
            <div className={styles.seField}>
              <span className={styles.microLabel}>Ticker</span>
              <div className={styles.seSearch}>
                <TickerSearch onSelect={setTicker} selectedTicker={ticker} />
              </div>
              {ticker && (
                <p className={styles.seBlurb}>
                  {chain
                    ? `${ticker} at $${chain.underlyingPrice.toFixed(2)} · quotes delayed ${chain.quoteDelayMinutes ?? 15}m`
                    : "Loading chain…"}
                </p>
              )}
            </div>

            <div className={styles.seField}>
              <label className={styles.microLabel} htmlFor="se-strategy">
                Strategy
              </label>
              <select
                id="se-strategy"
                value={slug}
                onChange={(e) => selectStrategy(e.target.value)}
                className={styles.npdInput}
              >
                {strategySpecOrder.map((s) => (
                  <option key={s} value={s}>
                    {strategySpecs[s].label}
                  </option>
                ))}
              </select>
              <p className={styles.seBlurb}>{spec.blurb}</p>
            </div>

            <div className={styles.seField}>
              <label className={styles.microLabel} htmlFor="se-contracts">
                Contracts
              </label>
              <input
                id="se-contracts"
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={contracts}
                onChange={(e) =>
                  setContracts(Math.max(1, parseInt(e.target.value, 10) || 1))
                }
                className={styles.npdInput}
              />
            </div>

            {spec.stock && (
              <div className={styles.seField}>
                <label className={styles.microLabel} htmlFor="se-shares">
                  Shares {spec.stock.side === "short" ? "short" : "held"}
                </label>
                <input
                  id="se-shares"
                  type="number"
                  inputMode="numeric"
                  min={minimumShares(spec, contracts)}
                  step={1}
                  value={shares}
                  onChange={(e) => setShares(e.target.value)}
                  placeholder={String(minimumShares(spec, contracts))}
                  className={styles.npdInput}
                />
                <p className={styles.seBlurb}>
                  {minimumShares(spec, contracts).toLocaleString("en-US")} needed to
                  cover {contracts} contract{contracts === 1 ? "" : "s"}. Holding more
                  is fine — the extra is tracked as unencumbered.
                </p>
              </div>
            )}
          </div>

          <div className={styles.seSectionLabel}>Expiry</div>
          <div className={styles.seGrid}>
            {spec.expiries.map((input) => {
              const slice = expirySlices(chain).find(
                (e) => e.expirationDate === values.expiries[input.group],
              );
              return (
                <div className={styles.seField} key={input.group}>
                  <label className={styles.microLabel} htmlFor={`se-e-${input.group}`}>
                    {input.label}
                  </label>
                  {chainExpiries.length > 0 ? (
                    <select
                      id={`se-e-${input.group}`}
                      value={values.expiries[input.group]}
                      onChange={(e) =>
                        setExpiries((p) => ({ ...p, [input.group]: e.target.value }))
                      }
                      className={styles.npdInput}
                    >
                      {expirySlices(chain).map((e) => (
                        <option key={e.expirationDate} value={e.expirationDate}>
                          {e.expirationDate} · {e.daysToExpiry}d
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={`se-e-${input.group}`}
                      type="date"
                      value={values.expiries[input.group]}
                      onChange={(e) =>
                        setExpiries((p) => ({ ...p, [input.group]: e.target.value }))
                      }
                      className={styles.npdInput}
                    />
                  )}
                  {slice && (
                    <p className={styles.seBlurb}>{slice.daysToExpiry} days out</p>
                  )}
                </div>
              );
            })}
          </div>

          <div className={styles.seSectionLabel}>Strikes</div>
          <div className={styles.seGrid}>
            {spec.strikes.map((input) => {
              const expiry =
                values.expiries[expiryGroupForStrikeGroup(spec, input.group)];
              const options = strikesAtExpiry(chain, expiry);
              return (
                <div className={styles.seField} key={input.group}>
                  <label className={styles.microLabel} htmlFor={`se-k-${input.group}`}>
                    {input.label}
                  </label>
                  {options.length > 0 ? (
                    <select
                      id={`se-k-${input.group}`}
                      value={strikes[input.group] ?? ""}
                      onChange={(e) =>
                        setStrikes((p) => ({ ...p, [input.group]: e.target.value }))
                      }
                      className={styles.npdInput}
                    >
                      <option value="">Choose a strike…</option>
                      {options.map((k) => (
                        <option key={k} value={String(k)}>
                          ${k}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className={styles.npdAffix}>
                      <span className={styles.npdAffixSign}>$</span>
                      <input
                        id={`se-k-${input.group}`}
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        min={0}
                        value={strikes[input.group] ?? ""}
                        onChange={(e) =>
                          setStrikes((p) => ({ ...p, [input.group]: e.target.value }))
                        }
                        className={`${styles.npdInput} ${styles.npdInputAffix}`}
                        placeholder="0.00"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className={styles.seSectionLabel}>Structure</div>
          <div className={styles.sePreview}>
            {stockLeg && (
              <div className={styles.sePreviewRow}>
                <span
                  className={
                    stockLeg.side === "long" ? styles.seTagLong : styles.seTagShort
                  }
                >
                  {stockLeg.side === "long" ? "BUY" : "SELL"}
                </span>
                <span className={styles.mono}>
                  {stockLeg.quantity.toLocaleString("en-US")} shares
                </span>
              </div>
            )}
            {legs.map((leg, i) => (
              <div className={styles.sePreviewRow} key={i}>
                <span
                  className={leg.side === "long" ? styles.seTagLong : styles.seTagShort}
                >
                  {leg.side === "long" ? "BUY" : "SELL"}
                </span>
                <span className={styles.mono}>
                  {leg.quantity} {leg.type} {leg.strike > 0 ? `$${leg.strike}` : "—"}{" "}
                  {leg.expiration_date}
                </span>
              </div>
            ))}
          </div>

          <div className={styles.seSectionLabel}>Your fills</div>
          <div className={styles.seGrid}>
            {spec.legs.map((legSpec, i) => (
              <div className={styles.seField} key={i}>
                <label className={styles.microLabel} htmlFor={`se-p-${i}`}>
                  {legSpec.side === "long" ? "Paid" : "Received"} — {legSpec.type}{" "}
                  {values.strikes[legSpec.strikeGroup] > 0
                    ? `$${values.strikes[legSpec.strikeGroup]}`
                    : ""}
                </label>
                <div className={styles.npdAffix}>
                  <span className={styles.npdAffixSign}>$</span>
                  <input
                    id={`se-p-${i}`}
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min={0}
                    value={premiums[i] ?? ""}
                    onChange={(e) => editPremium(i, e.target.value)}
                    className={`${styles.npdInput} ${styles.npdInputAffix}`}
                    placeholder="0.00"
                    title="Premium per share"
                  />
                </div>
              </div>
            ))}
            {spec.stock && (
              <div className={styles.seField}>
                <label className={styles.microLabel} htmlFor="se-stock-px">
                  Share price
                </label>
                <div className={styles.npdAffix}>
                  <span className={styles.npdAffixSign}>$</span>
                  <input
                    id="se-stock-px"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min={0}
                    value={stockPrice}
                    onChange={(e) => {
                      setStockPrice(e.target.value);
                      setStockPriceTouched(true);
                    }}
                    className={`${styles.npdInput} ${styles.npdInputAffix}`}
                    placeholder="0.00"
                  />
                </div>
              </div>
            )}
          </div>
          <p className={styles.seBlurb}>
            Prefilled from the current quote. Overwrite with what you actually
            filled at.
          </p>

          <div className={styles.npdSummary}>
            <span>
              Net{" "}
              <strong className={styles.mono}>
                {costBasis >= 0 ? "−" : "+"}$
                {Math.abs(costBasis).toLocaleString("en-US", {
                  maximumFractionDigits: 0,
                })}
              </strong>{" "}
              <span style={{ color: "var(--muted-foreground)" }}>
                ({costBasis >= 0 ? "debit" : "credit"})
              </span>
            </span>
          </div>

          {error && <div className={styles.importError}>{error}</div>}
        </div>

        <div className={styles.dialogFoot}>
          <button className={`${styles.btn} ${styles.btnGhost}`} onClick={onClose}>
            Cancel
          </button>
          <button
            className={`${styles.btn} ${styles.btnPrimary}`}
            onClick={submit}
            disabled={submitting || !ticker}
          >
            {submitting ? "Saving…" : "Save position"}
          </button>
        </div>
      </div>
    </div>
  );
}
