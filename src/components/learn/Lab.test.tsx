// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Lab } from "@/components/learn/Lab";
import { DecisionJournal } from "@/components/learn/DecisionJournal";

afterEach(cleanup);

it("updates both calendar snapshots and restores the original path", () => {
  render(<Lab id="calendar" />);
  expect(screen.getByText("$2,200")).toBeTruthy();
  fireEvent.change(screen.getByRole("slider", { name: "Stock at first expiry" }), {
    target: { value: "120" },
  });
  expect(screen.getByText("$700")).toBeTruthy();
  expect(screen.getByText("$1,500")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Reset" }));
  expect(screen.getByText("$2,200")).toBeTruthy();
});

it("allows a blank worksheet and tracks completed prompts independently", () => {
  render(<DecisionJournal />);
  expect(screen.getByRole("button", { name: "Download worksheet" })).toBeTruthy();
  const inputs = screen.getAllByRole("textbox");
  fireEvent.change(inputs[0], { target: { value: "   " } });
  expect(screen.getByText("0 of 5 filled in")).toBeTruthy();
  for (const input of inputs) fireEvent.change(input, { target: { value: "Example" } });
  expect(screen.getByRole("button", { name: "Download plan" })).toBeTruthy();
});
