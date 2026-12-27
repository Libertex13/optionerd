import { hypothetical } from "@/lib/scenarios/hypothetical";
import type { ScenarioConfig } from "@/lib/scenarios/types";

export const callButterflyHistory: ScenarioConfig = {
  id: "nvda-earnings-landing",
  strategySlug: "call-butterfly",
  title: "What if the stock hits your target a day early?",
  ticker: "NVDA",
  from: "2025-05-27",
  to: "2025-06-06",
  contextFrom: "2025-03-01",
  legs: [
    { side: "long", type: "call", strike: 135, expiry: "2025-06-06", qty: 1 },
    { side: "short", type: "call", strike: 140, expiry: "2025-06-06", qty: 1 },
    { side: "short", type: "call", strike: 140, expiry: "2025-06-06", qty: 1 },
    { side: "long", type: "call", strike: 145, expiry: "2025-06-06", qty: 1 },
  ],
  decisions: [
    {
      date: "2025-05-27",
      title: "Buy a narrow landing zone",
      narrative: "I’m buying the $135 and $145 calls and selling two $140 calls. The package marks at $0.68. A big rally through $145 by expiry would cost me the same $68 as a drop below $135.",
      question: "Why pick $140 as a destination instead of a minimum target?",
    },
    {
      date: "2025-05-28",
      title: "Below the lower wing",
      narrative: "At $134.81 the entire fly would pay zero if it expired here. With nine days left it still marks at $0.55. Selling the lower call alone would leave two short calls with only one long call above them.",
      question: "Would you close the fly as a unit or give it more time?",
    },
    {
      date: "2025-06-03",
      title: "Through the center",
      narrative: "NVDA is at $141.22. The fly marks at $1.85, but another push higher can hurt. Above $140, every dollar up to $145 cuts a dollar off the expiration payoff.",
      question: "Would you hold if you still expected a rally?",
    },
    {
      date: "2025-06-05",
      title: "One cent from the target",
      narrative: "At $139.99 the fly would pay $4.99 if it expired now. It still has a day left and marks at $2.55. Both short calls can move into the money overnight.",
      question: "Is another night near $140 worth risking the $187 gain?",
    },
    {
      date: "2025-06-06",
      title: "Both short calls finish in the money",
      narrative: "At $141.72, the $135 call pays $6.72. Subtract $1.72 twice for the short calls and the fly pays $3.28 before the debit. The $145 call expires worthless.",
      question: "Did the fly need to finish exactly at $140 to make money?",
    },
  ],
  takeaway: "The stock moved away from the center on the final day, yet the fly gained value. The $5 peak was only available at $140 at expiration.",
};

export const callButterflyModel = hypothetical(
  "call-butterfly",
  "How narrow is your target?",
  [
    { side: "long", type: "call", strike: 95, qty: 1 },
    { side: "short", type: "call", strike: 100, qty: 1 },
    { side: "short", type: "call", strike: 100, qty: 1 },
    { side: "long", type: "call", strike: 105, qty: 1 },
  ],
  [
    {
      spot: 100, ivPercent: 28,
      title: "Buy the $100 landing zone",
      narrative: "I’m paying $125 for a $95/$100/$105 fly. The two short calls fund much of the wings, but the payoff drops away on either side of $100.",
      question: "How confident are you about the price on one particular day?",
    },
    {
      spot: 97, ivPercent: 30,
      title: "Below the center",
      narrative: "At $97 the fly marks at $121. A finish here would pay $200, but there are still three weeks for the stock to fall through the lower wing.",
      question: "Would you keep the position for another move toward $100?",
    },
    {
      spot: 100, ivPercent: 24,
      title: "At the body a week early",
      narrative: "The stock is right at $100 and the fly marks at $254. Each short call still carries $133 of time value. Waiting for that to disappear leaves the trade exposed in both directions.",
      question: "Would you risk the $129 gain to aim for the peak?",
    },
    {
      spot: 106, ivPercent: 0,
      title: "A rally past the upper wing",
      narrative: "At $106 the two long calls pay $1,200 together. The two short calls offset every dollar, leaving the full $125 debit lost.",
      question: "Did a bigger move actually help your original idea?",
    },
  ],
  "With two calls sold at the center, a rally beyond $100 reduced the expiration payout all the way to zero at $105.",
);
