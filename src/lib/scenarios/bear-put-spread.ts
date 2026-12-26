import type { ScenarioConfig } from "./types";

export const bearPutSpreadScenarios: ScenarioConfig[] = [
  {
    id: "duol-bear-break",
    strategySlug: "bear-put-spread",
    title: "A put spread approaches its limit",
    subtitle: "DUOL falls through both strikes with a week still to go.",
    ticker: "DUOL",
    from: "2025-10-17",
    to: "2025-11-14",
    contextFrom: "2025-04-01",
    contextTo: "2026-02-28",
    legs: [
      { side: "long", type: "put", strike: 250, expiry: "2025-11-21", qty: 1 },
      { side: "short", type: "put", strike: 200, expiry: "2025-11-21", qty: 1 },
    ],
    decisions: [
      {
        date: "2025-10-17",
        kind: "entry",
        title: "Buy the November $250/$200 puts as a spread",
        summary: "Buy the November $250/$200 puts as a spread",
        shortLabel: "Entry",
        pivotal: true,
        narrative: "DUOL closes at $324.02. Both strikes are well below the stock. The spread costs $5.68 and needs a large decline to have value at expiration.",
      },
      {
        date: "2025-11-05",
        kind: "event",
        title: "The stock is still above $250",
        summary: "The stock is still above $250",
        shortLabel: "Day 19",
        pivotal: true,
        narrative: "DUOL closes at $260.02, and the spread is already marked at $16.48. Time remaining makes the puts valuable even before either has intrinsic value.",
      },
      {
        date: "2025-11-14",
        kind: "exit",
        title: "One week before expiration",
        summary: "One week before expiration",
        shortLabel: "Exit",
        pivotal: true,
        narrative: "With DUOL at $185.07, both puts are in the money. The spread is marked at $47.81 against a $50 maximum expiration value. How much more could holding it earn?",
      },
    ],
    retrospective: {
      verdict: "The example ends before expiration with the spread near its cap.",
      lessons: ["Distinguish the gain available at current marks from the maximum payoff at expiry."],
    },
  },
];
