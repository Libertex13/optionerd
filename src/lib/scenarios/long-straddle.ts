import { hypothetical } from "@/lib/scenarios/hypothetical";

export const longStraddleModel = hypothetical(
  "long-straddle",
  "How big a move are you buying?",
  [
    { side: "long", type: "call", strike: 100, qty: 1 },
    { side: "long", type: "put", strike: 100, qty: 1 },
  ],
  [
    {
      spot: 100, ivPercent: 55,
      title: "Put a price on the announcement",
      narrative: "I expect news next week. With assumed IV at 55%, the $100 call and put cost $6.07 each. That’s $12.14 to recover if I hold both to expiry.",
      question: "Do you expect one jump or several weeks of movement?",
    },
    {
      spot: 106, ivPercent: 24,
      title: "A six-dollar jump still hurts",
      narrative: "The news is out. I’ve cut the IV assumption to 24%. The call gains $41, but the put loses $559. The gap helps less than the fall in time value hurts.",
      question: "Would you still buy both sides after the news?",
    },
    {
      spot: 109, ivPercent: 23,
      title: "The call carries nearly all the value",
      narrative: "With the stock at $109, the model rounds the put to zero. Keeping the trade now leaves me exposed to a pullback, even though I started with no strong directional view.",
      question: "Would you pay $900 for a week of this upside exposure?",
    },
    {
      spot: 104, ivPercent: 0,
      title: "Only four dollars survive",
      narrative: "The call pays $400 and the put expires worthless. The $1,214 entry debit leaves an $814 loss. The stock moved up, but I paid for a much wider range.",
      question: "Was the announcement alone enough reason to own both legs?",
    },
  ],
  "Reprice each leg after the event. In this example the losing put gave up far more premium than the winning call gained.",
);
