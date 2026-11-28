# Docs Log

This file is an append-only history of notable wiki updates, ordered oldest first. Add new entries at the bottom.

Use one heading per entry:

```md
## [YYYY-MM-DD] update | Short title
- What changed.
- Why it mattered.
```

Supported labels are `bootstrap`, `update`, `query`, and `lint`.

## [2026-04-24] bootstrap | Create docs wiki
- Added the initial `docs/` wiki shell with `index.md`, `schema.md`, and `log.md`.
- Defined `docs/` as the home for cross-cutting project knowledge rather than code-structure inventory.

## [2026-04-30] update | Document data model and cache invalidation
- Added a `docs/data-model.md` topic page that explains password-derived user storage, persisted JSON files, browser-local cache usage, and the requirement for a shared backend when using multiple devices.
- Recorded the dashboard schema-cache invalidation behavior so cross-session asset edits are easier to reason about and troubleshoot.

## [2026-04-30] update | Document scraper fallback runtime
- Added a `docs/scraper-runtime.md` topic page describing ordered provider fallback, cache TTL and stale-value reuse, and the deterministic scraper regression suite.
- Updated the scraper and portfolio structural docs so the new runtime contract and refresh normalization are discoverable from the markdown entry points.

## [2026-05-01] update | Document low-memory scraper tuning
- Extended `docs/scraper-runtime.md` with the deployment guidance for low-memory Linux servers, including the new production scraper env vars and the specific timeout pressure affecting justETF and gold scrapes.
- Updated the scraper core structural doc so the low-memory runtime behavior is discoverable from the backend entry point.

## [2026-05-01] update | Document scraper page reuse
- Updated `docs/scraper-runtime.md` with the worker-local page reuse behavior now used by live scrapes to reduce repeated Puppeteer setup cost on small VPS hosts.
- Refreshed the scraper structural docs so the runtime optimization is discoverable from the backend and docs entry points.

## [2026-05-01] update | Document frontend cache-busting deploy flow
- Added `docs/frontend-cache.md` to capture the production frontend caching strategy: HTML shells always revalidate, JS and CSS URLs are versioned during deploy, and only exact API routes proxy to Express.
- Updated the backend and frontend structural docs so the generated release build and Nginx-owned static cache policy are discoverable from the project entry points.

## [2026-05-01] update | Exclude markdown from generated frontend release
- Updated the frontend release build so `.deploy/view/` omits source markdown navigation docs and contains only deployable frontend files.
- Refreshed the cache/deploy docs so contributors know the `view/` markdown pages stay in source control only and should not be edited in generated output.

## [2026-05-01] update | Rename backend root folder to server
- Renamed the top-level backend folder from `src/` to `server/`, including the Express entrypoint, nested backend modules, and structural navigation docs.
- Updated runtime config, tests, contributor instructions, and wiki links so backend references now resolve through `server/index.md`.

## [2026-05-01] update | Document deploy runtime verification
- Updated `docs/frontend-cache.md` with the deploy-time Node-runtime pinning and post-restart backend health probe that now guard the systemd-managed API service.
- Refreshed `docs/index.md` so the deployment troubleshooting notes are discoverable from the docs entry point.

## [2026-05-01] update | Document headless scraper hardening
- Updated `docs/scraper-runtime.md` with the justETF regression where headless Chromium stopped receiving quote text unless the runtime masked obvious automation signals.
- Refreshed the scraper structural docs so the shared browser-profile hardening and new regression coverage are discoverable from the backend and docs entry points.

## [2026-05-01] update | Switch justETF to quote API
- Updated `docs/scraper-runtime.md` with the justETF quote API path now used in live refreshes, replacing the flaky rendered quote shell for ETF prices.
- Refreshed the scraper structural docs so the shared fetch-only provider path and the justETF API-based ETF scraper are discoverable from the backend and docs entry points.

