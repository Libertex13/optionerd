import type { ScenarioConfig } from "./types";
import { bullCallSpreadScenarios } from "./bull-call-spread";
import { bearPutSpreadScenarios } from "./bear-put-spread";
import { longPutScenarios } from "./long-put";
import { bullPutSpreadScenarios } from "./bull-put-spread";
import { longStrangleScenarios } from "./long-strangle";
import { ironCondorScenarios } from "./iron-condor";
import { callButterflyScenarios } from "./call-butterfly";

// Only publish reviewed cases with all decision-day closes available.
const registry: Record<string, ScenarioConfig[]> = {
  "long-put": longPutScenarios,
  "bull-call-spread": bullCallSpreadScenarios,
  "bear-put-spread": bearPutSpreadScenarios,
  "bull-put-spread": bullPutSpreadScenarios,
  "long-strangle": longStrangleScenarios,
  "iron-condor": ironCondorScenarios,
  "call-butterfly": callButterflyScenarios,
};

export function getScenariosForStrategy(slug: string): ScenarioConfig[] {
  return Object.hasOwn(registry, slug) ? registry[slug] : [];
}
