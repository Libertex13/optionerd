import { hypothetical } from "@/lib/scenarios/hypothetical";
import type { ScenarioConfig } from "@/lib/scenarios/types";

export const bearPutSpreadHistory: ScenarioConfig = {
  id: "duol-bear-break",
  strategySlug: "bear-put-spread",
  title: "What’s left in a nearly full spread?",
  ticker: "DUOL",
  from: "2025-10-17",
  to: "2025-11-14",
  contextFrom: "2025-04-01",
  legs: [
    { side: "long", type: "put", strike: 250, expiry: "2025-11-21", qty: 1 },
    { side: "short", type: "put", strike: 200, expiry: "2025-11-21", qty: 1 },
  ],
  decisions: [
    {
      date: "2025-10-17",
      title: "Bet on a large decline",
      narrative: "With DUOL at $324.02, even a drop to $250 by expiry would lose the entire $568 debit. Selling the $200 put saves $139 and caps the payoff below that strike.",
      question: "How far does DUOL need to fall for this trade to fit your target?",
    },
    {
      date: "2025-11-05",
      title: "Both puts are still out of the money",
      narrative: "DUOL is at $260.02. The spread marks at $16.48, all time value. I could look for an exit while that value is there. If DUOL stalls here until expiry, both puts go to zero.",
      question: "Would you keep the $1,080 open gain exposed to a stall?",
    },
    {
      date: "2025-11-14",
      title: "One week left for $219",
      narrative: "At $185.07, both puts are in the money. The $47.81 spread mark leaves $2.19 to the $50 cap. A rebound to $220 at expiry would shrink the spread to $30.",
      question: "What price would you ask for the pair today?",
    },
  ],
  takeaway: "The replay ends seven days early. The $4,213 gain is based on separate closing trades. A real exit would depend on the price available for the spread.",
};

export const bearPutSpreadModel = hypothetical(
  "bear-put-spread",
  "When would you take the downside gain?",
  [
    { side: "long", type: "put", strike: 100, qty: 1 },
    { side: "short", type: "put", strike: 90, qty: 1 },
  ],
  [
    {
      spot: 100, ivPercent: 32,
      title: "Buy a move toward $90",
      narrative: "Selling the $90 put cuts the $100 put’s cost by $48. I’m risking $305, and a crash below $90 won’t earn me another dollar at expiry.",
      question: "Would you sell that protection if you expected a crash?",
    },
    {
      spot: 95, ivPercent: 38,
      title: "Halfway to the short put",
      narrative: "At $95 the long put is up $306 and the short put is down $96. Closing only the winner would leave an uncovered short put.",
      question: "Would you want to buy shares at $90 if the decline continued?",
    },
    {
      spot: 89, ivPercent: 32,
      title: "Through both strikes",
      narrative: "The modeled spread is worth $888. There’s only $112 left to the cap, and a bounce to $95 at expiry would cut the payout to $500.",
      question: "Would you wait another week for that $112?",
    },
    {
      spot: 93, ivPercent: 0,
      title: "The hedge expires worthless",
      narrative: "At $93 the long put pays $700 and I owe nothing on the short put. The original debit brings the gain down to $395.",
      question: "How much did the bounce cost relative to the prior mark?",
    },
  ],
  "The short put cut the entry bill, but below $90 it also removed the benefit of a deeper fall at expiry.",
);
