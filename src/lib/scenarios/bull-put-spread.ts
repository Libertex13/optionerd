import { hypothetical } from "@/lib/scenarios/hypothetical";
import type { ScenarioConfig } from "@/lib/scenarios/types";

export const bullPutSpreadHistory: ScenarioConfig = {
  id: "nvda-deepseek-iv-crush",
  strategySlug: "bull-put-spread",
  title: "When would you buy the spread back?",
  ticker: "NVDA",
  from: "2025-01-27",
  to: "2025-02-21",
  contextFrom: "2024-10-01",
  legs: [
    { side: "short", type: "put", strike: 115, expiry: "2025-02-21", qty: 1 },
    { side: "long", type: "put", strike: 105, expiry: "2025-02-21", qty: 1 },
  ],
  decisions: [
    {
      date: "2025-01-27",
      title: "Choose a floor for the risk",
      narrative: "NVDA is at $118.42. I can sell the $115 put and spend $2.81 on the $105 put for protection. The $314 net credit leaves $686 at risk below $105 at expiration.",
      question: "Would you still want the trade if NVDA opened below both strikes?",
    },
    {
      date: "2025-02-03",
      title: "Only $1.66 above the short put",
      narrative: "The short put has fallen $0.60, which helps me. The protective put has lost $0.81, which more than offsets it. I’m down $21 even though the option I sold got cheaper.",
      question: "Would you change the position this close to $115?",
    },
    {
      date: "2025-02-13",
      title: "Check what a close would cost",
      narrative: "The two marks are only $0.07 apart. I’d check the spread offer before counting the $307 gain. Even if I could exit there, keeping the trade open for eight days adds at most $7.",
      question: "How much would you pay to release the collateral today?",
    },
    {
      date: "2025-02-21",
      title: "Both puts finish out of the money",
      narrative: "At $134.43, neither put has intrinsic value. Each last traded for a penny. Their marks cancel here, so the marked gain and expiration result happen to agree.",
      question: "Would the extra $7 have changed your decision a week ago?",
    },
  ],
  takeaway: "At the third stop, a close near the marks would have removed the downside for $7. Waiting kept the whole spread exposed to a gap.",
};

export const bullPutSpreadModel = hypothetical(
  "bull-put-spread",
  "Would you sell the same risk again?",
  [
    { side: "short", type: "put", strike: 95, qty: 1 },
    { side: "long", type: "put", strike: 90, qty: 1 },
  ],
  [
    {
      spot: 100, ivPercent: 32,
      title: "Set the downside limit",
      narrative: "Selling the $95 put brings in $151 in the model. Buying the $90 put leaves $103 net and limits the expiration loss to $397.",
      question: "Could you absorb that loss on a gap below $90?",
    },
    {
      spot: 94, ivPercent: 40,
      title: "The stock slips below $95",
      narrative: "At $94 the put spread marks at $226. Closing would cost $123 more than I collected. Buying back just the short put would turn the hedge into a bearish bet.",
      question: "Do you want to reverse direction or simply reduce risk?",
    },
    {
      spot: 98, ivPercent: 30,
      title: "Half the credit is available",
      narrative: "At $98, a modeled $50 would close the pair. Keeping it open risks a slide back through $95 to earn at most another $50.",
      question: "Would you initiate this position today for $50?",
    },
    {
      spot: 91, ivPercent: 0,
      title: "One strike finishes in the money",
      narrative: "At $91 I owe $400 of intrinsic value on the short put. My $90 put expires worthless. The credit reduces the loss to $297.",
      question: "Are you prepared for assignment on just the short put?",
    },
  ],
  "The last $50 of potential income kept both the gap risk and the assignment obligation alive.",
);
