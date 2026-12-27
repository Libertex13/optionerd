"use client";

import { useState } from "react";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import {
  calendar, coveredCall, earnings, expectancy, portfolioStress,
  roll, securedPut, spreadBudget, vertical,
} from "@/lib/pricing/lessons";
import type { LabId } from "@/lib/learn/library";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0 });
const money = (value: number) => usd.format(Math.abs(value) < 0.005 ? 0 : value);
const percent = (value: number) => Number(value.toFixed(1)) + "%";
const days = (value: number) => value + " days";

type Control = [string, number, number, number, number, (value: number) => string];
type Experiment = {
  title: string;
  setup: string;
  controls: Control[];
  result: (first: number, second: number) => Record<string, string>;
  prompt: string;
  model?: boolean;
};

const labs: Record<LabId, Experiment> = {
  covered: {
    title: "What did the call cost you?",
    setup: "Buy 100 shares at $100. Sell one $105 call for $2. Compare both positions at expiration.",
    controls: [["Stock at expiration", 75, 135, 1, 120, money]],
    result: (price) => {
      const { shares, combined, difference } = coveredCall(price);
      return { "Shares only": money(shares), "Covered call": money(combined), "Difference": money(difference) };
    },
    prompt: "Try $107, then $80. Where does the extra $200 stop helping?",
  },
  put: {
    title: "Assignment rehearsal",
    setup: "Sell $95 puts for $2 each. Set aside the full strike price in cash. P&L includes the premium.",
    controls: [["Stock at expiration", 0, 115, 1, 80, money], ["Contracts", 1, 5, 1, 1, String]],
    result: (price, contracts) => {
      const { cash, credit, profit } = securedPut(price, contracts);
      return { "Cash reserved": money(cash), "Premium": money(credit), "Expiry P&L": money(profit) };
    },
    prompt: "Double the contracts, then take the stock to zero. Would the cash still be available?",
  },
  roll: {
    title: "Separate the two tickets",
    setup: "The original short put brought in $1.50. Buy it back and sell one later put. Both premiums are per share.",
    controls: [["Buyback cost", 0, 8, 0.1, 4, money], ["New premium", 0, 8, 0.1, 5, money]],
    result: (cost, credit) => {
      const { realized, cashFlow, ifWorthless } = roll(cost, credit);
      return { "Old trade P&L": money(realized), "Roll cash flow": money(cashFlow), "Total if new put expires worthless": money(ifWorthless) };
    },
    prompt: "Raise the new premium. Which number stays the same? The new put still carries downside risk.",
  },
  size: {
    title: "How many spreads fit?",
    setup: "Sell the $95 put and buy the $90 put for the same date. Set a hypothetical loss budget and a net credit per share.",
    controls: [["Loss budget", 100, 3000, 50, 800, money], ["Entry credit", 0.1, 3, 0.05, 1, money]],
    result: (budget, credit) => {
      const { loss, count, total } = spreadBudget(budget, credit);
      return { "Risk per spread": money(loss), "Whole spreads": String(count), "Total expiry risk": money(total) };
    },
    prompt: "At an $800 budget, cut the credit from $1 to $0.95. Watch the whole-contract limit.",
  },
  odds: {
    title: "Win rate versus payoff",
    setup: "Every win earns $100. Every loss costs the amount below. Assume only these two outcomes.",
    controls: [["Winning trades", 0, 100, 1, 80, percent], ["Loss per loser", 100, 1500, 25, 500, money]],
    result: (rate, loss) => {
      const { average, breakEven, winsNeeded } = expectancy(rate, loss);
      return { "Mean per trade": money(average), "Break-even rate": percent(breakEven), "Wins to cover one loss": String(winsNeeded) };
    },
    prompt: "Hold the win rate at 80%. How large can a loss get before the average turns negative?",
  },
  vertical: {
    title: "Right too soon",
    setup: "Buy the $100 call and sell the $110 call for a $4 net debit. Compare the model today with expiration at the same stock price. Both calls use 35% IV.",
    controls: [["Stock price", 85, 130, 1, 112, money], ["Time left", 0, 90, 1, 45, days]],
    result: (price, time) => {
      const { mark, profit, expiryProfit } = vertical(price, time);
      return { "Spread per share": money(mark), "Model P&L": money(profit), "Expiry P&L": money(expiryProfit) };
    },
    prompt: "Take time down to zero at $112. Now repeat at $98. Who benefits from waiting?",
    model: true,
  },
  calendar: {
    title: "One target, two paths",
    setup: "Buy two later $105 calls at $5 each. Sell one earlier $105 call for $2. At first expiry, close the short at intrinsic and mark the longs with 30 days left at 35% IV.",
    controls: [["Stock at first expiry", 80, 135, 1, 100, money], ["Stock at last expiry", 80, 135, 1, 120, money]],
    result: (first, last) => {
      const { shortCost, firstProfit, finalProfit } = calendar(first, last);
      return { "Short close cost": money(shortCost), "First P&L (model)": money(firstProfit), "Final P&L": money(finalProfit) };
    },
    prompt: "Leave the finish at $120 and move the first price to $120. The two P&Ls are cumulative snapshots. Never add them.",
    model: true,
  },
  earnings: {
    title: "A rally and a volatility drop",
    setup: "Buy one $100 call with the stock at $100, eight days left and 80% implied volatility. Reprice it one day later after the report.",
    controls: [["Stock after earnings", 85, 120, 1, 102, money], ["New implied volatility", 10, 120, 1, 35, percent]],
    result: (price, iv) => {
      const { before, after, profit } = earnings(price, iv);
      return { "Before per share": money(before), "After per share": money(after), "Model P&L": money(profit) };
    },
    prompt: "Keep the rally at $2 and restore IV to 80%. How much of the result came from repricing volatility?",
    model: true,
  },
  stress: {
    title: "One shock across two names",
    setup: "Own 100 shares of A at $100. On B, also at $100, hold $95/$90 put credit spreads sold for $1. Both stocks fall by the same percentage by expiry.",
    controls: [["Shared decline", 0, 30, 1, 10, percent], ["Spreads on B", 0, 8, 1, 3, String]],
    result: (drop, count) => {
      const { stockLoss, spreadProfit, total } = portfolioStress(drop, count);
      return { "Shares P&L": money(-stockLoss), "Spreads P&L": money(spreadProfit), "Book P&L": money(total) };
    },
    prompt: "Compare a 5% drop with a 10% drop. Then remove the spreads to isolate their contribution.",
  },
};

