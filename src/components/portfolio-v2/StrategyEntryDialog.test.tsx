// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StrategyEntryDialog } from "./StrategyEntryDialog";

/**
 * These cover the thing the old free-form dialog got wrong: that what gets
 * saved actually matches the strategy the user picked.
 */

function setup() {
  const onClose = vi.fn();
  const onCreated = vi.fn();
  render(<StrategyEntryDialog onClose={onClose} onCreated={onCreated} />);
  return { onClose, onCreated };
}

function pickStrategy(label: string) {
  fireEvent.change(screen.getByLabelText("Strategy"), {
    target: { value: label },
  });
}

function type(label: string | RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

/** The body sent to /api/positions on the most recent submit. */
function submittedBody(): Record<string, unknown> {
  const call = vi.mocked(global.fetch).mock.calls.at(-1);
  return JSON.parse(String((call?.[1] as RequestInit).body));
}

beforeEach(() => {
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ id: "pos-1" }),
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
    expect(screen.getByLabelText("Short put")).toBeDefined();
    expect(screen.getByLabelText("Short call")).toBeDefined();
    expect(screen.getByLabelText("Long call (highest)")).toBeDefined();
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
    type("Contracts", "3");
    expect(screen.getByText(/300 needed to cover 3 contracts/)).toBeDefined();
  });
});

describe("StrategyEntryDialog — what gets saved", () => {
  it("saves a covered call with a short call and a long stock leg", async () => {
    setup();
    type("Ticker", "AAPL");
    type("Call strike", "105");
    type(/Received — call/, "2.50");
    type("Share price", "100");

    fireEvent.click(screen.getByText("Save position"));

    await waitFor(() => expect(global.fetch).toHaveBeenCalled());
    const body = submittedBody();

    expect(body.strategy).toBe("covered-call");
    expect(body.legs).toEqual([
      expect.objectContaining({ side: "short", type: "call", strike: 105 }),
    ]);
    expect(body.stock_leg).toMatchObject({ side: "long", quantity: 100 });
  });

  it("keeps extra shares held beyond the covering amount", async () => {
    setup();
    type("Ticker", "AAPL");
    type("Contracts", "3");
    type("Call strike", "105");
    type("Shares held", "350");
    type("Share price", "100");

    fireEvent.click(screen.getByText("Save position"));

    await waitFor(() => expect(global.fetch).toHaveBeenCalled());
    expect(submittedBody().stock_leg).toMatchObject({ quantity: 350 });
  });

  it("sorts strikes into their groups so a spread cannot be entered inverted", async () => {
    setup();
    pickStrategy("bull-call-spread");
    type("Ticker", "AAPL");
    // Deliberately backwards: the higher number typed into the lower-strike box.
    type("Buy strike (lower)", "110");
    type("Sell strike (higher)", "100");

    fireEvent.click(screen.getByText("Save position"));

    await waitFor(() => expect(global.fetch).toHaveBeenCalled());
    const legs = submittedBody().legs as Array<Record<string, unknown>>;

    const long = legs.find((l) => l.side === "long")!;
    const short = legs.find((l) => l.side === "short")!;
    expect(long.strike).toBe(100);
    expect(short.strike).toBe(110);
  });

  it("gives both calendar legs the same strike and different expiries", async () => {
    setup();
    pickStrategy("put-calendar");
    type("Ticker", "AAPL");
    type("Strike (both legs)", "95");

    fireEvent.click(screen.getByText("Save position"));

    await waitFor(() => expect(global.fetch).toHaveBeenCalled());
    const legs = submittedBody().legs as Array<Record<string, unknown>>;

    expect(legs[0].strike).toBe(legs[1].strike);
    expect(legs[0].expiration_date).not.toBe(legs[1].expiration_date);
  });

  it("refuses to save without a strike", async () => {
    setup();
    type("Ticker", "AAPL");
    type("Share price", "100");

    fireEvent.click(screen.getByText("Save position"));

    await screen.findByText("Every strike needs a value");
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
