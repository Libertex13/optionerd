import { hypothetical } from "@/lib/scenarios/hypothetical";

export const shortStrangleModel = hypothetical(
  "short-strangle",
  "Can you afford the stock if the put is assigned?",
  [
    { side: "short", type: "call", strike: 105, qty: 1 },
    { side: "short", type: "put", strike: 95, qty: 1 },
  ],
  [
    {
      spot: 100, ivPercent: 28,
      title: "Check the obligation before the credit",
      narrative: "I’m selling the $95 put and $105 call for a combined $243. Put assignment means buying 100 shares for $9,500. On the other side, the uncovered call has no ceiling on losses.",
      question: "Can the account carry the shares and still support the short call?",
    },
    {
      spot: 96, ivPercent: 40,
      title: "Inside the strikes and already down",
      narrative: "At $96 the put is still out of the money. With IV raised to 40%, the two options now mark at $409. Closing the call would remove upside risk but leave the full put obligation.",
      question: "Which risk would you be trying to reduce?",
    },
    {
      spot: 88, ivPercent: 58,
      title: "One week to fund the put",
      narrative: "At $88 the put has $700 of intrinsic value. The call is down to $4 for the contract. Rolling the put into another month would keep capital committed and leave the current loss to account for.",
      question: "Would you choose to own 100 shares here if you had no position?",
    },
    {
      spot: 93, ivPercent: 0,
      title: "Below the put, above break-even",
      narrative: "At $93, assignment at $95 leaves a $200 stock loss against $243 of premium. That $43 net gain assumes the shares are valued at $93. Keeping them adds fresh downside risk.",
      question: "What would you do with the shares on the next trading day?",
    },
  ],
  "The $43 finish hides a $528 model loss a week earlier. The credit did little to reduce the cash needed for assignment.",
);
