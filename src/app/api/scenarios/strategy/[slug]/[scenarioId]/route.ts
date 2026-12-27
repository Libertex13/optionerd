import { NextResponse } from "next/server";
import { matchesReview } from "@/lib/scenarios/review";
import { getExamples } from "@/lib/scenarios/registry";
import { priceModel } from "@/lib/pricing/scenario";
import {
  getHistoricalOption,
  getHistoricalUnderlying,
} from "@/lib/massive/historical";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ slug: string; scenarioId: string }> },
) {
  const { slug, scenarioId } = await ctx.params;
  const examples = getExamples(slug);
  if (examples?.model.id === scenarioId) {
    return NextResponse.json(priceModel(examples.model));
  }
  const cfg = examples?.history;

  if (!cfg || cfg.id !== scenarioId) {
    return NextResponse.json({ error: "Scenario not found" }, { status: 404 });
  }

  try {
    const [underlying, ...legPrices] = await Promise.all([
      getHistoricalUnderlying(
        cfg.ticker,
        cfg.contextFrom ?? cfg.from,
        cfg.contextTo ?? cfg.to,
      ),
      ...cfg.legs.map((leg) =>
        getHistoricalOption(
          cfg.ticker,
          leg.expiry,
          leg.type,
          leg.strike,
          cfg.from,
          cfg.to,
        ),
      ),
    ]);

    if (!matchesReview({ config: cfg, underlying, legPrices })) {
      throw new Error("Missing or changed historical prices");
    }

    return NextResponse.json(
      {
        config: cfg,
        underlying,
        legPrices,
        source: "massive-historical",
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      },
    );
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error("Scenario data error:", detail);
    return NextResponse.json(
      { error: "Historical example unavailable" },
      { status: 503 },
    );
  }
}
