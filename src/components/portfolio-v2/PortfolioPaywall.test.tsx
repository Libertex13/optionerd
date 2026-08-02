// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { PortfolioPaywall } from "./PortfolioPaywall";
import { NERD_MONTHLY, PORTFOLIO_PITCH } from "@/lib/billing/plan-copy";

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: null, loading: false, signOut: vi.fn() }),
}));

afterEach(cleanup);

describe("PortfolioPaywall", () => {
  it("asks a signed-out visitor to sign in before upgrading", () => {
    render(<PortfolioPaywall signedIn={false} />);
    expect(screen.getByText("Sign in to upgrade")).toBeDefined();
    expect(screen.queryByText("Upgrade to Nerd")).toBeNull();
  });

  it("offers a signed-in visitor the upgrade directly", () => {
    render(<PortfolioPaywall signedIn />);
    expect(screen.getByText("Upgrade to Nerd")).toBeDefined();
  });

  it("shows the price from the shared copy module", () => {
    render(<PortfolioPaywall signedIn />);
    expect(screen.getByText(new RegExp(`\\$${NERD_MONTHLY}/mo`))).toBeDefined();
  });

  it("renders every pitch point", () => {
    render(<PortfolioPaywall signedIn />);
    for (const item of PORTFOLIO_PITCH) {
      expect(screen.getByText(item.title)).toBeDefined();
    }
  });

  it("labels the sample table so it cannot read as the visitor's own data", () => {
    render(<PortfolioPaywall signedIn />);
    expect(screen.getByText("Example — not your positions")).toBeDefined();
  });

  it("makes no claim about connecting to a broker", () => {
    const { container } = render(<PortfolioPaywall signedIn />);
    expect(container.textContent).not.toMatch(/broker/i);
  });
});