## [2026-05-21] update | Cross-link metrics and state docs
- Added `docs/portfolio-metrics.md` to define the dashboard ATH baseline, the history title-mood rule, and the persisted summary baselines derived from saved history.
- Expanded `docs/data-model.md` and the structural entry points so state-model, deploy-runtime, scraper-runtime, and portfolio-metrics pages are easier to discover from the README and folder navigation docs.

## [2026-05-21] update | Raise Node runtime baseline
- Updated the repo runtime pins, contributor instructions, and CI workflow from Node 18.19.1 to Node 24.15.0 so local installs, deploys, and e2e automation share the same supported floor.
- Refreshed the deploy/runtime wiki guidance because Puppeteer 25.x now depends on a newer Node baseline than the repo used previously.

## [2026-05-21] update | Add deploy SSH helper
- Added a local-only `npm run ssh:connect` helper that reads deployed-host connection settings from `.env` and keeps the real credential file out of version control.
- Extended the deployment wiki notes so contributors know the tracked example file, strict host-key default, and optional inline-key handling used by the SSH helper.

## [2026-05-21] update | Check in finance nginx extract
- Added `finance.gingergio.it.nginx` by extracting the live `finance.gingergio.it` server block from the deployed host so future include-based Nginx refactors can start from the current production behavior.
- Updated the deploy/runtime wiki notes so contributors know the checked-in file is a local reference until `/etc/nginx/nginx.conf` is changed to include it remotely.

## [2026-05-21] update | Add password fallback to deploy SSH helper
- Extended `npm run ssh:connect` so `.env` can carry `PFB_DEPLOY_SSH_PASSWORD`, letting the helper answer SSH password prompts through a short-lived askpass script when key-based auth is unavailable.
- Updated the deploy helper example and runtime wiki notes so contributors know password auth stays local-only and is cleaned up after each SSH session.

## [2026-05-21] update | Consolidate local env files
- Renamed the SSH helper entrypoint from `npm run ssh:deploy` to `npm run ssh:connect` so the command name matches its purpose more closely.
- Consolidated the documented local configuration around one shared `.env` file and replaced `.env.deploy.example` with `.env.example`.

## [2026-05-21] update | Include nginx config in deploy artifact
- Updated `deploy.sh` so the generated `.deploy/` output now includes `finance.gingergio.it.nginx` alongside the versioned frontend release files.
- Refreshed the deployment wiki notes so contributors know the deploy artifact now carries the checked-in Nginx reference file as well as the static frontend tree.

## [2026-05-21] update | Deploy nginx include file
- Updated `deploy.sh` so deploys now install `finance.gingergio.it.nginx` into `/var/www/finance.gingergio.it/finance.gingergio.it.nginx` on the server, keeping the live include file aligned with the checked-in config.
- Refreshed the finance Nginx reference and deployment wiki notes so contributors know `/etc/nginx/nginx.conf` should include the deployed file instead of embedding the finance server block inline.

## [2026-05-21] update | Re-exec deploy after pull
- Updated `deploy.sh` to restart itself once when `git pull` advances the checked-out commit, so the running deploy process uses the freshly pulled script body and Nginx template instead of continuing with stale pre-pull shell code.
- Extended the frontend deploy wiki notes with the self-reexec behavior because deploy-time script updates are now part of the supported production workflow.

## [2026-05-21] update | Reload nginx after deploy config changes
- Updated `deploy.sh` to validate the rendered finance site include file with `nginx -t` and reload the live `nginx` service after the backend restart so route and cache changes in the checked-in template actually take effect on the server.
- Extended the frontend deploy wiki notes because copying the include file into `/var/www/...` is not enough to change live route handling by itself.

## [2026-05-21] update | Redirect unknown app routes home
- Updated Express and the deployed Nginx template so unknown non-asset app URLs redirect to `/login/` instead of leaving the browser on a dead route or serving the login shell under the wrong path.
- Refreshed the frontend routing wiki notes so contributors know authenticated users still land on `/dashboard/` through the existing login-page handoff.

