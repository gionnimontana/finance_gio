# Scraper Runtime

Provider chains, caching, failure reporting, and tuning shared by all live scrapes.

## Current State
- `server/scrapers/core/index.js` runs each asset through an ordered provider chain (browser automation or direct HTTP).
- Price sources: ISIN from justETF ([isin-quotes.md](./isin-quotes.md)); crypto from the Yahoo chart API, then the Yahoo quote page, Young Platform, and XE; gold from goldpreis.de. The beaconcha.in and Etherscan adapters are exported and tested but unused by the portfolio.
- A pass launches at most one Puppeteer browser, only when needed, creates worker pages lazily, bounds concurrency, and retries with backoff.
- Passes run one at a time, so concurrent callers (portfolio stream and risk badges on page load) each get results for their own assets. Sharing an in-flight pass caused spurious failures.

## Caching And Failures
- `refresh=false` serves entries within the fresh TTL: 5 minutes, or 24 hours for [risk values](./risk-indicators.md).
- When every provider fails, an entry under 12 hours old (the stale window, also for risk values) is reused without reporting a failure.
- Otherwise the asset is listed in `failures`, as is every unresolved asset if a pass aborts.
- Failed assets are left out of the result `values`, so expired prices and risk scores are never returned. The dashboard can still show its own [last cached row](./data-model.md) for them, and failed refreshes are not written to history.

## Notes
- The Yahoo and justETF JSON endpoints are undocumented; they can change, rate-limit, or block without notice.
- Low-memory hosts get safer defaults, and `deploy.sh` pins production to such a profile ([configuration.md](./configuration.md)). There the main failure mode is timeouts, not selector drift.

## Related
- [Scraper structure](../server/scrapers/index.md)
- [Shared risk caches](./shared-risk-caches.md)
- [Portfolio refresh flow](./portfolio-refresh.md): how failures reach the dashboard
- [Testing](./testing.md)
