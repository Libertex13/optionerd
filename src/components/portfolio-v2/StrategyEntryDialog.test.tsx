// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StrategyEntryDialog } from "./StrategyEntryDialog";

/**
 * These cover the thing the old free-form dialog got wrong: that what gets
 * saved actually matches the strategy the user picked. They run against a
 * stubbed chain so the prefill path is exercised too.
 */

const expiryIn = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
const NEAR = expiryIn(35);
const FAR = expiryIn(120);

function contract(
  type: "call" | "put",
  strike: number,
  expiry: string,
  mid: number,
) {
  return {
    contractSymbol: `AAPL${expiry}${type}${strike}`,
    ticker: "AAPL",
    expirationDate: expiry,
    strikePrice: strike,
    optionType: type,
    bid: mid - 0.05,
    ask: mid + 0.05,
    last: mid,
    mid,
    volume: 10,
    openInterest: 100,
    impliedVolatility: 0.32,
    delta: 0.5,
    gamma: 0.01,
    theta: -0.02,
    vega: 0.1,
    rho: 0.01,
    inTheMoney: false,
  };
}

function expirySlice(expiry: string, daysToExpiry: number) {
  const strikes = [95, 100, 105, 110];
  return {
    expirationDate: expiry,
    daysToExpiry,
    calls: strikes.map((k) => contract("call", k, expiry, 2)),
    puts: strikes.map((k) => contract("put", k, expiry, 1.5)),
  };
}

const CHAIN = {
  ticker: "AAPL",
  underlyingPrice: 101.25,
  quoteDelayMinutes: 15,
  expirations: [expirySlice(NEAR, 30), expirySlice(FAR, 120)],
};

function setup() {
  const onClose = vi.fn();
  const onCreated = vi.fn();
  render(<StrategyEntryDialog onClose={onClose} onCreated={onCreated} />);
  return { onClose, onCreated };
}

/** Type into the ticker search and take the first suggestion. */
async function selectTicker() {
  fireEvent.change(screen.getByLabelText("Ticker"), { target: { value: "AAPL" } });
  const option = await screen.findByText("Apple Inc.", undefined, { timeout: 2000 });
  fireEvent.click(option);
  await waitFor(() => expect(screen.getByText(/AAPL at \$101\.25/)).toBeDefined());
}

function pickStrategy(slug: string) {
  fireEvent.change(screen.getByLabelText("Strategy"), { target: { value: slug } });
}