## [2026-05-21] update | Externalize deploy site domain
- Replaced the checked-in finance Nginx file with `finance-site.nginx.template` and updated `deploy.sh` to render the deploy target paths from `PFB_DEPLOY_SITE_DOMAIN` instead of keeping the production hostname hard-coded in the script and template.
- Added `.env.example` plus refreshed the deploy/runtime wiki notes so contributors know the shared `.env` file now carries the site domain used for deploy-time Nginx rendering.

## [2026-05-21] update | Add remote deploy helper
- Added `npm run deploy:remote`, which reuses the local SSH credentials from `.env` plus `PFB_DEPLOY_APP_PATH` to run `bash ./deploy.sh` from the configured remote app directory.
- Updated the deploy/runtime wiki notes and `.env.example` so the remote repository path is configured explicitly instead of being hard-coded into the helper.

## [2026-05-21] update | Speed up crypto scraper runtime
- Updated the shared scraper runtime to avoid launching Puppeteer pages for fetch-only provider chains, so API-backed scrapes no longer pay browser startup costs.
- Refreshed the scraper wiki notes because Yahoo Finance crypto quotes now use the chart API first and only fall back to browser-backed sources when the fast path fails.

## [2026-05-21] update | Probe deployed domain during deploy
- Updated `deploy.sh` and `finance-site.nginx.template` so deploys now reload Nginx, expose `/health` through the checked-in vhost template, and verify service health at `https://$PFB_DEPLOY_SITE_DOMAIN/health` from the server itself.
- Refreshed the deploy/runtime wiki notes because the post-restart probe now validates the live domain-backed surface instead of curling the backend directly on `127.0.0.1:8085`.

## [2026-05-22] update | Generalize nginx template naming
- Renamed the checked-in Nginx server-block template from `finance-site.nginx.template` to `site.nginx.template` so deploy assets are named generically and no longer finance-specific.
- Updated `deploy.sh` and deploy/runtime wiki references so template rendering and contributor documentation stay aligned with the new generic template name.

## [2026-05-22] update | Document account deletion lifecycle
- Extended `docs/data-model.md` so the password-derived storage notes now cover full user-folder deletion from Settings and the accompanying local logout behavior.
- Refreshed the docs index because the settings flow now includes irreversible account removal alongside the existing per-user JSON persistence model.

## [2026-05-22] update | Mask cold auth handoffs with shared loading overlay
- Added a shared dark loading overlay to the frontend page shells and documented that it now stays visible until login validation or the first protected-page render completes.
- Extended the frontend cache/runtime wiki notes because no-cache navigations still revalidate HTML first, so the cold-boot auth handoff behavior is now an intentional part of the source frontend.

## [2026-05-24] update | Add KID-based ISIN risk scraping
- Extended the justETF scraper so ISIN assets can resolve a Synthetic Risk Indicator by discovering the linked fundinfo KID PDF and parsing its standard PRIIPs risk wording.
- Refreshed the server and scraper docs because the backend now exposes a dedicated authenticated ISIN risk endpoint alongside the existing quote and portfolio flows.

## [2026-05-25] update | Add issuer fallback for ISIN KIDs
- Updated `docs/scraper-runtime.md` with the issuer-hosted PRIIP fallback now used when a justETF profile does not expose a fundinfo-style KID URL, plus the localized wording needed to parse issuer PDFs.
- Refreshed the docs and scraper structural entry points so contributors can find the new ETN fallback path from the wiki index and vendor navigation docs.

## [2026-05-25] update | Record ISIN risk cache plan
- Added a wiki topic page that outlines a minimal shared JSON cache for KID-derived ISIN risk indicators, including its storage location under the backend data root and the reason to keep it outside per-user folders.
- Updated the docs index so the persistent-cache plan is discoverable alongside the existing scraper-runtime and data-model notes.

## [2026-05-26] update | Persist shared ISIN risk cache
- Updated the data-model and scraper-runtime wiki pages to document the new shared `data/isinRiskCache.json` file, which is loaded on server startup and reused across all users on the same backend.
- Refreshed the docs index and the existing ISIN risk cache topic so contributors can find the implemented startup-hydration and atomic write-through behavior from the main wiki entry points.

