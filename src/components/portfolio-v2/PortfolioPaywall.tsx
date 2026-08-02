"use client";

import { useState } from "react";
import { Lock } from "lucide-react";
import styles from "./portfolio.module.css";
import { UpgradePrompt } from "@/components/billing/UpgradePrompt";
import { AuthModal } from "@/components/auth/AuthModal";
import {
  NERD_ANNUAL_MONTHLY,
  NERD_MONTHLY,
  PORTFOLIO_PITCH,
} from "@/lib/billing/plan-copy";

/**
 * What a signed-out or Casual visitor sees in place of the portfolio.
 *
 * Deliberately not a blurred wall — the portfolio is the paid product, so this
 * explains what it does and shows a representative snapshot rather than teasing
 * obscured numbers. The sample below is clearly labelled as an example so it
 * can never be mistaken for the visitor's own position data.
 */

const SAMPLE_ROWS = [
  { ticker: "AAPL", strat: "Covered Call", dte: 24, pnl: 412 },
  { ticker: "MSFT", strat: "Bull Put Spread", dte: 17, pnl: 180 },
  { ticker: "NVDA", strat: "Call Diagonal", dte: 45, pnl: -260 },
];

export function PortfolioPaywall({ signedIn }: { signedIn: boolean }) {
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [showAuth, setShowAuth] = useState(false);

  return (
    <div className={styles.pwWrap}>
      <div className={styles.pwHead}>
        <span className={styles.pwLock}>
          <Lock className="size-3" />
          Nerd
        </span>
        <h2 className={styles.pwTitle}>Track the positions you actually hold</h2>
        <p className={styles.pwLede}>
          The calculators are free and always will be. The portfolio — live marks,
          your own scenarios, and repair ideas when a trade turns — is the paid
          part.
        </p>
      </div>

      <div className={styles.pwGrid}>
        {PORTFOLIO_PITCH.map((item) => (
          <div className={styles.pwCard} key={item.title}>
            <h3 className={styles.pwCardTitle}>{item.title}</h3>
            <p className={styles.pwCardBody}>{item.body}</p>
          </div>
        ))}
      </div>

      <div className={styles.pwSample}>
        <div className={styles.pwSampleLabel}>Example — not your positions</div>
        <table className={styles.pwTable}>
          <thead>
            <tr>
              <th>Ticker</th>
              <th>Position</th>
              <th>DTE</th>
              <th>P/L</th>
            </tr>
          </thead>
          <tbody>
            {SAMPLE_ROWS.map((row) => (
              <tr key={row.ticker}>
                <td className={styles.mono}>{row.ticker}</td>
                <td>{row.strat}</td>
                <td className={styles.mono}>{row.dte}d</td>
                <td
                  className={`${styles.mono} ${row.pnl < 0 ? styles.rlDebit : styles.rlCredit}`}
                >
                  {row.pnl < 0 ? "−" : "+"}${Math.abs(row.pnl)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={styles.pwCta}>
        <button
          className={`${styles.btn} ${styles.btnPrimary}`}
          onClick={() => (signedIn ? setShowUpgrade(true) : setShowAuth(true))}
        >
          {signedIn ? "Upgrade to Nerd" : "Sign in to upgrade"}
        </button>
        <span className={styles.pwPrice}>
          ${NERD_MONTHLY}/mo · ${NERD_ANNUAL_MONTHLY.toFixed(2)}/mo billed yearly
        </span>
      </div>

      <UpgradePrompt
        open={showUpgrade}
        onClose={() => setShowUpgrade(false)}
        feature="Portfolio"
      />
      <AuthModal open={showAuth} onClose={() => setShowAuth(false)} />
    </div>
  );
}
