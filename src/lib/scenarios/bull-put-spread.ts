import type { ScenarioConfig } from "./types";

export const bullPutSpreadScenarios: ScenarioConfig[] = [
  {
    id: "nvda-deepseek-iv-crush",
    strategySlug: "bull-put-spread",
    title: "Selling a spread after a sharp drop",
    subtitle: "A recovery changes how much premium remains at risk.",
    ticker: "NVDA",
    from: "2025-01-27",
    to: "2025-02-21",
    contextFrom: "2024-10-01",
    contextTo: "2025-04-01",
    legs: [
      { side: "short", type: "put", strike: 115, expiry: "2025-02-21", qty: 1 },
      { side: "long", type: "put", strike: 105, expiry: "2025-02-21", qty: 1 },
    ],
    decisions: [
      {
        date: "2025-01-27",
        kind: "entry",
        title: "Sell the $115/$105 put spread",
        summary: "Sell the $115/$105 put spread",
        shortLabel: "Entry",
        pivotal: true,
        narrative: "At the closing marks, the short put brings in $5.95 and the long put costs $2.81. The $3.14 credit leaves $6.86 of downside per share at expiration.",
      },
      {
        date: "2025-02-03",
        kind: "event",
        title: "The short strike gets close",
        summary: "The short strike gets close",
        shortLabel: "Day 7",
        pivotal: true,
        narrative: "NVDA closes at $116.66. The spread costs $3.35 at the closing marks, slightly more than the opening credit. Would the same thesis still justify this position today?",
      },
      {
        date: "2025-02-13",
        kind: "decay",
        title: "Seven cents left",
        summary: "Seven cents left",
        shortLabel: "Day 17",
        pivotal: true,
        narrative: "The puts close at $0.14 and $0.07. Their difference leaves just $7 per spread to earn before costs. The short put still exposes the position to a sudden drop.",
      },
      {
        date: "2025-02-21",
        kind: "exit",
        title: "Both puts expire out of the money",
        summary: "Both puts expire out of the money",
        shortLabel: "Exit",
        pivotal: true,
        narrative: "At $134.43, NVDA finishes above both strikes. The spread has no intrinsic value and retains the original credit.",
      },
    ],
    retrospective: {
      verdict: "Most of the gain was already there eight days before expiration.",
      lessons: ["Compare the remaining premium with the downside you still carry."],
    },
  },
];