## [2026-05-26] update | Bypass blocked WisdomTree KID page
- Updated `docs/scraper-runtime.md` with the direct dataspan fallback now used for `GB00BJYDH287`, because the public WisdomTree product page currently returns 403 to the server-side issuer fallback.
- Refreshed the scraper vendor index so the justETF adapter description now mentions the direct issuer-document fallback for blocked WisdomTree pages.

## [2026-05-26] update | Add crypto risk indicators
- Added a generic asset-risk flow that keeps ISIN `SRI` badges and adds fetch-first 1-7 crypto `Risk` badges backed by Yahoo Finance history plus a shared `cryptoRiskCache.json` file.
- Refreshed the backend, frontend, and wiki entry points so contributors can find the new cache modules, crypto risk scraper, generic `/assets/risk-indicators` route, and mixed dashboard badge behavior.

## [2026-05-26] update | Harden shared risk-cache persistence failures
- Documented and implemented best-effort shared risk-cache persistence so disk-write failures are logged without failing risk-indicator API responses.
- Updated backend API docs and scraper-runtime wiki notes so deploy-time permission and filesystem edge cases are discoverable during troubleshooting.

## [2026-05-26] update | Add gold risk indicators
- Extended the generic asset-risk flow so physical gold assets now get fetch-first 1-7 `Risk` badges backed by Yahoo Finance gold-futures history plus a shared `goldRiskCache.json` file.
- Refreshed the backend, frontend, and wiki entry points so contributors can find the gold risk cache module, gold risk scraper, and the dashboard’s mixed ISIN, crypto, and gold badge behavior.

## [2026-05-26] update | Add Other risk defaults and per-user overrides
- Extended the shared asset-risk flow so `Other` assets now always publish a default `Risk 1/7`, while allowing per-user integer `1-7` overrides persisted in `assetsSchema.riskOverrides` and saved through the new authenticated `/assets/risk-overrides` endpoint.
- Refreshed backend/frontend structural docs and the data-model wiki so contributors can find the `Other`-only override rules, settings-table controls, and dashboard weighted-risk behavior updates.

## [2026-05-26] update | Proxy new asset-risk routes in Nginx
- Updated the checked-in site template so production now proxies the generic asset-risk, legacy ISIN-risk, risk-override, and account-deletion endpoints to Express instead of redirecting them into the static app shell.
- Refreshed the frontend deploy/runtime wiki notes because the exact backend route allowlist was lagging behind the server routes and caused remote-only failures after deploy.

## [2026-06-11] update | Preserve cached dashboard rows on failed refresh
- Updated the data-model wiki notes so dashboard refreshes that omit same-schema dynamic assets now document the browser-side cache restoration behavior instead of looking like silent row deletions.
- Refreshed the docs and dashboard entry points because the local `portfolio` snapshot is now part of failed-refresh recovery, not just cold-load rendering.

## [2026-07-08] update | Preserve full-refresh diffs across partial failures
- Extended the dashboard and data-model docs so partial refreshes now document the separate `portfolioLastSuccessfulSnapshot` baseline that keeps grouped diffs and the last-update marker pinned to the last fully successful refresh.
- Updated the backend API notes because current-month history writes now skip partial refresh payloads, preventing stale scraper failures from overwriting the saved monthly snapshot.

## [2026-07-17] update | Harden silent partial refresh recovery
- Extended the dashboard and data-model docs so same-schema asset rows that disappear from a refresh payload are now treated as an implicit partial failure, preventing silent liquidity-only payloads from overwriting the visible cache or the last-successful diff baseline.

## [2026-07-17] update | Persist configurable view-group colors
- Added per-user `assetsSchema.viewGroupColors` values managed from Settings and preserved through simple view-group renames.
- Documented the shared Dashboard and History rendering contract for group cards, charts, and History table tints.
- Updated the scraper runtime notes because unexpected top-level scraper aborts now propagate every still-unresolved asset into the portfolio `failures` list, which keeps the frontend recovery path active even when the refresh dies before explicit per-asset failures are emitted.

