import type { ModelScenario, ScenarioConfig } from "@/lib/scenarios/types";
import { bearCallSpreadModel } from "@/lib/scenarios/bear-call-spread";
import { bearPutSpreadHistory, bearPutSpreadModel } from "@/lib/scenarios/bear-put-spread";
import { bullCallSpreadHistory, bullCallSpreadModel } from "@/lib/scenarios/bull-call-spread";
import { bullPutSpreadHistory, bullPutSpreadModel } from "@/lib/scenarios/bull-put-spread";
import { callButterflyHistory, callButterflyModel } from "@/lib/scenarios/call-butterfly";
import { coveredCallModel } from "@/lib/scenarios/covered-call";
import { ironButterflyModel } from "@/lib/scenarios/iron-butterfly";
import { ironCondorHistory, ironCondorModel } from "@/lib/scenarios/iron-condor";
import { longCallModel } from "@/lib/scenarios/long-call";
import { longPutHistory, longPutModel } from "@/lib/scenarios/long-put";
import { longStraddleModel } from "@/lib/scenarios/long-straddle";
import { longStrangleHistory, longStrangleModel } from "@/lib/scenarios/long-strangle";
import { shortStrangleModel } from "@/lib/scenarios/short-strangle";

type Examples = { history?: ScenarioConfig; model: ModelScenario };

const registry: Record<string, Examples> = {
  "bear-call-spread": { model: bearCallSpreadModel },
  "bear-put-spread": { history: bearPutSpreadHistory, model: bearPutSpreadModel },
  "bull-call-spread": { history: bullCallSpreadHistory, model: bullCallSpreadModel },
  "bull-put-spread": { history: bullPutSpreadHistory, model: bullPutSpreadModel },
  "call-butterfly": { history: callButterflyHistory, model: callButterflyModel },
  "covered-call": { model: coveredCallModel },
  "iron-butterfly": { model: ironButterflyModel },
  "iron-condor": { history: ironCondorHistory, model: ironCondorModel },
  "long-call": { model: longCallModel },
  "long-put": { history: longPutHistory, model: longPutModel },
  "long-straddle": { model: longStraddleModel },
  "long-strangle": { history: longStrangleHistory, model: longStrangleModel },
  "short-strangle": { model: shortStrangleModel },
};

export function getExamples(slug: string): Examples | undefined {
  return Object.hasOwn(registry, slug) ? registry[slug] : undefined;
}

export function getScenariosForStrategy(slug: string): ScenarioConfig[] {
  const examples = getExamples(slug);
  if (!examples) return [];
  return examples.history ? [examples.history, examples.model] : [examples.model];
}
