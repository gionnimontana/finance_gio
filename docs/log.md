# Docs Log

Condensed history of notable wiki changes, oldest first. Add new entries at the bottom and keep only durable decisions; drop minor edits when consolidating.

Entry format: `## [YYYY-MM-DD] label | Title` followed by short bullets. Labels: `bootstrap`, `update`, `query`, `lint`.

## [2026-04-24] bootstrap | Create docs wiki
- `docs/` holds cross-cutting knowledge, not code-structure inventory.

## [2026-05-26] update | Deploy and risk foundations
- Versioned assets with always-revalidated HTML; exact-route Nginx proxying.
- Risk badges with shared on-disk caches outside `users/`.

## [2026-07-17] update | Partial-refresh safeguards
- Partial refreshes keep cached rows, the last clean baseline, and saved history.

## [2026-10-30] update | Scraper correctness
- Scrape passes are queued per caller; gold volatility uses $\sqrt{252}$.

## [2026-12-31] update | ISIN quote reliability
- justETF quotes are corrected for non-trading days, cross-checked with Stuttgart, and estimated while markets are closed.

## [2026-12-31] lint | Wiki health check
- Added `isin-quotes.md`; moved KID discovery and risk scoring to `risk-indicators.md`.
- Removed the stale `shortHorizon` row description (UI removed 2026-10-10).
- Open code gaps, documented but not fixed: German/French KIDs are not parsed; gettex/Tradegate hours are narrower than published; the ETF selector timeout is unused.
- `server-health-report.md` is local-only (gitignored), so it stays unlinked.

## [2026-12-31] update | No expired values on failure
- Failed assets are no longer returned with expired cached values.
