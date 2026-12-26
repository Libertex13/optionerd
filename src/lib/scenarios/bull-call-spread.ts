import type { ScenarioConfig } from "./types";

export const bullCallSpreadScenarios: ScenarioConfig[] = [
  {
    id: "nvda-too-fast",
    strategySlug: "bull-call-spread",
    title: "A rally that stops short of the cap",
    subtitle: "NVDA climbed toward the short strike. How much more was there to gain?",
    ticker: "NVDA",
    from: "2025-05-15",
    to: "2025-09-19",
    contextFrom: "2025-02-03",
    contextTo: "2025-10-17",
    legs: [
      { side: "long", type: "call", strike: 150, expiry: "2025-09-19", qty: 1 },
      {
        side: "short",
        type: "call",
        strike: 180,
        expiry: "2025-09-19",
        qty: 1,
      },
    ],
    decisions: [
      {
        date: "2025-05-15",
        kind: "entry",
        title: "Open the September spread",
        summary: "Open the September spread",
        shortLabel: "Entry",
        pivotal: true,
        narrative: "The $150 call costs $9.55 and the $180 call offsets $3.35. That leaves a $6.20 debit for a spread that can be worth at most $30 at expiration.",
      },
      {
        date: "2025-07-18",
        kind: "event",
        title: "Both calls gain value",
        summary: "Both calls gain value",
        shortLabel: "Day 64",
        pivotal: true,
        narrative: "NVDA closes at $172.41. The long call has gained $17.66, but the short call now costs $8.55 to buy back. Look at the spread as a whole before deciding how much of the gain to protect.",
      },
      {
        date: "2025-08-22",
        kind: "decay",
        title: "One month left",
        summary: "One month left",
        shortLabel: "Day 99",
        pivotal: true,
        narrative: "At $177.99 the stock is close to the short strike. The spread is marked at $21.80. How much of that value would you be willing to risk for the remaining upside?",
      },
      {
        date: "2025-09-19",
        kind: "exit",
        title: "Below the short strike",
        summary: "Below the short strike",
        shortLabel: "Exit",
        pivotal: true,
        narrative: "NVDA closes at $176.67. The expiration payoff is $26.67 per share before the debit. The two options last traded at different prices from their final intrinsic values, so the closing marks differ slightly from that payoff.",
      },
    ],
    retrospective: {
      verdict: "The spread gained value but never earned the full width.",
      lessons: ["Compare the remaining potential gain with how much profit a reversal could erase."],
    },
  },
];
