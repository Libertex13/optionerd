"use client";

import { useMemo, useState } from "react";
import styles from "./portfolio.module.css";
import {
  buildLegsFromSpec,
  buildStockLegFromSpec,
  getStrategySpec,
  minimumShares,
  strategySpecOrder,
  strategySpecs,
  type SpecEntryValues,
} from "@/lib/strategies/specs";

interface StrategyEntryDialogProps {
  onClose: () => void;
  onCreated: () => Promise<void> | void;
}

function isoDaysFromNow(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const DEFAULT_STRATEGY = "covered-call";

export function StrategyEntryDialog({ onClose, onCreated }: StrategyEntryDialogProps) {
  const [ticker, setTicker] = useState("");
  const [slug, setSlug] = useState(DEFAULT_STRATEGY);
  const [contracts, setContracts] = useState(1);
  const [strikes, setStrikes] = useState<Record<number, string>>({});
  const [expiries, setExpiries] = useState<Record<number, string>>({});
  const [premiums, setPremiums] = useState<Record<number, string>>({});
  const [stockPrice, setStockPrice] = useState("");
  const [shares, setShares] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const spec = getStrategySpec(slug)!;

  /**
   * Strikes are sorted ascending before they reach their groups, because the
   * spec lists strike inputs low to high. Typing them out of order rearranges
   * the structure rather than producing an invalid one — and the preview below
   * renders from these resolved values, so nothing changes silently.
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

  const legs = useMemo(() => buildLegsFromSpec(spec, values), [spec, values]);
  const stockLeg = useMemo(() => buildStockLegFromSpec(spec, values), [spec, values]);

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
    setError(null);
  }

  async function submit() {
    setError(null);
    const tk = ticker.trim().toUpperCase();
    if (!tk) {
      setError("Ticker is required");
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
          name: `${tk} ${spec.label}`,
          ticker: tk,
          strategy: spec.slug,
          entry_date: new Date().toISOString().slice(0, 10),
          cost_basis: costBasis,
          legs,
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
              Pick the strategy, then fill in your fills.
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
              <label className={styles.microLabel} htmlFor="se-ticker">
                Ticker
              </label>
              <input
                id="se-ticker"
                type="text"
                value={ticker}
                onChange={(e) => setTicker(e.target.value)}
                placeholder="AAPL"
                className={styles.npdInput}
                autoCapitalize="characters"
                autoCorrect="off"
                autoFocus
              />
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

          <div className={styles.seSectionLabel}>Strikes</div>
          <div className={styles.seGrid}>
            {spec.strikes.map((input) => (
              <div className={styles.seField} key={input.group}>
                <label className={styles.microLabel} htmlFor={`se-k-${input.group}`}>
                  {input.label}
                </label>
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
              </div>
            ))}
          </div>

          <div className={styles.seSectionLabel}>Expiry</div>
          <div className={styles.seGrid}>
            {spec.expiries.map((input) => (
              <div className={styles.seField} key={input.group}>
                <label className={styles.microLabel} htmlFor={`se-e-${input.group}`}>
                  {input.label}
                </label>
                <input
                  id={`se-e-${input.group}`}
                  type="date"
                  value={values.expiries[input.group]}
                  onChange={(e) =>
                    setExpiries((p) => ({ ...p, [input.group]: e.target.value }))
                  }
                  className={styles.npdInput}
                />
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
                    onChange={(e) =>
                      setPremiums((p) => ({ ...p, [i]: e.target.value }))
                    }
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
                    onChange={(e) => setStockPrice(e.target.value)}
                    className={`${styles.npdInput} ${styles.npdInputAffix}`}
                    placeholder="0.00"
                  />
                </div>
              </div>
            )}
          </div>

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
            disabled={submitting || !ticker.trim()}
          >
            {submitting ? "Saving…" : "Save position"}
          </button>
        </div>
      </div>
    </div>
  );
}
