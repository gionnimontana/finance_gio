# Scraper Runtime

This page captures the cross-cutting scraper behavior that matters beyond a single code diff.

## Current State
- `server/scrapers/core/index.js` normalizes each asset into an ordered provider chain; providers resolve values through browser automation or direct HTTP fetches, and the in-memory cache is preloaded from the shared risk-cache files on startup.
- A live refresh reuses one Puppeteer browser per pass, creates worker-local pages lazily (fetch-only passes skip page startup), applies a browser-like profile, scrapes with bounded concurrency, retries provider-local failures with backoff, and reuses stale cached values when every provider fails.
- Crypto quotes try Yahoo Finance's chart API (`query1.finance.yahoo.com/v8/finance/chart/:symbol-EUR`) before any browser navigation, then the Yahoo quote page, Young Platform, and XE. The Yahoo adapter's daily-history helpers feed the crypto and gold risk scorers. ETF, gold, validator, and wallet scrapers use the same provider contract, and ISIN risk reuses it with justETF profile discovery plus KID PDF parsing.
- Low-memory hosts (`os.totalmem()` at or below `PFB_SCRAPER_LOW_MEMORY_THRESHOLD_BYTES`) use safer defaults; `deploy.sh` pins production to one concurrent scrape with longer ETF and gold timeouts. On such hosts the main failure mode is timeout pressure, not selector drift.

## Notes
- `refresh=false` serves fresh cache entries until their TTL expires. Expired-but-recent entries can still be reused as stale recovery values when a live scrape fails.
- ISIN, crypto, and gold risk values are written through to shared on-disk caches so they survive restarts; persistence is best-effort. See [shared-risk-caches.md](./shared-risk-caches.md).
- Crypto and gold risk scoring fetch a `1y` range of Yahoo Finance daily closes, score annualized realized volatility over the last 90 closes, score max drawdown over the last 365 closes (effectively the whole fetched year), and keep the higher bucket on a fixed 1-7 scale so the result stays deterministic and fetch-first. Lookbacks count closes, not calendar days: 90 crypto closes span ~90 days, while 90 gold-futures closes span ~4 months of trading days.
- Crypto and gold share `createYahooRiskScraper` (`yahooRiskScraper.js`), so thresholds, lookbacks, and TTL live in one place; each family only supplies its id normalization, symbol, quote suffix, and periods per year. `/assets/risk-indicators` resolves ISIN, crypto, and gold in one merged scraper pass, so fetch-only lookups share the worker pool with ISIN KID lookups.
- Volatility is annualized with $\sqrt{365}$ (crypto, 24/7) or $\sqrt{252}$ (gold, exchange days). Gold history comes from Yahoo `GC=F` (USD) while the live EUR-per-gram quote comes from goldpreis.de, so the gold `Risk` ignores EUR/USD (see [risk-indicators.md](./risk-indicators.md)).
- Both computed scorers bucket each metric with inclusive thresholds for scores 1-6 (anything above scores 7). Annualized volatility thresholds are `0.20, 0.35, 0.50, 0.65, 0.85, 1.05`; max-drawdown thresholds are `0.10, 0.20, 0.30, 0.45, 0.60, 0.75`.
- Default cache windows are 5 minutes fresh and 12 hours stale (`PFB_SCRAPER_CACHE_TTL_MS`, `PFB_SCRAPER_STALE_CACHE_TTL_MS`). ISIN, crypto, and gold risk entries override only the fresh TTL to 24 hours and inherit the 12-hour stale window, so a risk entry older than 12 hours is never reused as stale recovery.
- Scrape passes are serialized through a queue in `server/scrapers/core/index.js`: concurrent callers (for example `/portfolio/stream` and `/assets/risk-indicators` fired together on page load) each wait their turn and receive values for their own asset list. Sharing one in-flight pass between callers made the second caller see another asset set and report spurious failures whenever the 24-hour risk caches were cold.
- The portfolio `failures` list includes assets that ended a scrape pass without any usable value, and the shared runtime now also marks every unresolved asset as failed if an unexpected top-level abort interrupts the refresh before all pending scrapes finish. Stale recovery avoids a hard failure but still represents degraded freshness.
- justETF ETF quotes come from `https://www.justetf.com/api/etfs/:isin/quote`, which avoids the rendered quote shell that can appear incomplete or anti-bot-filtered in headless Chromium. The same vendor adapter first prefers justETF-linked PRIIPs/KID PDFs (trying the `en`, `it`, `de`, and `fr` profile pages in order; see [risk-indicators.md](./risk-indicators.md)), then falls back to issuer-hosted PRIIP KIDs for products whose justETF profile only links out to the issuer, including a direct WisdomTree dataspan KID URL for `GB00BJYDH287` when justETF points at either the `wisdomtree.eu` or `wisdomtree.com` issuer site because those product pages can redirect or block server-side fetches, and recognizes both the original English PRIIPs wording and localized issuer wording such as “Abbiamo classificato questo prodotto al livello N su 7”.
- Parser, fallback, scorer, and cache coverage is described in [testing.md](./testing.md). The deployed systemd unit exports a fixed 2 GB-server profile for concurrency and the six timeouts ([configuration.md](./configuration.md)).

## Related
- [Backend entry point](../server/index.md)
- [Scraper structure](../server/scrapers/index.md)
- [Portfolio orchestration](../server/scripts/portfolio/index.md)
- [Shared risk caches](./shared-risk-caches.md)
- [Deploy runtime and systemd env](./deploy-runtime.md)
- [Risk indicators](./risk-indicators.md): badge families and how computed scores differ from PRIIPs SRI
- [Configuration](./configuration.md): every `PFB_SCRAPER_*` variable and default
- [Portfolio refresh flow](./portfolio-refresh.md): how failures reach the dashboard
- [Testing](./testing.md)
