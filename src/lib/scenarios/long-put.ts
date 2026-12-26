import type { ScenarioConfig } from "./types";

export const longPutScenarios: ScenarioConfig[] = [
  {
    id: "tsla-q1-breakdown",
    strategySlug: "long-put",
    title: "A bearish thesis faces an early rally",
    subtitle: "TSLA moves against the put before falling sharply.",
    ticker: "TSLA",
    from: "2025-01-02",
    to: "2025-03-21",
    contextFrom: "2024-10-01",
    contextTo: "2025-05-01",
    legs: [
      { side: "long", type: "put", strike: 380, expiry: "2025-03-21", qty: 1 },
    ],
    decisions: [
      {
        date: "2025-01-02",
        kind: "entry",
        title: "Buy the March $380 put",
        summary: "Buy the March $380 put",
        shortLabel: "Entry",
        pivotal: true,
        narrative: "The put closes at $40.97 with TSLA at $379.28. Most of the premium is time value.",
      },
      {
        date: "2025-01-17",
        kind: "event",
        title: "The put loses nearly half its value",
        summary: "The put loses nearly half its value",
        shortLabel: "Day 15",
        pivotal: true,
        narrative: "TSLA rallies to $426.50. At $21.30, the put has fallen sharply. What evidence would invalidate the bearish thesis, and how much capital was allocated to that possibility?",
      },
      {
        date: "2025-02-25",
        kind: "event",
        title: "The direction reverses",
        summary: "The direction reverses",
        shortLabel: "Day 54",
        pivotal: true,
        narrative: "TSLA closes at $302.80 and the put at $77.98. Much of the contract value now comes from the gap between the stock and the strike.",
      },
      {
        date: "2025-03-21",
        kind: "exit",
        title: "Deep in the money",
        summary: "Deep in the money",
        shortLabel: "Exit",
        pivotal: true,
        narrative: "TSLA closes at $248.71. The put has $131.29 of intrinsic value per share at expiration. The last option trade was slightly higher.",
      },
    ],
    retrospective: {
      verdict: "The put recovered after a substantial drawdown.",
      lessons: ["A profitable ending tells you little about how much risk was tolerable along the way."],
    },
  },
];
