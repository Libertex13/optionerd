import { describe, expect, it, vi } from "vitest";
import { getExamples, getScenariosForStrategy } from "@/lib/scenarios/registry";
import { matchesReview, reviewed } from "@/lib/scenarios/review";
import { priceModel, scenarioPosition } from "@/lib/pricing/scenario";
import { getAllStrategySlugs, getStrategyBySlug } from "@/lib/strategies/definitions";
import { GET } from "@/app/api/scenarios/strategy/[slug]/[scenarioId]/route";
import { getHistoricalOption, getHistoricalUnderlying } from "@/lib/massive/historical";

vi.mock("@/lib/massive/historical", () => ({
  getHistoricalOption: vi.fn(),
  getHistoricalUnderlying: vi.fn(),
}));

// Option values in cents by step, signed entry value and combined P/L in dollars.
const models: Record<string, [number[][], number, number[]]> = {
  "long-call": [[[166], [479], [610], [100]], 166, [0, 313, 444, -66]],
  "covered-call": [[[128], [566], [805], [600]], 9872, [0, 462, 623, 628]],
  "bear-call-spread": [[[147, 54], [494, 262], [117, 14], [300, 0]], -93, [0, -139, -10, -207]],
  "long-straddle": [[[607, 607], [648, 48], [900, 0], [400, 0]], 1214, [0, -518, -314, -814]],
  "short-strangle": [[[128, 115], [91, 318], [4, 767], [0, 200]], -243, [0, -166, -528, 43]],
  "iron-butterfly": [[[287, 287, 109, 98], [535, 135, 253, 36], [133, 133, 11, 9], [300, 0, 0, 0]], -367, [0, -14, 121, 67]],
  "long-put": [[[353], [109], [273], [300]], 353, [0, -244, -80, -53]],
  "bull-call-spread": [[[331, 54], [1325, 532], [901, 118], [400, 0]], 277, [0, 516, 506, 123]],
  "bear-put-spread": [[[353, 48], [659, 144], [1101, 213], [700, 0]], 305, [0, 210, 583, 395]],
  "bull-put-spread": [[[151, 48], [414, 188], [53, 3], [400, 0]], -103, [0, -123, 53, -297]],
  "long-strangle": [[[147, 133], [37, 369], [9, 25], [100, 0]], 280, [0, 126, -246, -180]],
  "iron-condor": [[[128, 43, 115, 30], [272, 111, 45, 9], [5, 0, 134, 17], [0, 0, 0, 0]], -170, [0, -27, 48, 170]],
  "call-butterfly": [[[615, 309, 309, 128], [387, 158, 158, 50], [509, 133, 133, 11], [1100, 600, 600, 100]], 125, [0, -4, 129, -125]],
};

// Signed dollar changes by leg, and expiry P/L at the last observed stock price.
// DUOL's final point is seven days early, so its expiry comparison is conditional.
const history: Record<string, [number[][], number]> = {
  "bull-call-spread": [[[0, 0], [1766, -520], [2020, -460], [1720, 334]], 2047],
  "bull-put-spread": [[[0, 0], [60, -81], [581, -274], [594, -280]], 314],
  "bear-put-spread": [[[0, 0], [1393, -313], [5793, -1580]], 4432],
  "call-butterfly": [[[0, 0, 0, 0], [-33, 20, 20, -20], [75, 97, 97, -152], [-66, 229, 229, -205], [74, 204, 204, -216]], 260],
  "iron-condor": [[[0, 0, 0, 0], [-513, 288, 509, -415], [57, -91, 609, -486], [381, -171, 664, -523]], 351],
  "long-put": [[[0], [-1967], [3701], [9074]], 9032],
  "long-strangle": [[[0, 0], [-296, 916], [-323, 3129], [-277, 676], [-348, 978]], 676],
};

function reviewedData(slug: string) {
  const config = getExamples(slug)!.history!;
  const series = (i: number) => config.decisions.map(({ date }, j) => ({
    date, close: reviewed[slug][j][i], open: 0, high: 0, low: 0, volume: 1,
  }));
  return {
    source: "massive-historical" as const, config,
    underlying: series(0), legPrices: config.legs.map((_, i) => series(i + 1)),
  };
}

