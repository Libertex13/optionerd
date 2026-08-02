"use client";

import { useMemo, useState } from "react";
import styles from "./portfolio.module.css";
import {
  buildTickerCampaigns,
  generateRepairCandidates,
  type RepairCandidate,
} from "@/lib/portfolio/repair";
import type { PortfolioPosition } from "@/lib/portfolio/types";
import type { OptionChain } from "@/types/market";

/**
 * Ranked repair ideas for open positions.
 *
 * Everything shown here is computed by lib/portfolio/repair.ts against the live
 * chain — titles, rationales, actions, P/L deltas and warnings all come out of
 * that math. There is deliberately no narration layer: a number that cannot be
 * computed is left out rather than described.
 */

function money(value: number): string {
  const sign = value < 0 ? "−" : "+";
  return `${sign}$${Math.abs(value).toLocaleString("en-US", {
    maximumFractionDigits: 0,
  })}`;
}

const FAMILY_LABEL: Record<string, string> = {
  "roll-short": "Roll",
  verticalize: "Verticalize",
  "harvest-reset": "Harvest",
};

function CandidateCard({ candidate }: { candidate: RepairCandidate }) {
  const [open, setOpen] = useState(false);
  // netDebitCredit is positive for a debit, so a credit repair reads negative.
  const isCredit = candidate.netDebitCredit < 0;

  return (
    <div className={styles.rlCard}>
      <button
        className={styles.rlCardHead}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span className={styles.rlCardTitleWrap}>
          <span className={styles.rlFamily}>
            {FAMILY_LABEL[candidate.family] ?? candidate.family}
          </span>
          <span className={styles.rlTicker}>{candidate.ticker}</span>
          <span className={styles.rlCardTitle}>{candidate.title}</span>
        </span>
        <span className={isCredit ? styles.rlCredit : styles.rlDebit}>
          {money(-candidate.netDebitCredit)}
        </span>
      </button>

      <div className={styles.rlMetrics}>
        <span>
          P/L now{" "}
          <strong className={styles.mono}>{money(candidate.currentPnlDelta)}</strong>
        </span>
        <span>
          {candidate.stressLabel}{" "}
          <strong className={styles.mono}>{money(candidate.stressPnlDelta)}</strong>
        </span>
      </div>

      {open && (
        <div className={styles.rlDetail}>
          <p className={styles.rlRationale}>{candidate.rationale}</p>
          <ul className={styles.rlActions}>
            {candidate.actions.map((action) => (
              <li key={action}>{action}</li>
            ))}
          </ul>
          {candidate.warnings.length > 0 && (
            <ul className={styles.rlWarnings}>
              {candidate.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export function RepairLab({
  positions,
  chains,
}: {
  positions: PortfolioPosition[];
  chains: Record<string, OptionChain>;
}) {
  const [tickerFilter, setTickerFilter] = useState("all");
  const [creditOnly, setCreditOnly] = useState(false);

  const campaigns = useMemo(() => buildTickerCampaigns(positions), [positions]);

  const candidates = useMemo(
    () =>
      generateRepairCandidates(positions, chains).sort((a, b) => b.score - a.score),
    [positions, chains],
  );

  const tickers = useMemo(
    () => Array.from(new Set(candidates.map((c) => c.ticker))).sort(),
    [candidates],
  );

  const visible = useMemo(
    () =>
      candidates.filter((c) => {
        if (tickerFilter !== "all" && c.ticker !== tickerFilter) return false;
        if (creditOnly && c.netDebitCredit >= 0) return false;
        return true;
      }),
    [candidates, tickerFilter, creditOnly],
  );

  if (positions.length === 0) {
    return (
      <div className={styles.rlEmpty}>
        Add a position and any repair ideas for it will show up here.
      </div>
    );
  }

  return (
    <div>
      <div className={styles.rlCampaigns}>
        {campaigns.map((c) => (
          <div className={styles.rlCampaign} key={c.ticker}>
            <span className={styles.rlTicker}>{c.ticker}</span>
            <span className={c.netPnl < 0 ? styles.rlDebit : styles.rlCredit}>
              {money(c.netPnl)}
            </span>
            <span className={styles.rlCampaignSub}>
              {c.openPositions.length} open
              {c.nextExpiryDte !== null && ` · ${c.nextExpiryDte}d to next expiry`}
            </span>
          </div>
        ))}
      </div>

      <div className={styles.rlFilters}>
        <select
          value={tickerFilter}
          onChange={(e) => setTickerFilter(e.target.value)}
          className={styles.npdInput}
          aria-label="Filter by ticker"
        >
          <option value="all">All tickers</option>
          {tickers.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <label className={styles.rlToggle}>
          <input
            type="checkbox"
            checked={creditOnly}
            onChange={(e) => setCreditOnly(e.target.checked)}
          />
          Credit only
        </label>
      </div>

      {visible.length === 0 ? (
        <div className={styles.rlEmpty}>
          No repair ideas for these positions right now.
        </div>
      ) : (
        <div className={styles.rlList}>
          {visible.map((candidate) => (
            <CandidateCard candidate={candidate} key={candidate.id} />
          ))}
        </div>
      )}
    </div>
  );
}
