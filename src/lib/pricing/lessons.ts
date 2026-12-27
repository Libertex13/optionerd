import { blackScholesPrice } from "./black-scholes";

// All examples use unadjusted equity options. Inputs are per share unless labeled.
const multiplier = 100;

export function coveredCall(close: number) {
  const shares = (close - 100) * multiplier;
  const combined = shares + (2 - Math.max(close - 105, 0)) * multiplier;
  return { shares, combined, difference: combined - shares };
}

export function securedPut(close: number, contracts: number) {
  const shares = contracts * multiplier;
  return {
    cash: shares * 95,
    credit: shares * 2,
    profit: shares * (2 - Math.max(95 - close, 0)),
  };
}

export function roll(closeCost: number, newCredit: number) {
  const realized = 150 - closeCost * multiplier;
  return {
    realized,
    cashFlow: (newCredit - closeCost) * multiplier,
    ifWorthless: realized + newCredit * multiplier,
  };
}

export function spreadBudget(budget: number, credit: number) {
  const loss = 500 - Math.round(credit * multiplier);
  const count = Math.floor(budget / loss);
  return { loss, count, total: count * loss };
}

export function expectancy(winRate: number, loss: number) {
  const win = 100;
  return {
    average: (win * winRate - loss * (100 - winRate)) / 100,
    breakEven: (100 * loss) / (win + loss),
    winsNeeded: Math.ceil(loss / win),
  };
}

function call(spotPrice: number, strikePrice: number, days: number, iv = 35) {
  return blackScholesPrice({
    optionType: "call", spotPrice, strikePrice, timeToExpiry: days / 365,
    riskFreeRate: 0, volatility: iv / 100,
  });
}

export function vertical(spot: number, days: number) {
  const mark = call(spot, 100, days) - call(spot, 110, days);
  const atExpiry = Math.min(10, Math.max(spot - 100, 0));
  return { mark, profit: (mark - 4) * multiplier, expiryProfit: (atExpiry - 4) * multiplier };
}

export function calendar(first: number, last: number) {
  // Buy two back calls at $5 each, sell one front call at $2.
  // Assume the near call is closed at intrinsic, with no residual stock.
  const shortCost = Math.max(first - 105, 0);
  const debit = 8;
  return {
    shortCost: shortCost * multiplier,
    firstProfit: (2 * call(first, 105, 30) - shortCost - debit) * multiplier,
    finalProfit: (2 * Math.max(last - 105, 0) - shortCost - debit) * multiplier,
  };
}

export function earnings(spot: number, iv: number) {
  const before = call(100, 100, 8, 80);
  const after = call(spot, 100, 7, iv);
  return { before, after, profit: (after - before) * multiplier };
}

export function portfolioStress(drop: number, spreads: number) {
  // Two stocks start at $100. Both fall by the same percentage.
  const stockLoss = drop * multiplier;
  const payout = Math.min(5, Math.max(0, drop - 5));
  const spreadProfit = (1 - payout) * multiplier * spreads;
  return { stockLoss, spreadProfit, total: spreadProfit - stockLoss };
}