describe("published examples", () => {
  it.each(getAllStrategySlugs())("prices each %s checkpoint without a provider", slug => {
    const { model, history: replay } = getExamples(slug)!;
    expect(Boolean(replay)).toBe(Object.hasOwn(reviewed, slug));
    expect(getScenariosForStrategy(slug).every(cfg => cfg.strategySlug === slug)).toBe(true);
    expect(Boolean(model.stockLeg)).toBe(getStrategyBySlug(slug)!.includeStockLeg);
    const data = priceModel(model);
    expect(data.source).toBe("hypothetical");
    expect(matchesReview(data)).toBe(false);
    const position = scenarioPosition(data);
    const [marks, entry, pnl] = models[slug];
    expect(position.entryValue).toBeCloseTo(entry);
    expect(position.breakEvens.length).toBeGreaterThan(0);
    for (const price of position.breakEvens) expect(position.payoff(price).profitLoss).toBeCloseTo(0);
    expect(model.decisions).toHaveLength(marks.length);
    model.decisions.forEach(({ date }, i) => {
      const current = position.snapshot(date);
      expect(data.legPrices.map(series => Math.round(series[i].close * 100))).toEqual(marks[i]);
      expect(current.pnl).toBeCloseTo(pnl[i]);
      expect(current.dte).toBe([28, 21, 7, 0][i]);
      if (!current.dte) {
        expect(current.expiryPnl).toBeCloseTo(current.pnl);
        current.marks.forEach(row => expect(row.expiryPnl).toBeCloseTo(row.pnl));
      }
    });
  });

  it.each(Object.keys(reviewed))("checks every %s leg against the reviewed dates", slug => {
    const data = reviewedData(slug);
    expect(matchesReview(data)).toBe(true);
    const position = scenarioPosition(data);
    const [changes, expiry] = history[slug];
    const { config, underlying, legPrices } = data;
    expect(config.decisions[0].date).toBe(config.from);
    expect(config.decisions.at(-1)?.date).toBe(config.to);
    config.decisions.forEach(({ date }, i) => {
      const current = position.snapshot(date);
      expect(current.marks.map(row => row.pnl)).toEqual(changes[i]);
      expect(current.pnl).toBeCloseTo(changes[i].reduce((a, b) => a + b));
      for (const series of [underlying, ...legPrices]) {
        const original = series[i];
        series[i] = { ...original, close: original.close + 0.01 };
        expect(matchesReview(data)).toBe(false);
        series[i] = { ...original, date: "2000-01-01" };
        expect(matchesReview(data)).toBe(false);
        expect(() => scenarioPosition(data).snapshot(date)).toThrow();
        series[i] = original;
      }
    });
    expect(position.snapshot(config.to).expiryPnl).toBeCloseTo(expiry);
  });
});

const request = (slug: string, scenarioId: string) =>
  GET(new Request("http://localhost/"), { params: Promise.resolve({ slug, scenarioId }) });

describe("scenario API", () => {
  it("keeps retired IDs unavailable and prices models locally", async () => {
    expect((await request("long-call", "tsla-election-run")).status).toBe(404);
    expect((await request("__proto__", "four-week-model")).status).toBe(404);
    const response = await request("long-call", "four-week-model");
    expect((await response.json()).source).toBe("hypothetical");
    expect(getHistoricalOption).not.toHaveBeenCalled();
    expect(getHistoricalUnderlying).not.toHaveBeenCalled();
  });

  it("withholds the history if any leg changes, without substituting a model", async () => {
    const { config, underlying, legPrices } = reviewedData("bull-put-spread");
    vi.mocked(getHistoricalUnderlying).mockResolvedValue(underlying);
    vi.mocked(getHistoricalOption).mockImplementation(async (_, __, ___, strike) =>
      legPrices[config.legs.findIndex(leg => leg.strike === strike)]);
    const response = await request(config.strategySlug, config.id);
    expect((await response.json()).source).toBe("massive-historical");
    legPrices[0].splice(2, 1);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect((await request(config.strategySlug, config.id)).status).toBe(503);
    } finally {
      log.mockRestore();
    }
  });
});
