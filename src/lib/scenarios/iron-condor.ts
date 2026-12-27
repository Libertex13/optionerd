import { hypothetical } from "@/lib/scenarios/hypothetical";
import type { ScenarioConfig } from "@/lib/scenarios/types";

export const ironCondorHistory: ScenarioConfig = {
  id: "spy-oct-nov-2025",
  strategySlug: "iron-condor",
  title: "Would you move the untested side?",
  ticker: "SPY",
  from: "2025-10-15",
  to: "2025-11-21",
  contextFrom: "2025-08-01",
  legs: [
    { side: "short", type: "call", strike: 690, expiry: "2025-11-21", qty: 1 },
    { side: "long", type: "call", strike: 700, expiry: "2025-11-21", qty: 1 },
    { side: "short", type: "put", strike: 640, expiry: "2025-11-21", qty: 1 },
    { side: "long", type: "put", strike: 630, expiry: "2025-11-21", qty: 1 },
  ],
  decisions: [
    {
      date: "2025-10-15",
      title: "Budget for a break on either side",
      narrative: "I’m selling two $10 spreads. The calls contribute $2.10 and the puts $1.41. Only one side can finish fully in the money, so the $351 credit leaves $649 of expiration risk.",
      question: "Which short strike would make you reconsider the range?",
    },
    {
      date: "2025-10-29",
      title: "The call is $2.61 away",
      narrative: "The calls mark at $4.35 against a $2.10 entry credit. The puts have earned $94, leaving me down $131 overall. Moving the puts up could bring in cash, but a reversal would hit them sooner.",
      question: "Would you narrow the range or close the threatened side?",
    },
    {
      date: "2025-11-10",
      title: "Price all four legs again",
      narrative: "The call spread is down to $2.44 and the puts mark at $0.18. Against the original credit that’s an $89 gain. Closing only the calls would leave me short the $640/$630 put spread.",
      question: "Is $18 enough reason to keep the puts open?",
    },
    {
      date: "2025-11-21",
      title: "Between the short strikes",
      narrative: "SPY ends at $659.03. All four last trades were a penny and all four options have zero intrinsic value. The original put spread had $19.03 of room above its short strike at the close.",
      question: "How much of that room would a roll have given up?",
    },
  ],
  takeaway: "Rolling the puts higher would have exchanged downside room for another credit. The original range still mattered when SPY turned lower.",
};

export const ironCondorModel = hypothetical(
  "iron-condor",
  "Should you move the quiet side?",
  [
    { side: "short", type: "call", strike: 105, qty: 1 },
    { side: "long", type: "call", strike: 110, qty: 1 },
    { side: "short", type: "put", strike: 95, qty: 1 },
    { side: "long", type: "put", strike: 90, qty: 1 },
  ],
  [
    {
      spot: 100, ivPercent: 28,
      title: "Sell a range with $5 wings",
      narrative: "I collect a modeled $85 on each side. That leaves $330 at risk beyond either wing at expiry.",
      question: "How much room do you want between the stock and each short strike?",
    },
    {
      spot: 104, ivPercent: 32,
      title: "The call comes under pressure",
      narrative: "At $104 the calls mark at $161 and the puts at $36. Rolling the puts higher might raise more premium, but it would shorten the distance to trouble on a reversal.",
      question: "Would you move the $95 put closer to the stock?",
    },
    {
      spot: 96, ivPercent: 34,
      title: "Now the put is the concern",
      narrative: "At $96 there’s just a dollar to the original short put. The call spread is down to $5 in the model. Moving the put up earlier would have left less room for this drop.",
      question: "Would you retire the calls for $5?",
    },
    {
      spot: 99, ivPercent: 0,
      title: "Back between the short strikes",
      narrative: "At $99 all four options expire worthless. The $170 gain assumes the original strikes stayed in place.",
      question: "Which adjustment would have changed your exposure the most?",
    },
  ],
  "Each untested spread became the threatened side in turn. Moving the strikes inward would have made that reversal harder to manage.",
);
