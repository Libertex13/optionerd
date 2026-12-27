import { hypothetical } from "@/lib/scenarios/hypothetical";

export const bearCallSpreadModel = hypothetical(
  "bear-call-spread",
  "How much room does the hedge buy?",
  [
    { side: "short", type: "call", strike: 105, qty: 1 },
    { side: "long", type: "call", strike: 110, qty: 1 },
  ],
  [
    {
      spot: 100, ivPercent: 30,
      title: "Sell a ceiling at $105",
      narrative: "I collect a modeled $93 for the $105/$110 call spread. The $110 call costs $54, but it limits my expiration loss to $407 if the stock runs away.",
      question: "Would $93 justify that exposure through a gap?",
    },
    {
      spot: 107, ivPercent: 38,
      title: "Through the short strike",
      narrative: "At $107, buying the short call back at its model value alone would cost $494. The $110 call is worth $262, so closing the pair would cost $232. I’d price the package first.",
      question: "Would you close for a $139 loss or keep the hedge in place?",
    },
    {
      spot: 104, ivPercent: 28,
      title: "Back below $105",
      narrative: "The spread is back to $1.03, just $10 worse than entry. One week remains. I have a chance to reconsider the original ceiling without paying much for the change of mind.",
      question: "Would you sell this same spread for $103 today?",
    },
    {
      spot: 108, ivPercent: 0,
      title: "Between the strikes",
      narrative: "The short call finishes $3 in the money and the hedge expires worthless. After the credit, that’s a $207 loss. Assignment could leave me short 100 shares if I carry the spread through expiry.",
      question: "How would you handle the shares if only the short leg were assigned?",
    },
  ],
  "The long call limited the loss above $110. Between the strikes, each extra dollar of stock price still cost $100 at expiration.",
);