## [2026-07-27] update | Health-check wiki links
- Replaced the superseded ISIN-only cache plan page with `docs/shared-risk-caches.md`, covering the current shared ISIN, crypto, and gold risk-cache model.
- Added cross-references from the data-model and scraper-runtime pages, refreshed the docs index, and linked the new topic from the README key wiki list.
- Softened the WisdomTree scraper note so it records the durable direct-document fallback without freezing an external 403 status that can change independently of the code.

## [2026-08-19] update | Accept current WisdomTree issuer domain
- Updated `docs/scraper-runtime.md` so the direct dataspan fallback for `GB00BJYDH287` now records the current `wisdomtree.com` issuer domain alongside the older `wisdomtree.eu` host.
- Refreshed the docs and scraper vendor index entries because the justETF risk-indicator path now matches either supported WisdomTree issuer domain before falling back to the direct KID document.

## [2026-09-19] update | Add percentage-driven performance weather
- Added shared daily/weekly weather and grouped refresh-delta mood contracts, composed accessible dashboard title moods, and persisted completion markup.
- Added the explicit `shortHorizon` payload contract and documented unavailable-baseline behavior so monthly and in-progress totals are not reused as weather percentages.

## [2026-09-21] update | Fix dashboard refresh performance summary
- Made the dashboard title weather mood and progress-banner percentage use the latest total against the last fully successful refresh total.
- Persisted clean refresh source totals so the title mood remains correct after reload while partial refreshes keep their existing baseline safeguards.

## [2026-09-25] update | Compound history average monthly growth
- Changed the history `Avg Monthly Growth` card from a linear average of total growth to the compounded monthly rate across loaded history.
- Documented the formula and its positive-baseline fallback in `docs/portfolio-metrics.md`.

## [2026-09-25] update | Add history average annual growth
- Added an `Avg Annual Growth` summary card on the history page that annualizes the compounded monthly growth rate.
- Documented the annualized formula in `docs/portfolio-metrics.md`.

## [2026-09-28] update | Add elapsed-time label to refresh delta
- The dashboard progress-banner delta now appends a compact `in 5h35m`-style label for the time elapsed since the previous successful refresh.
- Persisted `baselineUpdatedAt` and `refreshedAt` in `portfolioLastRefreshDelta` and documented the behavior in `docs/portfolio-metrics.md`.

## [2026-09-29] lint | Wiki health check
- Linked the orphaned `performance-weather-moods.md` from the docs index, README, and view index, and added a status banner because the plan now diverges from shipped title-mood and progress-delta behavior.
- Recorded that nothing in `server/` populates `shortHorizon`, added the crypto/gold risk bucket thresholds and cache TTL to `scraper-runtime.md`, and added missing cross-references between the deploy, scraper, and structural pages.

## [2026-09-30] lint | Wiki health check against code
- Corrected `data-model.md`: history writes emit fixed `Liquidity`/`Crypto`/`Houses`/`Equity`/`Gold` buckets, Settings saves drop `shortHorizon`, `/portfolio/stream` takes the password as a query parameter, and `logout()` clears only `userPassword` and `portfolio`.
- Corrected `scraper-runtime.md` risk-scoring notes (close-count lookbacks, $\sqrt{365}$ annualization, USD `GC=F` source, non-PRIIPs scale), documented default fresh/stale TTLs and the 12-hour stale window inherited by 24-hour risk entries, and recorded how to run the unwired `tests/server/` `node:test` suite.
- Added `getAthMood()` bands to `portfolio-metrics.md` and missing Related Docs links from the settings, login, commons, and dashboard folder indexes.

