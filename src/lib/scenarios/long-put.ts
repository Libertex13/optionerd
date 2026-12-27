import { hypothetical } from "@/lib/scenarios/hypothetical";
import type { ScenarioConfig } from "@/lib/scenarios/types";

export const longPutHistory: ScenarioConfig = {
  id: "tsla-q1-breakdown",
  strategySlug: "long-put",
  title: "When would you give up on the put?",
  ticker: "TSLA",
  from: "2025-01-02",
  to: "2025-03-21",
  contextFrom: "2024-10-01",
  legs: [
    { side: "long", type: "put", strike: 380, expiry: "2025-03-21", qty: 1 },
  ],
  decisions: [
    {
      date: "2025-01-02",
      title: "Price the time you’re buying",
      narrative: "TSLA is only $0.72 below my $380 strike. At a $40.97 premium, I’m paying $40.25 a share for time. A slow drift lower could still leave me with a loss.",
      question: "What move would make the March put worth that premium?",
    },
    {
      date: "2025-01-17",
      title: "Revisit the trade at $426.50",
      narrative: "The put has dropped from $40.97 to $21.30. I’m down $1,967. I’d ask whether I’d still risk the remaining $2,130 on this strike if I were opening the trade today.",
      question: "What changed in your bearish case during the rally?",
    },
    {
      date: "2025-02-25",
      title: "Most of the value is intrinsic",
      narrative: "At $302.80, the put has $77.20 of intrinsic value against a $77.98 close. I have little time premium left to lose, but a bounce could still take a large bite out of the gain.",
      question: "Would you sell the put or keep the downside exposure?",
    },
    {
      date: "2025-03-21",
      title: "Exercise changes the position",
      narrative: "The final $131.71 trade is $0.42 above the intrinsic value at TSLA’s close. Exercising one put means selling 100 shares at $380. Without shares to deliver, that could leave a short stock position.",
      question: "Would your account be ready to deliver the shares?",
    },
  ],
  takeaway: "The rally put almost half the initial debit at risk of becoming a permanent loss. The later decline tells us nothing about whether that drawdown fit the original budget.",
};

export const longPutModel = hypothetical(
  "long-put",
  "How far does a bearish view need to go?",
  [
    { side: "long", type: "put", strike: 100, qty: 1 },
  ],
  [
    {
      spot: 100, ivPercent: 32,
      title: "Buy four weeks of downside",
      narrative: "I’m paying $353 for the $100 put. I expect weakness, but a close at $98 in four weeks would return only $200.",
      question: "Is the target low enough to cover the debit?",
    },
    {
      spot: 105, ivPercent: 30,
      title: "The rally takes most of the premium",
      narrative: "At $105 the put is worth a modeled $109. Adding another contract would lower my average cost and double the number of puts that could expire worthless.",
      question: "What has improved about the case for a drop?",
    },
    {
      spot: 98, ivPercent: 28,
      title: "Two dollars in the money",
      narrative: "At $98 the put is worth $2.73, including $0.73 of time value. A flat final week would cost another $73.",
      question: "Do you still expect a move below $96.47?",
    },
    {
      spot: 97, ivPercent: 0,
      title: "A decline that falls short",
      narrative: "The stock ends at $97, so the put pays $300. That leaves a $53 loss even though the stock finished below entry.",
      question: "How much did the deadline cost the trade?",
    },
  ],
  "The strike established where the put started paying. Recovering the premium required a further $3.53 decline.",
);
