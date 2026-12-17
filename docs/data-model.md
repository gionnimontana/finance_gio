# Data Model

This page summarizes how user identity, persisted portfolio data, and browser-local cache state interact across pages and devices.

## Current State
- A user is identified only by the password they enter on the login page. The backend hashes that password with SHA-256 and uses the hash as the user folder name under `data/users/` or `PFB_DATA_DIR/users/`.
- Each user folder stores two JSON files: `assetsSchema.json` for editable assets and view groups, and `historicalData.json` for monthly portfolio snapshots grouped by view group.
- The backend data root also stores shared `isinRiskCache.json`, `cryptoRiskCache.json`, and `goldRiskCache.json` files outside `users/`, so KID-derived ISIN risk values plus computed crypto and gold risk scores are reused across all accounts on the same server.
- `assetsSchema.json` currently persists `assets`, `viewGroups`, `viewGroupColors`, `riskOverrides`, `prevMonthTotal`, `initYearNetworth`, and the optional `shortHorizon` object. Nothing in `server/` computes `shortHorizon`; `normalizeAssetsSchema()` carries a stored value through every Settings save unchanged (see [portfolio-metrics.md](./portfolio-metrics.md)).
- `viewGroups` is the canonical ordering shared by Settings, Dashboard, and History when those pages render group rows, cards, charts, and tables.
- `historicalData.json` stores monthly entries with `date`, `label`, `total`, and one `{ total }` bucket per schema view group. Live-refresh writes follow the current `viewGroups` list, so custom and renamed groups are captured; group names `date`, `label`, and `total` are skipped because they would collide with entry fields.
- Settings reads and writes assets through `/assets/schema` and group order through `/assets/view-groups`.
- The dashboard keeps these `localStorage` keys: `portfolio` (fast reloads), `portfolioLastSuccessfulSnapshot` plus `portfolioLastUpdate` (refresh-diff baseline), `portfolioLastRefreshDelta` (persisted title mood and elapsed label), and `portfolioProgressBanner` (restored completion banner). Before reusing `portfolio`, the frontend compares its cached `schemaCacheKey` with the backend schema and refreshes when the asset or group shape changed.

## Notes
- Saving assets keeps the existing `viewGroups` list but automatically appends any newly referenced group so ad-hoc regrouping stays valid.
- Saving `viewGroups` can treat one removed group plus one added group as a rename. In that case the backend migrates both asset rows and historical monthly group buckets to the new label before persisting the schema.
- `viewGroupColors` is a per-user `#RRGGBB` map keyed by canonical view-group names. Settings saves the current colors with the group list, carries a selected color through a local rename, and Dashboard and History use the same map for group cards, charts, and History table tints. Schemas without this map retain the built-in deterministic defaults.
- The cache key is derived from the persisted asset rows plus the view-group ordering, so adding, removing, renaming, regrouping, or resizing assets invalidates an older snapshot on the next load.
- Dashboard merges the latest schema group order into cached data before rendering; History fetches the schema and infers group keys only if that fails.
- Partial refresh (any `failures`, or same-schema asset ids missing from the payload even when `failures` is empty): the frontend keeps the last cached rows for the missing assets, leaves `portfolioLastSuccessfulSnapshot` and `portfolioLastUpdate` untouched so the next clean refresh diffs against the last fully successful one, and still shows the error banner. The backend likewise skips the current-month `historicalData.json` write, pinning history to the last clean snapshot.
- `prevMonthTotal` and `initYearNetworth` are derived from saved history during live refreshes (see [portfolio-refresh.md](./portfolio-refresh.md)).
- Account deletion removes the whole user folder; the shared risk caches stay (see [shared-risk-caches.md](./shared-risk-caches.md)). `riskOverrides` feed the badges in [risk-indicators.md](./risk-indicators.md).
- Devices share changes only through the same running backend and data directory; two local `http://localhost:8085` instances share nothing. Open pages are not synchronized in real time: another session sees changes after a reload, a refetching navigation, or a manual dashboard refresh.
- Logout clearing and account deletion's browser-side effects are in [auth-security.md](./auth-security.md).

## Related
- [../server/auth/index.md](../server/auth/index.md)
- [../server/api/index.md](../server/api/index.md)
- [../view/assets/index.md](../view/assets/index.md)
- [../view/dashboard/index.md](../view/dashboard/index.md)
- [../view/history/index.md](../view/history/index.md)
- [./shared-risk-caches.md](./shared-risk-caches.md)
- [./portfolio-metrics.md](./portfolio-metrics.md)
- [./portfolio-refresh.md](./portfolio-refresh.md): which refresh paths write history and baselines
- [./auth-security.md](./auth-security.md)
- [./risk-indicators.md](./risk-indicators.md)
- [./deploy-runtime.md](./deploy-runtime.md): proxied route allowlist
