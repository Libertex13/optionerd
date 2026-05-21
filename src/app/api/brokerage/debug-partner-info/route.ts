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

  const activeConsumerKey = isProd
    ? process.env.SNAPTRADE_CONSUMER_KEY_COMMERCIAL_PROD ??
      process.env.SNAPTRADE_CONSUMER_KEY
    : process.env.SNAPTRADE_CONSUMER_KEY_COMMERCIAL_TEST ??
      process.env.SNAPTRADE_CONSUMER_KEY;

  const keyDiagnostics = {
    consumerKeyLength: activeConsumerKey?.length ?? 0,
    consumerKeyFirst4: activeConsumerKey?.slice(0, 4) ?? "",
    consumerKeyLast4: activeConsumerKey?.slice(-4) ?? "",
    hasWhitespace: activeConsumerKey !== activeConsumerKey?.trim(),
  };

  try {
    const res = await snaptrade.referenceData.getPartnerInfo();
    const allowed = res.data.allowed_brokerages ?? [];
    return NextResponse.json({
      env: isProd ? "production" : "development",
      clientId: activeClientId,
      keyDiagnostics,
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
      keyDiagnostics,
      },
      { status: 500 },
    );
  }
}
