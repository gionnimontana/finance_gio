# Docs

This folder contains the LLM-maintained project wiki for cross-cutting knowledge that is useful beyond a single code diff.

## Files

- [data-model.md](./data-model.md): User storage, persisted JSON files, view groups and colors, browser-local caches, partial-refresh preservation, and cross-device behavior.
- [shared-risk-caches.md](./shared-risk-caches.md): Shared on-disk ISIN, crypto, and gold risk caches: location, startup hydration, atomic writes, deletion boundaries.
- [portfolio-metrics.md](./portfolio-metrics.md): ATH baseline, mood bands, history growth cards, and the last-refresh delta baseline.
- [deploy-runtime.md](./deploy-runtime.md): Deploy flow, Nginx routing and cache policy, loading overlay, SSH helpers, and the proxied route allowlist.
- [scraper-runtime.md](./scraper-runtime.md): Provider fallback, KID-derived ISIN risk, computed crypto/gold scoring, cache TTLs, and low-memory tuning.
- [auth-security.md](./auth-security.md): Password-as-identity model, hashing, header auth, rate limits, CORS, and logout clearing.
- [portfolio-refresh.md](./portfolio-refresh.md): `/portfolio` versus `/portfolio/stream`, SSE events, fallbacks, and history writes.
- [risk-indicators.md](./risk-indicators.md): Risk badge families, `Other` overrides, weighted averages, and computed scores versus PRIIPs SRI.
- [configuration.md](./configuration.md): Every environment variable with defaults.
- [testing.md](./testing.md): `node:test` and Playwright suites, test-mode isolation, hook, and CI.
- [log.md](./log.md): Append-only history of wiki updates.
- [schema.md](./schema.md): Format and maintenance rules for wiki pages.

## What Belongs Here

- Architecture notes that span backend and frontend folders.
- Contributor workflows, conventions, and troubleshooting guidance.
- Durable decisions, non-obvious behavior, and other project knowledge worth keeping current.

## What Stays Elsewhere

- [../server/index.md](../server/index.md) and [../view/index.md](../view/index.md) remain the structural entry points for backend and frontend code.
- Folder inventories, file-level behavior, and implementation details should stay in source, comments, JSDoc, or the folder-level `index.md` files unless a cross-cutting wiki page is needed.

## Next Topic Pages

Create a new page in this folder only when the topic will remain useful after the immediate task is done. Start by updating an existing page whenever possible.
