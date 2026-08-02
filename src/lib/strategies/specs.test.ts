import { describe, expect, it } from "vitest";
import {
  buildLegsFromSpec,
  buildStockLegFromSpec,
  minimumShares,
  strategySpecOrder,
  strategySpecs,
  type SpecEntryValues,
  type StrategySpec,
} from "./specs";
import { recognizeStrategy, fromPositionLegs } from "./recognize";

const NEAR = "2026-08-21";
const FAR = "2026-11-20";

/**
 * Fill a spec the way the form would: strikes ascending in the order the spec
 * lists them, near/far expiries by group, one contract, arbitrary premiums.
 */
function fill(spec: StrategySpec, contracts = 1): SpecEntryValues {
  const strikes: Record<number, number> = {};
  spec.strikes.forEach((input, i) => {
    strikes[input.group] = 90 + i * 5;
  });

  const expiries: Record<number, string> = {};
  spec.expiries.forEach((input) => {
    expiries[input.group] = input.group === 0 ? NEAR : FAR;
  });

  const premiums: Record<number, number> = {};
  spec.legs.forEach((_, i) => {
    premiums[i] = 1 + i * 0.5;
  });

  return { contracts, strikes, expiries, premiums, stockEntryPrice: 95 };
}

describe("strategies/specs — round trip", () => {
  it("covers every spec in the dropdown order, and vice versa", () => {
    expect([...strategySpecOrder].sort()).toEqual(Object.keys(strategySpecs).sort());
  });

  // The core invariant: a spec filled in as the form would fill it must be
  // recognised as exactly the strategy the user picked. If these disagree, the
  // form can silently produce a different structure than the label claims.
  for (const slug of strategySpecOrder) {
    it(`builds a ${slug} that reads back as a ${slug}`, () => {
      const spec = strategySpecs[slug];
      const values = fill(spec);

      const legs = buildLegsFromSpec(spec, values);
      const stockLeg = buildStockLegFromSpec(spec, values);
      const shaped = fromPositionLegs(legs, stockLeg);

      expect(recognizeStrategy(shaped.legs, shaped.stockLeg)).toBe(slug);
    });
  }
});

describe("strategies/specs — leg construction", () => {
  it("gives legs sharing a strike group the same strike", () => {
    const spec = strategySpecs["call-calendar"];
    const legs = buildLegsFromSpec(spec, fill(spec));

    expect(legs).toHaveLength(2);
    expect(legs[0].strike).toBe(legs[1].strike);
    expect(legs[0].expiration_date).not.toBe(legs[1].expiration_date);
  });

  it("gives legs sharing an expiry group the same expiry", () => {
    const spec = strategySpecs["iron-condor"];
    const legs = buildLegsFromSpec(spec, fill(spec));
    const expiries = new Set(legs.map((l) => l.expiration_date));

    expect(expiries.size).toBe(1);
  });

  it("scales leg quantity by the spec ratio", () => {
    const spec = strategySpecs["call-butterfly"];
    const legs = buildLegsFromSpec(spec, fill(spec, 3));

    expect(legs.map((l) => l.quantity)).toEqual([3, 6, 3]);
  });

  it("defaults a covered call to the minimum covering share count", () => {
    const spec = strategySpecs["covered-call"];
    const stockLeg = buildStockLegFromSpec(spec, fill(spec, 2));

    expect(stockLeg).toEqual({ side: "long", quantity: 200, entry_price: 95 });
    expect(minimumShares(spec, 2)).toBe(200);
  });

  it("keeps extra shares held beyond the covered amount", () => {
    const spec = strategySpecs["covered-call"];
    const stockLeg = buildStockLegFromSpec(spec, {
      ...fill(spec, 3),
      stockQuantity: 350,
    });

    // 300 shares cover the three calls; the other 50 are simply held.
    expect(stockLeg?.quantity).toBe(350);
  });

  it("raises an under-covered share count to the floor", () => {
    const spec = strategySpecs["covered-call"];
    const stockLeg = buildStockLegFromSpec(spec, {
      ...fill(spec, 3),
      stockQuantity: 120,
    });

    expect(stockLeg?.quantity).toBe(300);
  });

  it("shorts the shares for a covered put", () => {
    const spec = strategySpecs["covered-put"];
    const stockLeg = buildStockLegFromSpec(spec, fill(spec));

    expect(stockLeg?.side).toBe("short");
    expect(stockLeg?.quantity).toBe(100);
  });

  it("produces no stock leg for a spec that has none", () => {
    const spec = strategySpecs["iron-condor"];
    expect(buildStockLegFromSpec(spec, fill(spec))).toBeNull();
    expect(minimumShares(spec, 5)).toBe(0);
  });

  it("keeps every spec's strike inputs matched to its leg strike groups", () => {
    for (const slug of strategySpecOrder) {
      const spec = strategySpecs[slug];
      const declared = new Set(spec.strikes.map((s) => s.group));
      const used = new Set(spec.legs.map((l) => l.strikeGroup));
      expect(declared, `${slug} strike groups`).toEqual(used);
    }
  });

  it("keeps every spec's expiry inputs matched to its leg expiry groups", () => {
    for (const slug of strategySpecOrder) {
      const spec = strategySpecs[slug];
      const declared = new Set(spec.expiries.map((e) => e.group));
      const used = new Set(spec.legs.map((l) => l.expiryGroup));
      expect(declared, `${slug} expiry groups`).toEqual(used);
    }
  });
});
