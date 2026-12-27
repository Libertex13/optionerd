# Strategy Scenario Library

Source material for the interactive scenario walkthroughs that go on each strategy page.
Each entry captures Nacho's scenario as he described it — the dilemma, the trader's thought process, the lesson. Keep these in Nacho's framing; polish happens when they're built into pages.

All 13 strategy pages have a hypothetical exercise. Seven also lead with a reviewed historical replay when the data is available. The player reveals one decision at a time. Historical stock and P/L paths stop at the current decision. The expiry diagram compares possible outcomes at different stock prices for the unchanged position.

Historical replays use Massive daily closes. Each leg can trade at a different time, so a mark can differ from both an executable spread price and the intrinsic payoff. P/L excludes fees and slippage. Confirm redistribution rights before adding market data. Register a replay only after checking all decisions against the source and recording the stock and option closes in leg order in [the review data](../src/lib/scenarios/review.ts). The API returns 503 for missing or changed decision prices. The player then offers a retry and shows a separate XYZ exercise. Never patch a missing close with a model or a prior trade.

For a new strategy, add an XYZ exercise to [the registry](../src/lib/scenarios/registry.ts). Specify the strikes, quantities, four stock prices and annual IV percentages with [hypothetical](../src/lib/scenarios/hypothetical.ts). [Pricing](../src/lib/pricing/scenario.ts) uses Black-Scholes with 28, 21, 7 and 0 calendar days left, a 365-day year, zero interest and dividends and the same IV for each leg at a step. Prices round to cents before multiplication by 100. At expiration the engine uses intrinsic value. Add independent expected values in [the catalog tests](../src/lib/scenarios/review.test.ts) and run `pnpm test run`.

---

## Bull Call Spread

### Canonical scenario: "too fast in your favor"

You put the spread on and the underlying rips in your direction almost immediately. Counterintuitively, this is a problem. The short leg, which still has meaningful time value, has gained a lot of value — so despite the position being profitable overall, you're staring at a big unrealized loss on the short leg.

Now you're stuck waiting for time decay to eat the short leg's extrinsic value so you can realize the profit. But every day you wait, you also risk the stock falling back down and giving the gains back.

**What the user learns** — Even above the upper strike, the short call can carry enough time value to keep the spread below its full width. Compare the remaining upside with the gain a reversal could erase.

### Secondary scenario: legging into the spread

Instead of putting the full spread on day 1, leg in dynamically.

1. Buy a half-size position of the OTM long leg to start.
2. When the underlying rallies to the long strike, add the remaining size ATM to complete the long leg.
3. If the rally continues further, sell the short leg against it to convert the position into a spread.

Done well, you end up with a spread at much better net pricing than putting it on day 1, because you sold the short leg after volatility + price had lifted it.

**What the user learns:** defined-risk structures can be built incrementally rather than assembled at t=0. This is a real trader technique and almost nothing online teaches it.

---

## (Template for future strategies)

### Canonical scenario: "[one-line title]"

[The setup — what trade, what market condition]

[The trajectory — what happens to price, what happens to the position, what the trader is feeling/seeing at each turn]

[The dilemma — what decision the trader faces and why it's not obvious]

**What the user learns:** [the lesson this scenario is designed to teach]

### Secondary scenario: "[one-line title]"

...

---

## Ideas for additional scenarios

- Bull call spread: a third scenario for when the trade goes wrong (stock drops, how to cut vs repair)
- Future strategies could include cash-secured puts, calendars, diagonals, ratio spreads and PMCC.

(Nacho adds scenarios here as he describes them; I translate them into this format.)

---

## Voice and framing notes

- Write from the perspective of a real trader managing a real position, not a textbook.
- Be honest about R/R tradeoffs — if closing early leaves money on the table but reduces risk, say so.
- Dynamic management (scaling in, scaling out, rolling, converting, cutting) is the differentiator — most existing educational content stops at "here's the payoff at expiration." These scenarios are what fills that gap.
- Massive history rolls forward. Keep the source visible and recheck availability before relying on a replay.
