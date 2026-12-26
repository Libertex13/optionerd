import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getQuote } from "@/app/api/options/quote/route";
import { getOptionChain } from "@/lib/quotes";
import { fetchNasdaqChain, fetchNasdaqSpot, NasdaqPaused } from "@/lib/quotes/nasdaq";

vi.mock("server-only", () => ({}));
const cache = vi.hoisted(() => new Map<string, unknown>());
vi.mock("@/lib/quotes/cache", () => ({
  cacheGet: async (key: string) => cache.get(key) ?? null,
  cacheSet: async (key: string, value: unknown) => cache.set(key, value),
}));

const request = vi.fn<typeof fetch>();
const trade = "LAST TRADE: $1,203.25 (AS OF DEC 24, 2026)";
const row = { strike: "1,200", c_Bid: "10.40", c_Ask: 10.6, p_Bid: "5", p_Ask: "6" };
function snapshot(data = [row]) {
  return Response.json({
    data: { lastTrade: trade, table: { rows: [{ expirygroup: "January 15, 2027" }, ...data] } },
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-27T12:00:00Z"));
  vi.stubGlobal("fetch", request);
  vi.stubEnv("MASSIVE_API_KEY", "test-token");
});

afterEach(() => {
  cache.clear();
  request.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("Nasdaq availability", () => {
  it("uses two-sided quotes, parses grouped numbers and reuses the spot for the quote route", async () => {
    request.mockResolvedValueOnce(snapshot());
    const { chain, source } = await getOptionChain("ABC");
    expect(source).toBe("nasdaq");
    expect(chain.underlyingPrice).toBe(1203.25);
    expect(chain.expirations[0].calls[0]).toMatchObject({ strikePrice: 1200, mid: 10.5 });
    const response = await getQuote(new Request("https://optionerd.com/api/options/quote?ticker=ABC"));
    expect(response.headers.get("X-Quote-Source")).toBe("nasdaq");
    expect((await response.json()).price).toBe(1203.25);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("does not cache unpriced or crossed chains as healthy", async () => {
    request.mockResolvedValueOnce(snapshot([{ ...row, c_Bid: "--", p_Bid: "7" }]))
      .mockResolvedValueOnce(snapshot());
    await expect(fetchNasdaqChain("ABC")).rejects.toThrow("No two-sided");
    await expect(fetchNasdaqChain("ABC")).resolves.toMatchObject({ quoteSource: "nasdaq" });
  });

  it("does not pause the entire feed for a missing ticker", async () => {
    request.mockResolvedValueOnce(new Response("", { status: 404 })).mockResolvedValueOnce(snapshot());
    await expect(fetchNasdaqChain("UNKNOWN")).rejects.toThrow("404");
    expect(await fetchNasdaqSpot("ABC")).toBe(1203.25);
  });

  it("shares a timeout across routes, labels the fallback and retries after a minute", async () => {
    const timestamp = Date.parse("2026-12-24T05:00:00Z");
    request.mockRejectedValueOnce(new DOMException("timeout", "TimeoutError"))
      .mockResolvedValueOnce(Response.json({ results: [{ t: timestamp, c: 1200, v: 123 }] }))
      .mockResolvedValueOnce(snapshot());
    await expect(fetchNasdaqChain("ABC")).rejects.toThrow("timeout");
    const response = await getQuote(new Request("https://optionerd.com/api/options/quote?ticker=DEF"));
    expect(response.status).toBe(200);
    expect(response.headers.get("X-Quote-Source")).toBe("massive-prev-close");
    expect(await response.json()).toMatchObject({
      price: 1200, timestamp, volume: 123, asOfDate: "2026-12-24", change: null, changePercent: null,
    });
    expect(String(request.mock.calls[1][0])).toContain("/v2/aggs/ticker/DEF/prev");
    await expect(fetchNasdaqSpot("XYZ")).rejects.toBeInstanceOf(NasdaqPaused);
    vi.setSystemTime(Date.now() + 61_000);
    const result = await getOptionChain("ABC");
    expect(result.source).toBe("nasdaq");
    expect(request).toHaveBeenCalledTimes(3);
  });

  it("observes a longer upstream cooldown", async () => {
    request.mockResolvedValueOnce(new Response("", { status: 429, headers: { "Retry-After": "120" } }));
    await expect(fetchNasdaqSpot("ABC")).rejects.toThrow("429");
    vi.setSystemTime(Date.now() + 90_000);
    await expect(fetchNasdaqChain("XYZ")).rejects.toBeInstanceOf(NasdaqPaused);
    expect(request).toHaveBeenCalledTimes(1);
  });
});
