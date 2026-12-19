# Scraper Core

This folder contains the shared browser and fetch orchestration used by the vendor-specific scrapers, plus the deterministic test-mode runtime used by the e2e suite.

## Files

- [index.js](./index.js): Provides single-target and multi-target scraping helpers with ordered provider fallback, bounded concurrency, retry backoff, lazy worker-local page reuse, fetch-only providers for JSON/API sources, TTL-based cache reuse with stale fallback, startup/runtime cache hydration helpers for persisted ISIN, crypto, and gold risk entries, a stable non-headless browser profile for automation-sensitive browser scrapes, structured progress callbacks, deterministic fixture-based execution when `PFB_TEST_MODE=1`, an `estimated` cache flag and result list for provider-reported proxy estimates, unresolved-asset failure propagation after unexpected aborts, and low-memory-safe defaults for deployed Linux hosts.

## Related Docs

- [../../../docs/scraper-runtime.md](../../../docs/scraper-runtime.md): Cross-cutting runtime behavior and deploy tuning.
- [../../../docs/shared-risk-caches.md](../../../docs/shared-risk-caches.md): Startup hydration source for persisted risk entries.
