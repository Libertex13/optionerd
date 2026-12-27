import { hypothetical } from "@/lib/scenarios/hypothetical";

export const ironButterflyModel = hypothetical(
  "iron-butterfly",
  "How close to $100 is close enough?",
  [
    { side: "short", type: "call", strike: 100, qty: 1 },
    { side: "short", type: "put", strike: 100, qty: 1 },
    { side: "long", type: "call", strike: 105, qty: 1 },
    { side: "long", type: "put", strike: 95, qty: 1 },
  ],
  [
    {
      spot: 100, ivPercent: 26,
      title: "Sell the center and buy both wings",
      narrative: "The short $100 call and put bring in $574 in the model. The two wings cost $207, leaving $367 of credit. Beyond either $5 wing the expiration loss is $133.",
      question: "Is the possible loss small enough to leave the wings intact?",
    },
    {
      spot: 104, ivPercent: 30,
      title: "One dollar from the upper wing",
      narrative: "At $104 the fly would lose $33 at expiry, but the current model loss is $14. There are still three weeks for the stock to move back toward $100 or beyond $105.",
      question: "Would you close all four legs while the loss is small?",
    },
    {
      spot: 100, ivPercent: 24,
      title: "Back at the target with a week left",
      narrative: "The stock is at $100, yet the two short options still total $266. After allowing for the wings, the fly costs a modeled $246 to close. Holding for the full credit requires finishing right here.",
      question: "How much of the $121 gain would you risk for that precise finish?",
    },
    {
      spot: 103, ivPercent: 0,
      title: "Three dollars off center",
      narrative: "The $100 call pays its owner $300. The other three legs expire worthless. That leaves me $67 of credit and possible assignment on the short call.",
      question: "Would you want to carry short shares after expiration?",
    },
  ],
  "The wings limited the damage on a large move. The final three dollars away from the center still consumed $300 of the credit.",
);
