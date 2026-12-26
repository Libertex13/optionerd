import { describe, expect, it } from "vitest";
import { getScenariosForStrategy } from "@/lib/scenarios/registry";
import { matchesReview } from "@/lib/scenarios/review";
import { combinedProfitLossAt } from "@/lib/scenarios/math";

describe("published examples", () => {
  it.each(["long-call", "covered-call", "bear-call-spread", "long-straddle", "short-strangle", "iron-butterfly"])(
    "does not advertise %s without historical prices", slug => {
      expect(getScenariosForStrategy(slug)).toHaveLength(0);
    });

  it("uses the reviewed NVDA marks and rejects stale or revised legs", () => {
    const [config] = getScenariosForStrategy("bull-put-spread");
    const underlying = config.decisions.map(({ date }, i) => ({
      date, close: [118.42, 116.66, 135.29, 134.43][i], open: 0, low: 0, high: 0, volume: 0,
    }));
    const legPrices = [[5.95, 5.35, 0.14, 0.01], [2.81, 2, 0.07, 0.01]].map(series =>
      series.map((close, i) => ({ close, volume: 1, date: underlying[i].date })));
    const data = { config, underlying, legPrices };
    expect(matchesReview(data)).toBe(true);
    expect(combinedProfitLossAt(config, underlying, legPrices, "2025-02-13")).toBeCloseTo(307);
    legPrices[0][2].close = 1.57;
    expect(matchesReview(data)).toBe(false);
    legPrices[0].splice(2, 1);
    expect(matchesReview(data)).toBe(false);
  });
});
