export type ScenarioLeg = {
  side: "long" | "short";
  type: "call" | "put";
  strike: number;
  expiry: string;
  qty: number;
};

export type ScenarioStockLeg = {
  side: "long" | "short";
  qty: number;
  entryPrice: number;
};

export type DecisionPoint = {
  date: string;
  title: string;
  narrative: string;
  question: string;
};

export type ScenarioConfig = {
  id: string;
  strategySlug: string;
  title: string;
  ticker: string;
  from: string;
  to: string;
  contextFrom?: string;
  contextTo?: string;
  legs: ScenarioLeg[];
  stockLeg?: ScenarioStockLeg;
  decisions: DecisionPoint[];
  takeaway: string;
};

export type ModelScenario = ScenarioConfig & {
  model: { spot: number; ivPercent: number }[];
};

export type ScenarioPrice = { date: string; close: number };

export type ScenarioData = {
  underlying: ScenarioPrice[];
  legPrices: ScenarioPrice[][];
} & (
  | { source: "massive-historical"; config: ScenarioConfig }
  | { source: "hypothetical"; config: ModelScenario }
);
