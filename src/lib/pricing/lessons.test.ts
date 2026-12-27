import { describe, expect, it } from "vitest";
import {
  calendar, coveredCall, earnings, expectancy, portfolioStress,
  roll, securedPut, spreadBudget, vertical,
} from "@/lib/pricing/lessons";

describe("field guide examples", () => {
  it("distinguishes covered call break-even, cap and crossover", () => {
    expect(coveredCall(98).combined).toBe(0);
    expect(coveredCall(105).combined).toBe(700);
    expect(coveredCall(107).difference).toBe(0);
    expect(coveredCall(120)).toEqual({ shares: 2000, combined: 700, difference: -1300 });
  });

  it("keeps assignment funding separate from net risk", () => {
    expect(securedPut(0, 2)).toEqual({ cash: 19000, credit: 400, profit: -18600 });
    expect(securedPut(94, 1).profit).toBe(100);
    expect(securedPut(100, 1).profit).toBe(200);
  });

  it("realizes the old option loss independent of the replacement credit", () => {
    expect(roll(4, 5)).toEqual({ realized: -250, cashFlow: 100, ifWorthless: 250 });
    expect(roll(4, 2).realized).toBe(-250);
  });

  it("never rounds up a contract to fit the budget", () => {
    expect(spreadBudget(800, 1).count).toBe(2);
    expect(spreadBudget(800, 0.95)).toEqual({ loss: 405, count: 1, total: 405 });
    expect(spreadBudget(100, 1).count).toBe(0);
  });

  it("calculates a two-outcome average and break-even", () => {
    expect(expectancy(80, 500).average).toBe(-20);
    expect(expectancy(80, 400)).toEqual({ average: 0, breakEven: 80, winsNeeded: 4 });
  });

  it("uses the time value of both legs until expiry", () => {
    expect(vertical(112, 45).profit).toBeLessThan(600);
    expect(vertical(112, 0)).toEqual({ mark: 10, profit: 600, expiryProfit: 600 });
    expect(vertical(108, 0).profit).toBe(400);
    expect(vertical(90, 0).profit).toBe(-400);
  });

  it("counts the calendar credit once and charges for the path to the target", () => {
    expect(calendar(100, 120).finalProfit).toBe(2200);
    expect(calendar(120, 120).finalProfit).toBe(700);
    expect(calendar(120, 100).finalProfit).toBe(-2300);
    expect(calendar(105, 120).firstProfit).toBeGreaterThan(-800);
    expect(calendar(105, 120).firstProfit).toEqual(calendar(105, 85).firstProfit);
  });

  it("can lose on a rally if IV falls", () => {
    expect(earnings(102, 35).profit).toBeLessThan(0);
    expect(earnings(102, 80).profit).toBeGreaterThan(0);
  });

  it("combines the two names at the same shock", () => {
    expect(portfolioStress(5, 3).total).toBe(-200);
    expect(portfolioStress(10, 3).total).toBe(-2200);
    expect(portfolioStress(30, 0).total).toBe(-3000);
  });
});
