import { hypothetical } from "@/lib/scenarios/hypothetical";

export const longCallModel = hypothetical(
  "long-call",
  "Would you sell the call after the jump?",
  [
    { side: "long", type: "call", strike: 105, qty: 1 },
  ],
  [
    {
      spot: 100, ivPercent: 32,
      title: "Give the rally a deadline",
      narrative: "I’m looking for a move through $105 in four weeks. The call costs $166 in this model. If the stock only gets to $105 by expiry, I lose all of it.",
      question: "How far past $105 does your target go?",
    },
    {
      spot: 108, ivPercent: 30,
      title: "The call is already in the money",
      narrative: "At $108, the call has $3 of intrinsic value and $1.79 of time value. Selling it now would give up further upside. Exercising it would give up the time value too.",
      question: "Would you pay $4.79 for this call today?",
    },
    {
      spot: 111, ivPercent: 26,
      title: "Only a dime of time value",
      narrative: "The stock is at $111 and the model puts the call at $6.10. A retreat to $107 at expiry would leave $2. I have much more riding on the stock now than the $166 I started with.",
      question: "How much of the $444 open gain would you risk?",
    },
    {
      spot: 106, ivPercent: 0,
      title: "Above the strike, below break-even",
      narrative: "At $106 the call pays $100 against a $166 debit. Exercising would mean buying 100 shares at $105. I’d check the cash required before leaving the call open.",
      question: "Did owning the shares feature in the original plan?",
    },
  ],
  "A call can finish in the money and still lose money. The $1.66 premium pushed the expiration break-even to $106.66.",
);
