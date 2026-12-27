import type { DecisionPoint, ModelScenario, ScenarioLeg } from "@/lib/scenarios/types";

// Fixed calendar for a four-week exercise. The dates carry no market data.
const dates = ["2026-03-20", "2026-03-27", "2026-04-10", "2026-04-17"] as const;

type Step = Omit<DecisionPoint, "date"> & { spot: number; ivPercent: number };

export function hypothetical(
  strategySlug: string,
  title: string,
  legs: Omit<ScenarioLeg, "expiry">[],
  steps: [Step, Step, Step, Step],
  takeaway: string,
): ModelScenario {
  const expiry = dates[3];
  return {
    id: "four-week-model",
    ticker: "XYZ",
    strategySlug,
    title,
    from: dates[0],
    to: expiry,
    legs: legs.map(leg => ({ ...leg, expiry })),
    ...(strategySlug === "covered-call" && {
      stockLeg: { side: "long", qty: 100, entryPrice: steps[0].spot },
    }),
    decisions: steps.map(({ title, narrative, question }, i) => ({
      date: dates[i], title, narrative, question,
    })),
    model: steps.map(({ spot, ivPercent }) => ({ spot, ivPercent })),
    takeaway,
  };
}
