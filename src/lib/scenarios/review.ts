import type { ScenarioData } from "@/lib/scenarios/types";

// Reviewed closes in decision order. Each row is [underlying, ...option legs].
// A provider revision or history window change must not silently change a lesson.
export const reviewed: Readonly<Record<string, readonly (readonly number[])[]>> = {
  "bull-call-spread": [
    [134.83, 9.55, 3.35], [172.41, 27.21, 8.55], [177.99, 29.75, 7.95], [176.67, 26.75, 0.01],
  ],
  "bull-put-spread": [
    [118.42, 5.95, 2.81], [116.66, 5.35, 2], [135.29, 0.14, 0.07], [134.43, 0.01, 0.01],
  ],
  "bear-put-spread": [
    [324.02, 7.07, 1.39], [260.02, 21, 4.52], [185.07, 65, 17.19],
  ],
  "call-butterfly": [
    [135.5, 5.91, 3.7, 3.7, 2.17], [134.81, 5.58, 3.5, 3.5, 1.97],
    [141.22, 6.66, 2.73, 2.73, 0.65], [139.99, 5.25, 1.41, 1.41, 0.12],
    [141.72, 6.65, 1.66, 1.66, 0.01],
  ],
  "iron-condor": [
    [665.17, 3.82, 1.72, 6.65, 5.24], [687.39, 8.95, 4.6, 1.56, 1.09],
    [681.44, 3.25, 0.81, 0.56, 0.38], [659.03, 0.01, 0.01, 0.01, 0.01],
  ],
  "long-put": [[379.28, 40.97], [426.5, 21.3], [302.8, 77.98], [248.71, 131.71]],
  "long-strangle": [
    [560.97, 3.49, 3.34], [536.7, 0.53, 12.5], [504.38, 0.26, 34.63],
    [548.62, 0.72, 10.1], [526.41, 0.01, 13.12],
  ],
};

export function matchesReview({ config, underlying, legPrices }: Omit<ScenarioData, "source">): boolean {
  const rows = reviewed[config.strategySlug];
  const series = [underlying, ...legPrices];
  return !("model" in config) && rows?.length === config.decisions.length && legPrices.length === config.legs.length &&
    config.decisions.every(({ date }, i) => rows[i].length === series.length &&
      series.every((prices, j) => prices.find(p => p.date === date)?.close === rows[i][j]));
}
