"use client";

import { useState } from "react";
import styles from "./portfolio.module.css";

/**
 * Broker sync isn't built yet. Rather than show a dead "connect" button, ask
 * which broker to build first — the answers decide the order.
 */

const BROKERS = [
  "Interactive Brokers",
  "Charles Schwab / thinkorswim",
  "tastytrade",
  "Fidelity",
  "E*TRADE",
  "Robinhood",
  "Webull",
  "Tradier",
  "Questrade",
  "Other",
];

export function BrokerWaitlist() {
  const [broker, setBroker] = useState("");
  const [other, setOther] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effective = broker === "Other" ? other.trim() : broker;

  async function submit() {
    setError(null);
    if (!effective) {
      setError("Pick a broker first");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/broker-interest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ broker: effective }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? "Couldn't save that — try again?");
        return;
      }
      setDone(true);
    } catch {
      setError("Network error");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className={styles.bwPanel}>
        <p className={styles.bwThanks}>
          Thanks — {effective} is counted. Keep adding positions by hand for now.
        </p>
      </div>
    );
  }

  return (
    <div className={styles.bwPanel}>
      <div className={styles.bwCopy}>
        <strong>optionerd can&rsquo;t connect to your broker yet.</strong> Add
        positions by hand for now. We&rsquo;re deciding which broker to support
        first — which one do you use?
      </div>
      <div className={styles.bwRow}>
        <select
          value={broker}
          onChange={(e) => setBroker(e.target.value)}
          className={styles.npdInput}
          aria-label="Which broker do you use?"
        >
          <option value="">Choose your broker…</option>
          {BROKERS.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
        {broker === "Other" && (
          <input
            type="text"
            value={other}
            onChange={(e) => setOther(e.target.value)}
            placeholder="Which one?"
            className={styles.npdInput}
            maxLength={80}
            aria-label="Broker name"
          />
        )}
        <button
          className={`${styles.btn} ${styles.btnSm}`}
          onClick={submit}
          disabled={submitting || !effective}
        >
          {submitting ? "Sending…" : "Send"}
        </button>
      </div>
      {error && <div className={styles.importError}>{error}</div>}
    </div>
  );
}
