# Scraper Vendors

This folder contains source-specific scraping adapters that translate each upstream site into the shared scraper contract.

## Files

- [beaconchainScraper.js](./beaconchainScraper.js): Exposes beaconcha.in validator-balance providers using the shared selector-list parser contract.
- [yahooRiskScraper.js](./yahooRiskScraper.js): Factory that builds the cache key, scoring, fetch-only provider, and option creator for a Yahoo Finance daily-history risk family; holds the shared thresholds, lookbacks, and 24-hour TTL.
- [cryptoRiskScraper.js](./cryptoRiskScraper.js): Crypto configuration of the Yahoo risk factory (uppercase tickers, `<ticker>-EUR` quotes, 365 periods per year).
- [etherScan.js](./etherScan.js): Builds Etherscan wallet-value providers using the shared selector-list parser contract.
- [goldPriceScraper.js](./goldPriceScraper.js): Resolves the current gold price per gram in EUR from goldpreis.de using table parsing backed by the shared provider contract.
- [goldRiskScraper.js](./goldRiskScraper.js): Gold configuration of the Yahoo risk factory: `GC=F` gold-futures history for every gold asset id, 252 periods per year.
- [isinEstimate.js](./isinEstimate.js): Closed-market price estimator for ISIN quotes: classifies the ETF from its justETF profile (index + investment focus), picks a still-trading Yahoo proxy (index futures, US-listed ETF, BTC/ETH-EUR) and applies its move since the venue close, converted with EUR/USD unless the fund is hedged.
- [justETFscraper.js](./justETFscraper.js): Resolves ETF quote values by ISIN from justETF through the site's quote API (holiday- or weekend-dated prices are swapped for the last session's price from the daily series, cross-checked against the Stuttgart listing on Yahoo, then replaced by an `isinEstimate.js` estimate while the venue is closed) and derives synthetic risk indicators from either justETF-linked KID PDFs (trying the `en`, `it`, `de`, `fr` profile pages in order, since the `en` page no longer lists documents) or issuer-hosted PRIIP KIDs, including a direct WisdomTree dataspan fallback when justETF links the product through supported WisdomTree issuer domains whose HTML pages can block server-side fetches, while keeping the quote path fetch-first.
- [marketRisk.js](./marketRisk.js): Shared volatility, drawdown, and bucket-scoring helpers reused by the non-ISIN risk scorers.
- [xeScraper.js](./xeScraper.js): Exposes XE crypto-to-EUR providers used as the last fallback source.
- [yahooFinance.js](./yahooFinance.js): Exposes Yahoo Finance crypto-to-EUR providers that hit the chart API first and fall back to page parsing only when needed, plus reusable history-fetch helpers consumed by the crypto risk scorer.
- [youngPlatformScraper.js](./youngPlatformScraper.js): Builds the active crypto quote chain, preferring Yahoo Finance's API-first provider stack before Young Platform and XE.

## Related Docs

- [../../../docs/scraper-runtime.md](../../../docs/scraper-runtime.md): Provider fallback, caching, and failures.
- [../../../docs/isin-quotes.md](../../../docs/isin-quotes.md): ISIN quote corrections and closed-market estimates.
- [../../../docs/risk-indicators.md](../../../docs/risk-indicators.md): KID discovery and risk-scoring buckets.
- [../../../docs/shared-risk-caches.md](../../../docs/shared-risk-caches.md): Persistence of the ISIN, crypto, and gold risk results.
