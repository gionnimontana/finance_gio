# Docs Log

Condensed history of notable wiki changes, oldest first. Add new entries at the bottom and keep only durable decisions; drop minor edits when consolidating.

Entry format: `## [YYYY-MM-DD] label | Title` followed by short bullets. Labels: `bootstrap`, `update`, `query`, `lint`.

## [2026-04-24] bootstrap | Create docs wiki
- Created `index.md`, `schema.md`, and this log. `docs/` holds cross-cutting knowledge, not code-structure inventory.

## [2026-05-01] update | Scraper runtime and deploy foundations
- Documented the provider-fallback scraper runtime, stale-cache reuse, low-memory tuning, worker page reuse, and the justETF quote API.
- Documented the deploy flow: versioned JS/CSS, always-revalidated HTML, exact-route Nginx proxying, and a generated release without source markdown.
- Renamed the backend root from `src/` to `server/`.

## [2026-05-21] update | Deploy tooling and Node baseline
- Raised the Node baseline to 24.15.0 across engines, CI, and docs.
- Added `npm run ssh:connect` and `npm run deploy:remote`, a single `.env` / `.env.example`, a templated Nginx include (`site.nginx.template`, rendered from `PFB_DEPLOY_SITE_DOMAIN`), `nginx -t` plus reload, a post-deploy `/health` probe, and a re-exec after `git pull`.
- Unknown app routes redirect to `/login/`; a shared loading overlay masks cold auth handoffs.
- Added `portfolio-metrics.md` (ATH baseline, history title mood).

## [2026-05-26] update | Shared risk indicators
- ISIN `SRI` from KID PDFs, computed crypto and gold `Risk`, and `Other` defaults with per-user overrides, behind `/assets/risk-indicators`.
- Shared on-disk risk caches outside `users/`, with best-effort persistence; Nginx allowlist extended to the new routes.

## [2026-07-17] update | Partial-refresh safeguards and group colors
- Failed or silently partial refreshes keep cached rows, the last-successful baseline, and saved history. Unexpected scraper aborts mark every unresolved asset as failed.
- Added per-user `viewGroupColors`.

## [2026-09-19] update | Performance weather moods
- Added weather and group/asset delta mood bands, the `shortHorizon` payload contract, and clean-refresh delta persistence with an elapsed-time label.
- Added compounded `Avg Monthly Growth` and `Avg Annual Growth` history cards.

## [2026-09-30] update | Wiki restructure
- Added `auth-security.md`, `portfolio-refresh.md`, `risk-indicators.md`, `configuration.md`, and `testing.md`; renamed `frontend-cache.md` to `deploy-runtime.md`; replaced the ISIN-only cache plan with `shared-risk-caches.md`.
- Added `npm run test:server` to `npm test`, the pre-commit hook, and CI.
- Code fixes recorded: password generation uses `crypto.randomInt()`; logout and `401` clear every per-user dashboard cache; history writes follow the schema's view groups.
- Recorded that nothing in `server/` populates `shortHorizon`.

## [2026-10-30] update | Scraper behavior changes
- Gold volatility is annualized with $\sqrt{252}$ (crypto stays $\sqrt{365}$).
- Scrape passes are queued per caller, fixing spurious first-refresh failures when cold risk caches overlapped.
- justETF KID discovery tries the `en`, `it`, `de`, and `fr` profile pages, with a direct WisdomTree KID fallback.

## [2026-11-28] update | Risk family table and Yahoo risk factory
- Documented the shared `createYahooRiskScraper` factory, single-pass risk resolution, and table-driven cache hydration.

## [2026-12-17] lint | Wiki health check
- Verified routes, env vars, thresholds, word-list entropy, and Node baseline against code; found no contradictions or missing concept pages.
- Updated the PRIIPs reform note in `risk-indicators.md`: Parliament adopted its position on 12 November 2026 and the rules apply 18 months after publication.
- Merged duplicated partial-refresh, `shortHorizon`, and risk-scoring notes into one place each, and added missing cross-references.
- `server-health-report.md` is gitignored (local-only), so it is deliberately unlinked from the index.
- Condensed this log; earlier lint entries (2026-09-29 to 2026-11-28) are folded into the entries above.

## [2026-12-19] update | Closed-market ISIN estimation
- Documented the proxy-based estimate that replaces stale justETF quotes while the venue is closed in `scraper-runtime.md`, plus the `PFB_ISIN_ESTIMATE_ENABLED` switch in `configuration.md`.
- Added the `estimated` flag (cache entry → scraper result → portfolio details and SSE progress) and the dashboard `*` marker.

## [2026-12-27] update | Bogus holiday quotes
- Documented in `scraper-runtime.md` that justETF quotes dated on non-trading days are replaced by the last session's price, and the 7-day estimate age limit.

## [2026-12-31] update | Stuttgart quote cross-check
- Documented in `scraper-runtime.md` that justETF quotes differing by more than 5% from the Stuttgart listing are replaced by it.