function set(label: string | RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function submittedBody(): Record<string, unknown> {
  const call = vi
    .mocked(global.fetch)
    .mock.calls.filter(([url]) => String(url).includes("/api/positions"))
    .at(-1);
  return JSON.parse(String((call?.[1] as RequestInit).body));
}

beforeEach(() => {
  global.fetch = vi.fn(async (url: RequestInfo | URL) => {
    const href = String(url);
    if (href.includes("/api/options/search")) {
      return {
        ok: true,
        json: async () => [
          { ticker: "AAPL", name: "Apple Inc.", market: "stocks", type: "CS" },
        ],
      };
    }
    if (href.includes("/api/options/chain")) {
      return { ok: true, json: async () => CHAIN };
    }
    return { ok: true, json: async () => ({ id: "pos-1" }) };
  }) as unknown as typeof fetch;
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("StrategyEntryDialog — structure follows the chosen strategy", () => {
  it("defaults to a covered call and renders one strike input", () => {
    setup();
    const select = screen.getByLabelText("Strategy") as HTMLSelectElement;
    expect(select.value).toBe("covered-call");
    expect(screen.getByLabelText("Call strike")).toBeDefined();
    expect(screen.getByLabelText("Shares held")).toBeDefined();
  });

  it("renders one shared strike for a calendar and two expiries", () => {
    setup();
    pickStrategy("call-calendar");

    expect(screen.getByLabelText("Strike (both legs)")).toBeDefined();
    expect(screen.getByLabelText("Near expiry")).toBeDefined();
    expect(screen.getByLabelText("Far expiry")).toBeDefined();
  });

  it("renders four strikes and a single expiry for an iron condor", () => {
    setup();
    pickStrategy("iron-condor");

    expect(screen.getByLabelText("Long put (lowest)")).toBeDefined();
    expect(screen.getByLabelText("Short call")).toBeDefined();
    expect(screen.getByLabelText("Expiry")).toBeDefined();
    expect(screen.queryByLabelText("Near expiry")).toBeNull();
  });

  it("offers no share input for a strategy without stock", () => {
    setup();
    pickStrategy("iron-condor");
    expect(screen.queryByLabelText("Shares held")).toBeNull();
  });

  it("states the covering share count for the contracts entered", () => {
    setup();
    set("Contracts", "3");
    expect(screen.getByText(/300 needed to cover 3 contracts/)).toBeDefined();
  });
});

describe("StrategyEntryDialog — live chain", () => {
  it("offers the chain's strikes once a ticker is chosen", async () => {
    setup();
    await selectTicker();

    // The strike control only becomes a picker once the expiry effect has
    // snapped onto a real chain expiry.
    await waitFor(() =>
      expect(screen.getByLabelText("Call strike").tagName).toBe("SELECT"),
    );

    const strike = screen.getByLabelText("Call strike") as HTMLSelectElement;
    const offered = Array.from(strike.options)
      .map((o) => o.value)
      .filter(Boolean);
    expect(offered).toEqual(["95", "100", "105", "110"]);
  });

  it("prefills the premium and share price from the quote", async () => {
    setup();
    await selectTicker();
    set("Call strike", "105");

    await waitFor(() => {
      const premium = screen.getByLabelText(/Received — call/) as HTMLInputElement;
      expect(premium.value).toBe("2.00");
    });
    expect((screen.getByLabelText("Share price") as HTMLInputElement).value).toBe(
      "101.25",
    );
  });

  it("keeps an edited premium when the strike changes", async () => {
    setup();
    await selectTicker();
    set("Call strike", "105");
    await waitFor(() =>
      expect(
        (screen.getByLabelText(/Received — call/) as HTMLInputElement).value,
      ).toBe("2.00"),
    );

    set(/Received — call/, "3.33");
    set("Call strike", "110");

    await waitFor(() =>
      expect(
        (screen.getByLabelText(/Received — call/) as HTMLInputElement).value,
      ).toBe("3.33"),
    );
  });
});

describe("StrategyEntryDialog — what gets saved", () => {
  it("saves a covered call with a short call and a long stock leg", async () => {
    setup();
    await selectTicker();
    set("Call strike", "105");

    fireEvent.click(screen.getByText("Save position"));

    await waitFor(() => expect(submittedBody().strategy).toBe("covered-call"));
    const body = submittedBody();

    expect(body.legs).toEqual([
      expect.objectContaining({
        side: "short",
        type: "call",
        strike: 105,
        // IV comes off the quoted contract so the position marks correctly.
        implied_volatility: 0.32,
      }),
    ]);
    expect(body.stock_leg).toMatchObject({ side: "long", quantity: 100 });
    expect(body.entry_underlying_price).toBe(101.25);
  });

  it("sorts strikes into their groups so a spread cannot be saved inverted", async () => {
    setup();
    pickStrategy("bull-call-spread");
    await selectTicker();
    // Deliberately backwards: the higher strike picked in the lower-strike box.
    set("Buy strike (lower)", "110");
    set("Sell strike (higher)", "100");

    fireEvent.click(screen.getByText("Save position"));

    await waitFor(() => expect(submittedBody().legs).toBeDefined());
    const legs = submittedBody().legs as Array<Record<string, unknown>>;

    expect(legs.find((l) => l.side === "long")!.strike).toBe(100);
    expect(legs.find((l) => l.side === "short")!.strike).toBe(110);
  });

  it("gives both calendar legs the same strike and different expiries", async () => {
    setup();
    pickStrategy("put-calendar");
    await selectTicker();
    set("Strike (both legs)", "95");

    fireEvent.click(screen.getByText("Save position"));

    await waitFor(() => expect(submittedBody().legs).toBeDefined());
    const legs = submittedBody().legs as Array<Record<string, unknown>>;

    expect(legs[0].strike).toBe(legs[1].strike);
    expect(legs[0].expiration_date).not.toBe(legs[1].expiration_date);
  });

  it("rejects a calendar with coincident expirations", async () => {
    setup();
    pickStrategy("put-calendar");
    await selectTicker();
    set("Far expiry", NEAR);
    set("Strike (both legs)", "95");
    fireEvent.click(screen.getByText("Save position"));
    expect(screen.getByText("Far expiry must be later than near expiry")).toBeDefined();
    expect(vi.mocked(fetch).mock.calls.some(([url]) => String(url).includes("/api/positions"))).toBe(false);
  });

  it("refuses to save without a strike", async () => {
    setup();
    await selectTicker();

    fireEvent.click(screen.getByText("Save position"));

    await screen.findByText("Every strike needs a value");
    const posted = vi
      .mocked(global.fetch)
      .mock.calls.filter(([url]) => String(url).includes("/api/positions"));
    expect(posted).toHaveLength(0);
  });

  it("refuses to save without a ticker", async () => {
    setup();
    fireEvent.click(screen.getByText("Save position"));
    // The button is disabled until a ticker is chosen, so nothing is posted.
    const posted = vi
      .mocked(global.fetch)
      .mock.calls.filter(([url]) => String(url).includes("/api/positions"));
    expect(posted).toHaveLength(0);
  });
});