## [2026-09-30] update | Fix health-check findings and restructure wiki
- History writes now use one bucket per schema view group, Settings saves keep `shortHorizon`, and `/portfolio/stream` authenticates through the `X-User-Password` header via a `fetch`-based SSE reader; `data-model.md` and `portfolio-metrics.md` now describe the fixed behavior.
- Added `npm run test:server` and wired it into `npm test`, the pre-commit hook, and CI; updated `scraper-runtime.md`, `shared-risk-caches.md`, and the README.
- Renamed `frontend-cache.md` to `deploy-runtime.md` to match its scope, folded the durable weather-mood contract into `portfolio-metrics.md`, and removed the superseded `performance-weather-moods.md` plan.
- Reordered this log oldest-first so new entries are appended at the bottom.

## [2026-09-30] update | Add auth, refresh, risk, configuration, and testing pages
- Added `auth-security.md`, `portfolio-refresh.md`, `risk-indicators.md`, `configuration.md`, and `testing.md` for concepts that were previously scattered or undocumented, and linked them from the index, README, related wiki pages, and folder indexes.
- `logout()` and `401` responses now clear every per-user dashboard cache through `clearUserSession()`, and generated passwords now use `crypto.randomInt()` instead of `Math.random()`.
- Recorded the PRIIPs Annex II market-risk methodology from the regulation text so the computed crypto/gold `Risk` scale is explicitly contrasted with the ISIN `SRI`.

## [2026-09-30] update | Stop dashboard landing refetch for portfolios without Gold/Equity
- The dashboard cache-format check no longer requires `Gold` and `Equity` groups, which made portfolios without those groups (or with a failed Gold/Equity scrape) refetch on every landing.
- Documented the remaining older-format triggers in `portfolio-refresh.md`.

## [2026-10-16] update | justETF KID discovery via localized pages
- Updated `docs/risk-indicators.md` and the vendors index: the justETF `en` profile no longer lists KID documents, so the scraper now tries `en`, `it`, `de`, `fr` pages and falls back to the hardcoded WisdomTree KID URL.

## [2026-10-30] lint | Wiki health check
- Found no orphan pages or cross-page contradictions; verified env vars, routes, thresholds, TTLs, and word-list entropy against code.
- Flagged that the PRIIPs Annex II source in `risk-indicators.md` predates Delegated Regulation (EU) 2021/2268 and needs a recheck against the consolidated text.
- Added the justETF locale fallback to `scraper-runtime.md`, the Express-only legacy redirects to `deploy-runtime.md`, a `shortHorizon` caveat to `data-model.md`, and missing Related links in `risk-indicators.md`.

## [2026-10-30] update | Annualize gold volatility with trading days
- Gold risk now annualizes volatility with $\sqrt{252}$ instead of $\sqrt{365}$; crypto stays at $\sqrt{365}$. Updated `scraper-runtime.md` and `risk-indicators.md`.
- Closed the documented gold overstatement gap. The EUR-Lex recheck of Delegated Regulation 2021/2268 remains open (EUR-Lex returns a bot challenge to automated fetches).

## [2026-10-30] update | Queue concurrent scrape passes
- Documented in scraper-runtime.md that scrape passes are queued per caller instead of sharing one in-flight result.
- Fixes first-refresh scraper errors when cold risk caches made portfolio and risk-indicator scrapes overlap.

## [2026-11-28] lint | Wiki health check
- Found no orphan pages or contradictions. The index lists every page, and the claimed routes, env vars, and Node baseline match the code.
- Closed the 2021/2268 gap in `risk-indicators.md`: it amends performance, cost, and past-performance rules, not the MRM. Noted the 2026 PRIIPs KID reform as a KID-parser risk.
- Trimmed duplication across `data-model.md`, `deploy-runtime.md`, `scraper-runtime.md`, `shared-risk-caches.md`, and `index.md`; each fact now lives on one page with links. Dropped "now" wording.
- No new pages needed.

## [2026-11-28] update | Risk family table and Yahoo risk factory
- Documented the shared `createYahooRiskScraper` factory, the single-pass risk-indicator resolution, and table-driven cache hydration in `scraper-runtime.md` and `shared-risk-caches.md`.