function Payoff({ price }: { price: number }) {
  // Fixed axes cover all slider values. Both lines use the same pricing logic as the readout.
  const x = (spot: number) => 12 + (spot - 75) * 6;
  const y = (profit: number) => 91 - profit / 42;
  const values = coveredCall(price);
  const points = [75, 105, 135].map((spot) => [x(spot), y(coveredCall(spot).combined)].join(",")).join(" ");
  return (
    <svg viewBox="0 0 384 176" className="w-full" role="img" aria-label="Expiration profit. Shares rise dollar for dollar. The covered call flattens at $700 above $105.">
      {[25, 58, 91, 124].map((line) => <path key={line} d={`M12 ${line}H372`} stroke="currentColor" opacity={line === 91 ? 0.4 : 0.09} />)}
      <path d={`M12 ${y(coveredCall(75).shares)} L372 ${y(coveredCall(135).shares)}`} stroke="currentColor" strokeDasharray="5 4" strokeWidth="1.8" opacity=".65" />
      <polyline points={points} fill="none" stroke="currentColor" className="text-teal-700 dark:text-teal-300" strokeWidth="3" />
      <path d={`M${x(price)} 7V152`} stroke="currentColor" opacity=".45" />
      <circle cx={x(price)} cy={y(values.shares)} r="3" fill="currentColor" />
      <circle cx={x(price)} cy={y(values.combined)} r="4" fill="currentColor" className="text-teal-700 dark:text-teal-300" />
      <g fontSize="12" fill="currentColor" className="font-mono">
        <text x="12" y="169">$75</text><text x="192" y="169" textAnchor="middle">$105</text><text x="372" y="169" textAnchor="end">$135</text>
        <text x="368" y="66" textAnchor="end" className="fill-teal-700 dark:fill-teal-300">$700 cap</text>
        <text x="12" y="85">$0</text>
      </g>
    </svg>
  );
}

export function Lab({ id }: { id: LabId }) {
  const lab = labs[id];
  const defaults = lab.controls.map((control) => control[4]);
  const [values, setValues] = useState(defaults);
  const results = lab.result(values[0], values[1]);
  return (
    <section id="experiment" className="scroll-mt-6 rounded-xl border bg-card p-4 shadow-sm sm:p-6">
      <div className="flex items-center justify-between font-mono text-xs">
        <span className="flex items-center gap-2 uppercase tracking-widest text-teal-800 dark:text-teal-300"><SlidersHorizontal size={15} /> Interactive example</span>
        <button type="button" className="flex min-h-10 items-center gap-1.5 px-2 text-muted-foreground hover:text-foreground" onClick={() => setValues(defaults)}><RotateCcw size={13} /> Reset</button>
      </div>
      <h2 className="mt-1 text-xl font-bold tracking-tight">{lab.title}</h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{lab.setup}</p>
      {id === "covered" && (
        <div className="mt-4">
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs">
            <span className="flex items-center gap-2"><span className="w-5 border-t-2 border-dashed border-current" /> Shares only</span>
            <span className="flex items-center gap-2 text-teal-800 dark:text-teal-300"><span className="w-5 border-t-2 border-current" /> Covered call</span>
          </div>
          <Payoff price={values[0]} />
        </div>
      )}
      {lab.controls.map(([label, min, max, step, , format], index) => (
        <label key={label} className="mt-4 block text-sm font-medium">
          <span className="flex items-center justify-between gap-3">{label}<span className="font-mono">{format(values[index])}</span></span>
          <input type="range" min={min} max={max} step={step} value={values[index]} aria-label={label}
            aria-valuetext={format(values[index])}
            onChange={(event) => {
              const next = event.target.valueAsNumber;
              setValues(values.map((current, i) => i === index ? next : current));
            }}
            className="block h-10 w-full cursor-pointer accent-teal-700 dark:accent-teal-300" />
        </label>
      ))}
      <dl aria-live="polite" aria-atomic="true" className="mt-2 grid gap-2 rounded-md bg-muted p-3 sm:grid-cols-3">
        {Object.entries(results).map(([label, value]) => (
          <div className="flex items-baseline justify-between gap-2 sm:block" key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="font-mono text-base font-semibold sm:mt-1">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm leading-6">{lab.prompt}</p>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">Hypothetical · 100 shares per contract · No fees, taxes, dividends or early assignment.{lab.model && " European Black–Scholes at zero rates. Model values may differ from actual fills."}</p>
    </section>
  );
}
