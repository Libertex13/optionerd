import { blackScholesPrice } from "@/lib/pricing/black-scholes";
import { calculateStrategyProfitLossAtExpiry, findBreakEvenPoints } from "@/lib/pricing/payoff";
import type { ModelScenario, ScenarioData, ScenarioPrice } from "@/lib/scenarios/types";
import type { StrategyLeg } from "@/types/options";

export function daysBetween(from: string, to: string) {
  return (Date.parse(to) - Date.parse(from)) / 86_400_000;
}

export function priceModel(config: ModelScenario): ScenarioData {
  const underlying = config.decisions.map(({ date }, i) => ({ date, close: config.model[i].spot }));
  const legPrices = config.legs.map(leg =>
    underlying.map(({ date, close }, i) => {
      const price = blackScholesPrice({
        spotPrice: close,
        strikePrice: leg.strike,
        optionType: leg.type,
        volatility: config.model[i].ivPercent / 100,
        riskFreeRate: 0,
        timeToExpiry: daysBetween(date, leg.expiry) / 365,
      });
      return { date, close: Math.round(price * 100) / 100 };
    }),
  );
  return { source: "hypothetical", config, underlying, legPrices };
}

// Never carry a stale close across dates, even for an intermediate chart point.
function exactPrice(series: ScenarioPrice[], date: string) {
  const price = series.find(point => point.date === date)?.close;
  if (price == null || !Number.isFinite(price)) throw new Error("Missing scenario price");
  return price;
}

export function scenarioPosition({ config, legPrices, underlying }: ScenarioData) {
  const { legs, stockLeg, from } = config;
  const position: StrategyLeg[] = legs.map((leg, i) => ({
    positionType: leg.side,
    optionType: leg.type,
    strikePrice: leg.strike,
    expirationDate: leg.expiry,
    quantity: leg.qty,
    premium: exactPrice(legPrices[i], from),
    impliedVolatility: 0, // Only used for intrinsic payoff.
  }));
  if (stockLeg) {
    position.unshift({
      positionType: stockLeg.side, quantity: stockLeg.qty, entryPrice: stockLeg.entryPrice,
    });
  }

  const rows = position.map((leg, i) => {
    const option = "premium" in leg;
    const label = option ? `${leg.strikePrice}${leg.optionType === "call" ? "C" : "P"}` : "shares";
    return {
      label, side: leg.positionType, quantity: leg.quantity,
      entry: option ? leg.premium : leg.entryPrice,
      units: (leg.positionType === "long" ? 1 : -1) * leg.quantity * (option ? 100 : 1),
      series: option ? legPrices[i - (stockLeg ? 1 : 0)] : underlying,
    };
  });

  const entryValue = rows.reduce((total, row) => total + row.entry * row.units, 0);
  const payoff = (price: number) => calculateStrategyProfitLossAtExpiry(position, price);
  const strikes = legs.map(leg => leg.strike);
  const boundaries = [0, ...new Set(strikes), Math.max(...strikes) * 2].sort((a, b) => a - b);
  const breakEvens = findBreakEvenPoints(boundaries.map(underlyingPrice => ({
    underlyingPrice, ...payoff(underlyingPrice),
  })));

  function snapshot(date: string) {
    const spot = exactPrice(underlying, date);
    const expiry = payoff(spot);
    const marks = rows.map(({ series, ...row }, i) => {
      const mark = exactPrice(series, date);
      return {
        ...row, mark, pnl: mark === row.entry ? 0 : Math.round((mark - row.entry) * row.units * 100) / 100,
        expiryPnl: expiry.legProfitLoss[i],
      };
    });
    return {
      date, spot, marks,
      pnl: marks.reduce((total, leg) => total + leg.pnl, 0),
      expiryPnl: expiry.profitLoss,
      dte: daysBetween(date, legs[0].expiry),
      day: daysBetween(from, date),
    };
  }

  return { entryValue, breakEvens, payoff, strikes, snapshot };
}
