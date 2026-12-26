# Calculator release checks

The public site runs with portfolio and pricing disabled by default. Keep both NEXT_PUBLIC_ENABLE_PORTFOLIO and NEXT_PUBLIC_ENABLE_PRICING unset or false for the public build. Existing subscribers can still reach the billing portal in Account.

## Price sources

- Nasdaq supplies delayed chains. OptionWatch is a last fallback when a valid stock price is available. Midpoints require a positive bid and a non-crossed ask.
- If Nasdaq is unavailable, the calculator can use Massive's previous stock close, selected contracts and IV. This path is limited to four pages within 60 days and drops a potentially incomplete final expiry. It supplies no executable prices. The calculator shows a date and a model label. Portfolio marks do not use this fallback.
- A Nasdaq timeout, access denial, rate limit or server failure pauses new Nasdaq calls across chain and stock requests for one minute by default. A fresh request after the cooldown retries the provider. A missing symbol does not trigger a market-wide pause.
- The stock quote endpoint labels a previous close with X-Quote-Source set to massive-prev-close and includes the bar date in asOfDate. Unavailable changes are null.
- Without market data, manual entry works from the underlying card. Premium overrides stay fixed as spot and IV change. Shared links open as editable snapshots.

## Checks after deployment

1. Confirm the homepage, strategy pages and sitemap omit pricing. Check that /pricing returns 404.
2. Check /api/options/chain?ticker=AAPL and repeat for SPY, NVDA and TSLA. Inspect the X-Quote-Source header. A massive-model response must include modelReferenceDate and complete expirations.
3. Enter a manual covered call with 100 shares at $100, a $105 strike and $3 premium. Check for a $97 break-even, $800 max profit and $9,700 downside. Reopen its share link and check the same terms.
4. Check the [reviewed examples](strategy-scenarios.md). Missing historical data should leave the calculator usable.
5. Check the following custom event names in the Plausible dashboard for optionerd.com. Add matching goals if absent. The tracker sends no trade values as event properties.

| Event | Trigger |
| --- | --- |
| Calculator loaded | A position is built from a ticker or manual stock price |
| Calculator edited | First input change in the leg editor after loading |
| Chain unavailable | A chain request fails |
| Trade shared | The clipboard write succeeds |
| Shared trade opened | A shared position is restored |
| Scenario explored | A chart decision marker is selected |
| Scenario unavailable | The replay request fails |
