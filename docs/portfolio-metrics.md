# Portfolio Metrics

This page explains the cross-cutting summary values shared across the dashboard and history views, especially the saved all-time-high baseline.

## Current State
- The backend portfolio builder returns `total`, `allTimeHighTotal`, and `allTimeHighLabel` in dashboard portfolio payloads.
- The dashboard `Distance from ATH` summary compares the current portfolio total against the highest saved historical entry before the current month. Current-month history rows are ignored so an in-progress month does not redefine the saved benchmark.
- When the current total matches the saved ATH within the frontend rounding threshold (`±0.005`), the dashboard shows `At ...` instead of a delta. Values above the saved historical ATH still render as positive and update the title mood as a new high versus saved history.
- The history page title mood is separate from the live dashboard summary. It compares the latest loaded history row against the highest total inside the loaded history dataset, so it reflects the monthly history view rather than the live portfolio fetch.
- The history `Avg Monthly Growth` summary card is a compounded monthly rate over the loaded history: $\left(\frac{\text{latest total}}{\text{first total}}\right)^{1/\text{months}} - 1$. It renders `—` when the first or latest total is not positive or when fewer than two monthly rows exist.
- The history `Avg Annual Growth` summary card annualizes the same compounded rate: $\left(\frac{\text{latest total}}{\text{first total}}\right)^{12/\text{months}} - 1$, sharing the same baseline fallback.
- `prevMonthTotal` and `initYearNetworth` live in `assetsSchema.json` and are recomputed from saved history on live refreshes ([portfolio-refresh.md](./portfolio-refresh.md)).
- The optional `shortHorizon` object (`currentTotal`, `previousTotal`, `horizon`, optional unrounded `percentage`) drives only the dashboard's short-horizon overview row, never the refresh banner or title mood. The backend passes through whatever `assetsSchema.json` stores (default `null`) and nothing computes it, so the row shows its unavailable state unless set externally. The frontend never substitutes monthly, year-to-date, or partial-stream totals when it is absent.
- The dashboard title mood and `progress_delta` percentage compare the latest total against the last fully successful browser refresh total: $\frac{\text{latest total} - \text{previous total}}{\text{previous total}} \times 100$. The banner also appends a compact elapsed label such as `in 5h35m` (or `in 2d3h`) measured between the previous and latest successful refresh timestamps. A clean completion persists its source totals plus the `baselineUpdatedAt` and `refreshedAt` timestamps in `portfolioLastRefreshDelta`, keyed to the displayed current total, so the title keeps the latest-refresh mood and elapsed label after reload. A partial refresh shows its in-memory delta but does not replace the saved clean-refresh summary (see [data-model.md](./data-model.md)).
- Portfolio weather bands (`getPerformanceWeatherMood()`) are `<= -10`, `<= -5`, `<= -2`, `<= -1`, `< -0.25`, `<= 0.25`, `< 1`, `< 4`, `< 10`, and otherwise, mapping to `☠️`, `💥`, `🌪️`, `⛈️`, `🌧️`, `🌤️`, `☀️`, `🌞`, `🌈`, and `🦄`. Completed group deltas use the same numeric boundaries through the separate `getProgressGroupDeltaMood()` contract and omit a mood when their prior total is absent or zero. Asset rows use `getProgressAssetDeltaMood()` with the same boundaries.
- Both weather helpers classify the unrounded percentage so display rounding never moves a value across a band. A non-finite portfolio percentage renders a neutral `🌤️` labelled as unavailable data rather than a real flat move, while the group helper returns `null` and the summary keeps its `—` placeholder.
- The dashboard title is composed of separate base-title, ATH-mood, and weather-mood spans; both mood spans use `role="img"` with their own `aria-label` and render independently so cached, live, and risk updates never overwrite each other. Completed group summaries append a `progress_group_mood` span after the existing diff, and the persisted completion banner keeps that markup. Each non-failed progress-banner asset row (streaming and completed) appends a `progress_asset_mood` span after its diff using the same bands via `getProgressAssetDeltaMood()`; it is empty when the asset has no prior value.

## Notes
- Older cached dashboard payloads that lack `allTimeHighTotal` or `allTimeHighLabel` trigger a refresh instead of silently rendering incomplete ATH UI.
- The backend regression in `tests/server/portfolio-ath.test.js` guards the rule that saved history before the current month drives the dashboard ATH baseline.
- Dashboard and history both use the shared `getAthMood()` helper for the title icon with different baselines (above). It bands the distance-from-ATH percentage: `>= 0` `🤩`, `<= -50` `😭`, `<= -35` `😢`, `<= -20` `😟`, `<= -10` `😬`, `<= -2` `🙂`, otherwise `😎`.

## Related
- [../server/scripts/portfolio/index.md](../server/scripts/portfolio/index.md)
- [../view/dashboard/index.md](../view/dashboard/index.md)
- [../view/history/index.md](../view/history/index.md)
- [./data-model.md](./data-model.md)
- [./portfolio-refresh.md](./portfolio-refresh.md): when summary baselines and history are recomputed