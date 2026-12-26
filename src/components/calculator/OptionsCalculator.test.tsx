// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { OptionsCalculator } from "@/components/calculator/OptionsCalculator";
import { encodeStrategy } from "@/lib/share/encode";
import { manualChain } from "@/lib/pricing/manual";

vi.mock("@/components/calculator/PayoffDiagram", () => ({ PayoffDiagram: () => null }));
vi.mock("@/components/calculator/SaveTradeButton", () => ({ SaveTradeButton: () => null }));
vi.mock("@/components/calculator/SavePositionButton", () => ({ SavePositionButton: () => null }));

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
  vi.stubGlobal("plausible", vi.fn());
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  history.replaceState(null, "", "/");
});

function search(ticker: string) {
  const box = screen.getByLabelText("Ticker");
  fireEvent.change(box, { target: { value: ticker } });
  fireEvent.keyDown(box, { key: "Enter" });
}

function enterPrice() {
  fireEvent.change(screen.getByLabelText("Stock price ($)"), { target: { value: "100" } });
  fireEvent.click(screen.getByText("Build position"));
}

it("recovers from a chain failure with editable manual legs and a share action", async () => {
  render(<OptionsCalculator />);
  search("AAPL");
  await screen.findByText(/Options data unavailable for AAPL/);
  enterPrice();
  expect(screen.getByText("Manual inputs")).toBeDefined();
  fireEvent.change(screen.getAllByLabelText("Strike")[0], { target: { value: "110" } });
  fireEvent.change(screen.getAllByLabelText("Premium")[0], { target: { value: "4.25" } });
  expect(screen.getByText("$114.25")).toBeDefined();
  expect(screen.queryByText("Max Pain")).toBeNull();
  expect(screen.getByText("Share")).toBeDefined();
  fireEvent.click(screen.getByText("Add leg"));
  expect(screen.getAllByLabelText("Remove leg")).toHaveLength(2);
  expect(vi.mocked(fetch)).toHaveBeenCalledTimes(1);
  expect(Reflect.get(window, "plausible")).toHaveBeenCalledWith("Calculator loaded", { props: { source: "manual" } });
});

it("starts a covered call with shares and counts the downside to zero", () => {
  render(<OptionsCalculator defaultTemplate="covered-call" includeStockLeg />);
  fireEvent.click(screen.getByText("Enter prices manually"));
  enterPrice();
  fireEvent.change(screen.getAllByLabelText("Premium")[0], { target: { value: "3" } });
  expect(screen.getByText("$97.00")).toBeDefined();
  expect(screen.getAllByText(/9,700/).length).toBeGreaterThan(0);
  expect(fetch).not.toHaveBeenCalled();
});

it("does not display a finite risk value for an uncovered short call", () => {
  render(<OptionsCalculator defaultPositionType="short" />);
  fireEvent.click(screen.getByText("Enter prices manually"));
  enterPrice();
  expect(screen.getAllByText("Unlimited")).toHaveLength(2);
  expect(screen.getByText("Net option credit")).toBeDefined();
});

it("opens a shared trade without substituting new terms or requesting prices", async () => {
  const encoded = encodeStrategy({ ticker: "ABC", underlyingPrice: 100, stockLeg: null, legs: [{
    option_type: "call", position_type: "long", strike_price: 265,
    premium: 2, quantity: 1, implied_volatility: 0.4, expiration_date: "2030-01-18",
  }] });
  history.replaceState(null, "", "/?s=" + encoded);
  render(<OptionsCalculator />);
  expect(await screen.findByText("$267.00")).toBeDefined();
  expect(fetch).not.toHaveBeenCalled();
});

it("labels model data and keeps a last trade out of the premium", async () => {
  const data = manualChain("ABC", 100);
  delete data.manual;
  data.modelReferenceDate = "2026-12-24";
  for (const contract of data.expirations[0].calls) contract.last = 99;
  vi.mocked(fetch).mockResolvedValueOnce(Response.json(data));
  render(<OptionsCalculator />);
  search("ABC");
  expect(await screen.findByText(/Massive .*2026-12-24/)).toBeDefined();
  expect(screen.getByText(/Active leg premium .*Model estimate/)).toBeDefined();
  expect(screen.queryByText("$99.00")).toBeNull();
});

it("ignores an older response after a new ticker wins", async () => {
  let complete!: (value: Response) => void;
  vi.mocked(fetch).mockReturnValueOnce(new Promise(resolve => { complete = resolve; }));
  vi.mocked(fetch).mockResolvedValueOnce(Response.json(manualChain("MSFT", 100)));
  render(<OptionsCalculator />);
  search("AAPL");
  search("MSFT");
  await screen.findByText("MSFT");
  complete(Response.json(manualChain("AAPL", 150)));
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(screen.queryByText("AAPL")).toBeNull();
});
