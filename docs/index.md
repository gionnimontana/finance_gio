# Docs

The LLM-maintained project wiki for cross-cutting knowledge. [schema.md](./schema.md) says what belongs here; code structure lives in [../server/index.md](../server/index.md) and [../view/index.md](../view/index.md).

## Files

- [data-model.md](./data-model.md): User storage, persisted JSON files, view groups and colors, browser-local caches, partial-refresh preservation, and cross-device behavior.
- [shared-risk-caches.md](./shared-risk-caches.md): Shared on-disk ISIN, crypto, and gold risk caches: location, startup hydration, atomic writes, deletion boundaries.
- [portfolio-metrics.md](./portfolio-metrics.md): ATH baseline, mood bands, history growth cards, and the last-refresh delta baseline.
- [deploy-runtime.md](./deploy-runtime.md): Deploy flow, Nginx routing and cache policy, loading overlay, SSH helpers, and the proxied route allowlist.
- [scraper-runtime.md](./scraper-runtime.md): Provider chains, cache TTLs, failure reporting, and low-memory hosts.
- [isin-quotes.md](./isin-quotes.md): justETF quote corrections, Stuttgart cross-check, and closed-market estimates.
- [auth-security.md](./auth-security.md): Password-as-identity model, hashing, header auth, rate limits, CORS, and logout clearing.
- [portfolio-refresh.md](./portfolio-refresh.md): `/portfolio` versus `/portfolio/stream`, SSE events, fallbacks, and history writes.
- [risk-indicators.md](./risk-indicators.md): Risk badges, KID discovery, computed crypto/gold scoring, and PRIIPs SRI.
- [configuration.md](./configuration.md): Every environment variable with defaults.
- [testing.md](./testing.md): `node:test` and Playwright suites, test-mode isolation, hook, and CI.
- [log.md](./log.md): Condensed history of wiki updates.
- [schema.md](./schema.md): Format and maintenance rules for wiki pages.
