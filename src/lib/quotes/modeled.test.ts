import { afterEach, expect, it, vi } from "vitest";
import { fetchModelChain } from "@/lib/quotes/modeled";

vi.mock("server-only", () => ({}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function mockProvider() {
  vi.stubEnv("MASSIVE_API_KEY", "test-token");
  const fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const expiry = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
const previous = { results: [{ t: Date.parse("2026-01-02"), c: 100 }] };
function row(type: string, shares = 100) {
  return {
    details: {
      contract_type: type, shares_per_contract: shares, strike_price: 105,
      expiration_date: expiry, ticker: "O:EXAMPLE",
    },
    day: { close: 15 }, implied_volatility: 0.41,
  };
}

it("keeps historical trades out of marks and joins paginated calls and puts", async () => {
  const request = mockProvider()
    .mockResolvedValueOnce(Response.json(previous))
    .mockResolvedValueOnce(Response.json({
      results: [row("call"), row("call", 10)],
      next_url: "https://api.massive.com/v3/snapshot/options/ABC?cursor=more",
    }))
    .mockResolvedValueOnce(Response.json({ results: [row("put")] }));
  const chain = await fetchModelChain("ABC");
  expect(chain.modelReferenceDate).toBe("2026-01-02");
  expect(chain.expirations[0].calls).toHaveLength(1);
  expect(chain.expirations[0].puts[0]).toMatchObject({ impliedVolatility: 0.41, mid: 0, last: 0 });
  expect(request.mock.calls.every(([url]) => !String(url).includes("test-token"))).toBe(true);
});

it("rejects a missing stock close and incomplete expirations", async () => {
  mockProvider()
    .mockResolvedValueOnce(Response.json({ results: [] }))
    .mockResolvedValueOnce(Response.json(previous))
    .mockResolvedValueOnce(Response.json({ results: [row("call")] }));
  await expect(fetchModelChain("ABC")).rejects.toThrow("Missing previous close");
  await expect(fetchModelChain("ABC")).rejects.toThrow("No complete expirations");
});

it("never forwards the provider credential to another origin", async () => {
  const request = mockProvider()
    .mockResolvedValueOnce(Response.json(previous))
    .mockResolvedValueOnce(Response.json({ next_url: "https://example.com/" }));
  await expect(fetchModelChain("ABC")).rejects.toThrow("Unexpected pagination origin");
  expect(request).toHaveBeenCalledTimes(2);
});
