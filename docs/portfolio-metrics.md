# Portfolio Metrics

Summary values and mood bands used by the dashboard and history pages.

## Baselines
- **Distance from ATH** (dashboard): the live total against `allTimeHighTotal`, the highest saved month excluding the current one. Within `±0.005` it shows `At ...`; above it counts as a new high.
- **History title mood:** the latest loaded row against the highest loaded row, not the live total.
- **History growth cards:** with $r = \frac{\text{latest total}}{\text{first total}}$, monthly is $r^{1/\text{months}} - 1$ and annual is $r^{12/\text{months}} - 1$. They show `—` with fewer than two rows or a non-positive total.
- **Year-to-date and previous-month rows:** compare against `initYearNetworth` (last December) and `prevMonthTotal`, recomputed from history on live refreshes.
- **Refresh delta** (title weather mood and progress banner): the latest total against the last fully successful browser refresh, with the elapsed time (`in 5h35m`). Only clean refreshes are persisted, in `portfolioLastRefreshDelta` ([data-model.md](./data-model.md)).

## Mood Bands
Percentages are classified before rounding.

| `getAthMood()`, distance from ATH | Icon |
| --- | --- |
| `>= 0` | 🤩 |
| `<= -50` / `<= -35` / `<= -20` / `<= -10` / `<= -2` | 😭 / 😢 / 😟 / 😬 / 🙂 |
| otherwise | 😎 |

| Weather, refresh delta | Icon |
| --- | --- |
| `<= -10` / `<= -5` / `<= -2` / `<= -1` / `< -0.25` | ☠️ / 💥 / 🌪️ / ⛈️ / 🌧️ |
| `<= 0.25` | 🌤️ |
| `< 1` / `< 4` / `< 10` / otherwise | ☀️ / 🌞 / 🌈 / 🦄 |

The portfolio, group, and asset weather helpers share these boundaries. Without a usable baseline the portfolio shows a neutral 🌤️ labelled unavailable, while groups and assets show no mood.

## Notes
- `shortHorizon` is legacy: its dashboard row was removed on 2026-10-10. The backend still passes a stored value through, but no UI reads it.

## Related
- [../server/scripts/portfolio/index.md](../server/scripts/portfolio/index.md)
- [../view/dashboard/index.md](../view/dashboard/index.md)
- [../view/history/index.md](../view/history/index.md)
- [./data-model.md](./data-model.md)
- [./portfolio-refresh.md](./portfolio-refresh.md): when summary baselines and history are recomputed