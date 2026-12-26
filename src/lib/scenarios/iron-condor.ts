import type { ScenarioConfig } from "./types";

export const ironCondorScenarios: ScenarioConfig[] = [
  {
    id: "spy-oct-nov-2025",
    strategySlug: "iron-condor",
    title: "When one wing comes under pressure",
    subtitle: "SPY rises toward the short call before moving back inside the range.",
    ticker: "SPY",
    from: "2025-10-15",
    to: "2025-11-21",
    contextFrom: "2025-08-01",
    contextTo: "2025-12-31",
    legs: [
      { side: "short", type: "call", strike: 690, expiry: "2025-11-21", qty: 1 },
      { side: "long", type: "call", strike: 700, expiry: "2025-11-21", qty: 1 },
      { side: "short", type: "put", strike: 640, expiry: "2025-11-21", qty: 1 },
      { side: "long", type: "put", strike: 630, expiry: "2025-11-21", qty: 1 },
    ],
    decisions: [
      {
        date: "2025-10-15",
        kind: "entry",
        title: "Collect premium on both sides",
        summary: "Collect premium on both sides",
        shortLabel: "Entry",
        pivotal: true,
        narrative: "The $690/$700 calls contribute $2.10 and the $640/$630 puts add $1.41. The resulting credit is $3.51 on wings that are each $10 wide.",
      },
      {
        date: "2025-10-29",
        kind: "event",
        title: "Near the upper boundary",
        summary: "Near the upper boundary",
        shortLabel: "Day 14",
        pivotal: true,
        narrative: "SPY closes at $687.39. The call spread now costs $4.35 at the closing marks. Gains on the put side only partially offset that move.",
      },
      {
        date: "2025-11-10",
        kind: "decay",
        title: "Back inside the range",
        summary: "Back inside the range",
        shortLabel: "Day 26",
        pivotal: true,
        narrative: "SPY closes at $681.44. The four closing prices imply a $2.62 debit to close. That leaves $0.89 of the original credit as a gain before trading costs.",
      },
      {
        date: "2025-11-21",
        kind: "exit",
        title: "Inside both short strikes",
        summary: "Inside both short strikes",
        shortLabel: "Exit",
        pivotal: true,
        narrative: "SPY finishes at $659.03. All four options expire out of the money. The earlier drawdown disappears, though a different closing price could have changed the outcome.",
      },
    ],
    retrospective: {
      verdict: "The condor kept the credit after a test of the call side.",
      lessons: ["Track both wings together. A profitable put spread can coexist with a losing condor."],
    },
  },
];
