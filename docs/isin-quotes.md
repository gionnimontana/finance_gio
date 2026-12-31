# ISIN Quotes

How an ISIN price is resolved, and when the shown value is an estimate instead of an official quote.

## Current State
`justETFscraper.js` reads `/api/etfs/:isin/quote` (the rendered page can look incomplete or bot-filtered in headless Chromium), then applies in order:

1. **Session check:** a quote dated on a non-trading day (weekends, plus exchange holidays for German venues only) is replaced by the last session's price from `/api/etfs/:isin/performance-chart`. justETF has published bogus holiday prices (+42% on a bitcoin ETP on 2026-12-24/25).
2. **Stuttgart cross-check:** a EUR quote from Yahoo `<ISIN>.SG`, at most 7 days old, replaces justETF's when they differ by more than 5%. justETF can be wrong on trading days too (€14.75 against €10.93 on 2026-12-30). ISINs without that listing stay unchecked.
3. **Closed-market estimate** (`isinEstimate.js`): unless it is a weekday within venue hours and the quote is dated today, the quote is moved by a proxy that still trades. Quotes older than 7 days are never estimated.

`PFB_ISIN_ESTIMATE_ENABLED=0` disables step 3 only.

## Estimate Rules
The first keyword match on the profile's `Index` + `Investment focus` picks the proxy:

| Keywords | Proxy |
| --- | --- |
| Bitcoin / Ether | `BTC-EUR` / `ETH-EUR` |
| Nasdaq | `NQ=F` |
| S&P 500, MSCI World/ACWI, all-world | `ES=F` |
| China, Hang Seng, Hong Kong | `^HSI`, then `MCHI` |
| Japan, Nikkei, TOPIX | `^N225`, then `EWJ` |
| Emerging | `EEM` |

- Moves come from 15-minute Yahoo bars (including pre/post sessions) since the quote; sequential sessions compound.
- USD moves are divided by the EUR/USD move unless the fund name says hedged. Beta is 1, with no fee or tracking correction.
- Money-market, bond, commodity, and unmapped funds (for example European indices) keep the raw quote, as does any estimation failure.

## Estimated Flag
The provider returns `{ value, estimated: true }`. The flag stays on the cache entry, reaches scraper results (`estimated` id list), stream progress events, and portfolio details, and renders as `*` on the dashboard. Otherwise estimates are ordinary values, so history records them.

## Notes
- Venue hours are hardcoded. gettex and Tradegate are set to 08:00–22:00, but [gettex publishes 07:30–23:00](https://www.gettex.de/ueber-gettex/faqs/) for ETFs (checked 2026-12-31), so a live gettex quote between 22:00 and 23:00 is treated as closed.

## Related
- [Vendor adapters](../server/scrapers/vendors/index.md)
- [Scraper runtime](./scraper-runtime.md): caching and failures
- [Portfolio refresh](./portfolio-refresh.md)
- [Configuration](./configuration.md)
