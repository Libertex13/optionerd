import { NextResponse } from "next/server";
import { getSnapTrade } from "@/lib/snaptrade/client";

export const dynamic = "force-dynamic";

/**
 * Debug-only: returns the SnapTrade partner info for the active credentials.
 * Useful to confirm which brokerages are enabled for prod vs test clients.
 * Remove once TradeStation enablement is verified.
 */
export async function GET() {
  const snaptrade = getSnapTrade();
  const isProd = process.env.NODE_ENV === "production";
  const activeClientId = isProd
    ? process.env.SNAPTRADE_CLIENT_ID_COMMERCIAL_PROD ??
      process.env.SNAPTRADE_CLIENT_ID
    : process.env.SNAPTRADE_CLIENT_ID_COMMERCIAL_TEST ??
      process.env.SNAPTRADE_CLIENT_ID;

  try {
    const res = await snaptrade.referenceData.getPartnerInfo();
    const allowed = res.data.allowed_brokerages ?? [];
    return NextResponse.json({
      env: isProd ? "production" : "development",
      clientId: activeClientId,
      allowedCount: allowed.length,
      tradestation: allowed.filter((b) =>
        (b.slug ?? "").toUpperCase().includes("TRADESTATION"),
      ),
      allSlugs: allowed.map((b) => b.slug).filter(Boolean).sort(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: String(err),
        env: isProd ? "production" : "development",
        clientId: activeClientId,
      },
      { status: 500 },
    );
  }
}
