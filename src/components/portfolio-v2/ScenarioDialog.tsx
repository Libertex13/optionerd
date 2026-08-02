"use client";

import { useState } from "react";
import styles from "./portfolio.module.css";
import type { Scenario } from "@/lib/portfolio/types";

interface ScenarioDialogProps {
  /** Pre-fills every ticker's shock so a new scenario starts somewhere useful. */
  tickers: string[];
  onClose: () => void;
  onCreated: (scenario: Scenario) => Promise<void> | void;
}

const UNDERLYING_MODES = [
  { value: "pct", label: "% move", hint: "−5 means the underlying falls 5%" },
  { value: "abs", label: "$ move", hint: "−5 means the underlying falls $5" },
  { value: "pin", label: "Pin to price", hint: "The underlying lands exactly here" },
] as const;

const IV_MODES = [
  { value: "mult", label: "× multiplier", hint: "1.5 raises IV by half" },
  { value: "add", label: "+ points", hint: "10 adds 10 volatility points" },
  { value: "abs", label: "Set to", hint: "IV becomes exactly this" },
] as const;

export function ScenarioDialog({ tickers, onClose, onCreated }: ScenarioDialogProps) {
  const [name, setName] = useState("");
  const [underlyingMode, setUnderlyingMode] =
    useState<(typeof UNDERLYING_MODES)[number]["value"]>("pct");
  const [underlyingVal, setUnderlyingVal] = useState("-5");
  const [ivEnabled, setIvEnabled] = useState(false);
  const [ivMode, setIvMode] = useState<(typeof IV_MODES)[number]["value"]>("mult");
  const [ivVal, setIvVal] = useState("1.5");
  const [advanceDays, setAdvanceDays] = useState("0");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const underlyingHint = UNDERLYING_MODES.find((m) => m.value === underlyingMode)!.hint;
  const ivHint = IV_MODES.find((m) => m.value === ivMode)!.hint;

  async function submit() {
    setError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Give the scenario a name");
      return;
    }
    const shockVal = parseFloat(underlyingVal);
    if (!Number.isFinite(shockVal)) {
      setError("The underlying move needs a number");
      return;
    }

    const defaultShock = { mode: underlyingMode, val: shockVal };

    setSubmitting(true);
    try {
      const res = await fetch("/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          description: null,
          default_shock: defaultShock,
          // Every held ticker starts on the default; individual tickers can be
          // tuned afterwards on the scenario itself.
          underlying_shocks: Object.fromEntries(
            tickers.map((t) => [t, defaultShock]),
          ),
          iv_shock: ivEnabled
            ? { mode: ivMode, val: parseFloat(ivVal) || 0 }
            : null,
          advance_days: parseInt(advanceDays, 10) || 0,
          interest_rate: 0.045,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? "Couldn't create the scenario");
        return;
      }
      await onCreated((await res.json()) as Scenario);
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
        aria-label="New scenario"
      >
        <div className={styles.dialogHdr}>
          <div>
            <div className={styles.dialogTitle}>New scenario</div>
            <div className={styles.dialogSub}>
              Move the market and see what your positions do.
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
          <div className={styles.seField}>
            <label className={styles.microLabel} htmlFor="sc-name">
              Name
            </label>
            <input
              id="sc-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Sharp selloff"
              className={styles.npdInput}
              autoFocus
            />
          </div>

          <div className={styles.seSectionLabel}>Underlying</div>
          <div className={styles.seGrid}>
            <div className={styles.seField}>
              <label className={styles.microLabel} htmlFor="sc-u-mode">
                How it moves
              </label>
              <select
                id="sc-u-mode"
                value={underlyingMode}
                onChange={(e) =>
                  setUnderlyingMode(
                    e.target.value as (typeof UNDERLYING_MODES)[number]["value"],
                  )
                }
                className={styles.npdInput}
              >
                {UNDERLYING_MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.seField}>
              <label className={styles.microLabel} htmlFor="sc-u-val">
                Amount
              </label>
              <input
                id="sc-u-val"
                type="number"
                inputMode="decimal"
                step="0.5"
                value={underlyingVal}
                onChange={(e) => setUnderlyingVal(e.target.value)}
                className={styles.npdInput}
              />
            </div>
          </div>
          <p className={styles.seBlurb}>{underlyingHint}</p>

          <div className={styles.seSectionLabel}>Volatility</div>
          <label className={styles.rlToggle}>
            <input
              type="checkbox"
              checked={ivEnabled}
              onChange={(e) => setIvEnabled(e.target.checked)}
            />
            Also shock implied volatility
          </label>
          {ivEnabled && (
            <>
              <div className={styles.seGrid} style={{ marginTop: 10 }}>
                <div className={styles.seField}>
                  <label className={styles.microLabel} htmlFor="sc-iv-mode">
                    How it changes
                  </label>
                  <select
                    id="sc-iv-mode"
                    value={ivMode}
                    onChange={(e) =>
                      setIvMode(e.target.value as (typeof IV_MODES)[number]["value"])
                    }
                    className={styles.npdInput}
                  >
                    {IV_MODES.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className={styles.seField}>
                  <label className={styles.microLabel} htmlFor="sc-iv-val">
                    Amount
                  </label>
                  <input
                    id="sc-iv-val"
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    value={ivVal}
                    onChange={(e) => setIvVal(e.target.value)}
                    className={styles.npdInput}
                  />
                </div>
              </div>
              <p className={styles.seBlurb}>{ivHint}</p>
            </>
          )}

          <div className={styles.seSectionLabel}>Time</div>
          <div className={styles.seField}>
            <label className={styles.microLabel} htmlFor="sc-days">
              Days forward
            </label>
            <input
              id="sc-days"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              value={advanceDays}
              onChange={(e) => setAdvanceDays(e.target.value)}
              className={styles.npdInput}
            />
            <p className={styles.seBlurb}>
              How much theta to burn off before applying the move. 0 is right now.
            </p>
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
            disabled={submitting || !name.trim()}
          >
            {submitting ? "Creating…" : "Create scenario"}
          </button>
        </div>
      </div>
    </div>
  );
}
