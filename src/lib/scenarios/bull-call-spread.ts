import { hypothetical } from "@/lib/scenarios/hypothetical";
import type { ScenarioConfig } from "@/lib/scenarios/types";

export const bullCallSpreadHistory: ScenarioConfig = {
  id: "nvda-too-fast",
  strategySlug: "bull-call-spread",
  title: "How much of the rally would you keep?",
  ticker: "NVDA",
  from: "2025-05-15",
  to: "2025-09-19",
  contextFrom: "2025-02-03",
  legs: [
    { side: "long", type: "call", strike: 150, expiry: "2025-09-19", qty: 1 },
    { side: "short", type: "call", strike: 180, expiry: "2025-09-19", qty: 1 },
  ],
  decisions: [
    {
      date: "2025-05-15",
      title: "Set a price for the upside",
      narrative: "I like NVDA for a move toward $180. Selling that call offsets $3.35 of the $9.55 long call. I’m giving up every dollar above $180 at expiry to bring the debit down to $620.",
      question: "Would you pay another $335 to keep the upside open?",
    },
    {
      date: "2025-07-18",
      title: "The short call is down $520",
      narrative: "The $150 call has gained $1,766. The short call has moved against me, just as I’d expect in a rally. Buying it back alone would leave me long a much more expensive directional bet.",
      question: "Would you close both calls or keep the spread intact?",
    },
    {
      date: "2025-08-22",
      title: "Two dollars from the cap",
      narrative: "At $177.99, the spread marks at $21.80. Another $8.20 separates it from the full $30 expiration value. A retreat to $160 at expiry would leave just $10 of value.",
      question: "Is the extra $820 worth risking the $1,560 gain?",
    },
    {
      date: "2025-09-19",
      title: "Reconcile the two closing prices",
      narrative: "At $176.67 the long call pays $26.67 and the short expires worthless. The two last trades imply $26.74 together. I’d use intrinsic value to check the payoff on a position held through expiry.",
      question: "Which figure would you use to review a pre-expiry exit?",
    },
  ],
  takeaway: "The short call capped the payoff and cut the entry cost. Near $180, the question was how much of the open gain to risk while waiting for that call to lose time value.",
};

export const bullCallSpreadModel = hypothetical(
  "bull-call-spread",
  "What’s left after a fast rally?",
  [
    { side: "long", type: "call", strike: 100, qty: 1 },
    { side: "short", type: "call", strike: 110, qty: 1 },
  ],
  [
    {
      spot: 100, ivPercent: 30,
      title: "Trade away the upside above $110",
      narrative: "I’m buying the $100 call and selling the $110 call. The $277 debit leaves $723 of potential profit if both calls finish in the money.",
      question: "Would you give up a larger rally to save $54 today?",
    },
    {
      spot: 113, ivPercent: 34,
      title: "Above both strikes in a week",
      narrative: "At $113, the spread marks at $7.93. There’s still $2.07 to the full width because the short call carries more time value than the long call.",
      question: "Would you risk the $516 gain for another $207?",
    },
    {
      spot: 109, ivPercent: 27,
      title: "Back below the cap",
      narrative: "The stock has slipped $4, yet the spread has lost only $10 since the last check. Both calls lost value and the short one absorbed much of the move.",
      question: "How much protection does the $1.18 short call still offer?",
    },
    {
      spot: 104, ivPercent: 0,
      title: "Only the long call pays",
      narrative: "At $104 the spread pays $400. After the debit I’m up $123, well below the $516 gain the model showed three weeks ago.",
      question: "When did waiting for the cap stop fitting your plan?",
    },
  ],
  "The spread never needed a full $10 payoff to be profitable. Waiting for the last $207 exposed a much larger gain to a reversal.",
);
