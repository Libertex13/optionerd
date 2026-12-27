import { hypothetical } from "@/lib/scenarios/hypothetical";

export const coveredCallModel = hypothetical(
  "covered-call",
  "How much would you pay to keep the shares?",
  [
    { side: "short", type: "call", strike: 105, qty: 1 },
  ],
  [
    {
      spot: 100, ivPercent: 28,
      title: "Name your sale price",
      narrative: "I buy 100 shares at $100 and write one $105 call for a modeled $128. I’m willing to sell the shares at $105. The premium cushions just $1.28 of a decline per share.",
      question: "Would you still agree to sell at $105 after a big rally?",
    },
    {
      spot: 109, ivPercent: 32,
      title: "Check the whole position",
      narrative: "The call shows a $438 loss, but the shares are up $900. Buying back the call at its model value would cost $566 and remove the cap. I’d need a reason to own the stock outright at $109.",
      question: "Do you want more upside enough to pay for it again?",
    },
    {
      spot: 113, ivPercent: 28,
      title: "Five dollars left under the cap",
      narrative: "At $113, the combined gain is $623. The most this package can earn at expiry is $628. Rolling out would extend my obligation to sell and set a new price for the shares.",
      question: "Would you take another month of stock risk for the roll credit?",
    },
    {
      spot: 111, ivPercent: 0,
      title: "Compare assignment with holding stock",
      narrative: "At $111, assignment at $105 means $500 of stock profit plus $128 of premium. The shares alone would have gained $1,100. That $472 difference is the upside I sold away.",
      question: "Was $105 an acceptable exit when you wrote the call?",
    },
  ],
  "The covered call gained $628. Repurchasing the call just because it showed a loss would have changed the stock exposure at the very moment it was most expensive to do so.",
);
