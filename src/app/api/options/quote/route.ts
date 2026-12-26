import { NextResponse } from "next/server";
import { fetchNasdaqSpot } from "@/lib/quotes/nasdaq";
import { fetchPreviousClose } from "@/lib/quotes/modeled";
import type { StockQuote } from "@/types/market";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const ticker = searchParams.get("ticker")?.toUpperCase();

  if (!ticker || !/^[A-Z]{1,6}$/.test(ticker)) {
    return NextResponse.json(
      { error: "Invalid or missing ticker parameter" },
      { status: 400 },
    );
  }

  try {
    const price = await fetchNasdaqSpot(ticker).catch(() => 0);
    const bar = price > 0 ? null : await fetchPreviousClose(ticker);
    const quote: StockQuote = {
      ticker,
      name: "",
      price: bar?.c ?? price,
      source: bar ? "massive-prev-close" : "nasdaq",
      asOfDate: bar ? new Date(bar.t).toISOString().slice(0, 10) : undefined,
      timestamp: bar?.t ?? Date.now(),
      volume: bar?.v ?? null,
      previousClose: bar?.c ?? null,
      change: null,
      changePercent: null,
    };

    return NextResponse.json(quote, {
      headers: {
        "X-Quote-Source": quote.source,
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
      },
    });
  } catch {
    console.warn(`[quotes] stock price unavailable for ${ticker}`);
    return NextResponse.json(
      { error: "Failed to fetch stock quote" },
      { status: 503 },
    );
  }
}
