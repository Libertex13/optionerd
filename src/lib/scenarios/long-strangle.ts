import { hypothetical } from "@/lib/scenarios/hypothetical";
import type { ScenarioConfig } from "@/lib/scenarios/types";

export const longStrangleHistory: ScenarioConfig = {
  id: "spy-liberation-day",
  strategySlug: "long-strangle",
  title: "When does a volatility trade become a bearish bet?",
  ticker: "SPY",
  from: "2025-04-01",
  to: "2025-04-17",
  contextFrom: "2025-01-02",
  legs: [
    { side: "long", type: "call", strike: 575, expiry: "2025-04-17", qty: 1 },
    { side: "long", type: "put", strike: 540, expiry: "2025-04-17", qty: 1 },
  ],
  decisions: [
    {
      date: "2025-04-01",
      title: "Pay for two ways out",
      narrative: "I’m spending $3.49 on the $575 call and $3.34 on the $540 put. At expiry, the winning side has to cover the full $6.83 before I make a dollar.",
      question: "Would you need a second move if SPY only reached one strike?",
    },
    {
      date: "2025-04-03",
      title: "The put carries the position",
      narrative: "The put closes at $12.50 with only $3.30 of intrinsic value. A lot of the gain depends on what buyers will still pay for time. Selling the put alone would leave an upside bet.",
      question: "Would you sell both options or keep the call for a bounce?",
    },
    {
      date: "2025-04-07",
      title: "Reprice the downside bet",
      narrative: "The put accounts for $34.63 of the $34.89 combined mark. At this point I’m mostly betting on more downside. The $0.26 call offers little help on a rebound toward $540.",
      question: "Would you buy that put today at the same mark?",
    },
    {
      date: "2025-04-09",
      title: "Back between the strikes",
      narrative: "Both legs are out of the money again. Their marks still total $10.82. If SPY stays at $548.62 for eight more days, all of that value disappears.",
      question: "Is there another move you’re prepared to pay for?",
    },
    {
      date: "2025-04-17",
      title: "Measure the put’s payoff",
      narrative: "The $540 put finishes $13.59 in the money. Deducting both premiums leaves $6.76 per share. The last trades give a different result because the put closed at $13.12 and the call at a penny.",
      question: "How did the rebound change the risk you were taking?",
    },
  ],
  takeaway: "Once the put dominated the position, holding both options meant carrying a large bearish exposure. The rebound cut the combined mark from $34.89 to $10.82.",
};

export const longStrangleModel = hypothetical(
  "long-strangle",
  "Will a move to either strike pay enough?",
  [
    { side: "long", type: "call", strike: 105, qty: 1 },
    { side: "long", type: "put", strike: 95, qty: 1 },
  ],
  [
    {
      spot: 100, ivPercent: 30,
      title: "Buy a wider range",
      narrative: "The $105 call and $95 put cost $280 together. At expiry I need a finish beyond $107.80 or below $92.20 to earn more than I spent.",
      question: "What would make that range too expensive?",
    },
    {
      spot: 94, ivPercent: 35,
      title: "The put pays for both legs on paper",
      narrative: "At $94 the put marks at $369, but only $100 is intrinsic. Selling it would leave the $105 call as a small rebound bet.",
      question: "Would you keep that call or close the package?",
    },
    {
      spot: 99, ivPercent: 27,
      title: "Both sides lose their value fast",
      narrative: "The stock is back at $99. With a week left, the pair is down to $34. A dollar of movement in either direction would still leave both legs out of the money.",
      question: "Would you spend another $34 for the same strikes?",
    },
    {
      spot: 106, ivPercent: 0,
      title: "A late rally clears one strike",
      narrative: "At $106 the call pays $100. The put expires worthless. The rally came up $180 short of recovering the original cost.",
      question: "Was a move through the strike enough for your exit plan?",
    },
  ],
  "The stock traded beyond both strikes at different times. Only the final price determined the payoff on the unchanged position.",
);
