# Risk Indicators

The 1-7 risk badges shown on dashboard assets, where each value comes from, and how it relates to the regulatory PRIIPs summary risk indicator.

## Current State
- `GET /assets/risk-indicators?refresh=<bool>` returns `{ values: { [assetId]: { value, label } }, failures: [assetId] }` for the current user's schema. The legacy `GET /assets/isin-risk` returns only the ISIN slice as plain numbers.
- Each family is resolved independently and merged:

| Asset class | Label | Source |
| --- | --- | --- |
| `Isin` | `SRI` | Parsed from the product's PRIIPs KID PDF. |
| `Crypto` | `Risk` | Computed from Yahoo Finance daily closes for `<ticker>-EUR`. |
| `Gold` | `Risk` | Computed from Yahoo Finance `GC=F` (COMEX gold futures, USD). |
| `Other` | `Risk` | Default `1`, replaced by a per-user integer override from `assetsSchema.riskOverrides`. |

- Scraped families resolve in one scraper pass with one retry, and cache for 24 hours in memory and in the [shared cache files](./shared-risk-caches.md).
- The dashboard loads badges after the portfolio renders, plus group and portfolio averages weighted by each asset's `total` (one decimal; assets without a value or positive total are skipped).

## KID Discovery
- KID links are searched on the justETF `en`, `it`, `de`, and `fr` profile pages in order (the `en` page no longer lists documents), then on the issuer's page. `GB00BJYDH287` has a direct WisdomTree KID fallback because the issuer pages block server fetches.
- The parser recognizes English and Italian wording only, so a KID found in German or French fails.

## Computed Crypto And Gold Risk
- From one year of daily closes: annualized volatility over the last 90 returns ($\sqrt{365}$ crypto, $\sqrt{252}$ gold) and max drawdown over up to 365 closes. Each is bucketed and the higher score wins. Lookbacks count closes, so 90 gold closes span about four months.
- Inclusive upper bounds for scores 1-6 (above scores 7): volatility `0.20, 0.35, 0.50, 0.65, 0.85, 1.05`; drawdown `0.10, 0.20, 0.30, 0.45, 0.60, 0.75`.
- Gold scoring uses USD futures although the price is EUR per gram (goldpreis.de), so it ignores EUR/USD.
- Both families are configurations of `createYahooRiskScraper`.

## Computed Scores Versus PRIIPs SRI
- The SRI is regulatory (Delegated Regulation (EU) 2017/653, Annex II): a market risk class from the volatility equivalent to a 97.5% value-at-risk over the recommended holding period (Category 2: up to 5 years of log returns, at least 2 years daily, Cornish-Fisher), combined with a credit risk measure and smoothed over four months.
- The computed `Risk` is a project heuristic with no holding period, credit component, or smoothing, so it reacts much faster. Compare the two in direction only; the portfolio average mixes both.

## Sources
- [Commission Delegated Regulation (EU) 2017/653, Annex II](https://www.legislation.gov.uk/eur/2017/653/annex/II/2020-12-31) (point-in-time copy of the EU text as of 31 December 2020; check EUR-Lex for the current consolidated EU version).
- [Delegated Regulation (EU) 2021/2268](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32021R2268) amends this RTS only for performance scenarios, cost indicators, past performance, and multi-option products (plus Category 1 SRI narratives), so the MRM summary above still holds.
- [PRIIPs KID reform status](https://www.europarl.europa.eu/legislative-train/package-savings-and-investments-union-%28siu%29/file-retail-investment-strategy-key-information-document): Parliament adopted its first-reading position on 12 November 2026 (mandatory "product at a glance" table, electronic KID by default); the rules apply 18 months after publication (no Official Journal publication found as of 2026-12-31). The new layout may break KID PDF parsing, so recheck the parser then.
- [CME Group gold futures contract specs](https://www.cmegroup.com/markets/metals/precious/gold.contractSpecs.html)

## Related
- [../server/scripts/index.md](../server/scripts/index.md)
- [../server/scrapers/vendors/index.md](../server/scrapers/vendors/index.md)
- [../view/dashboard/index.md](../view/dashboard/index.md)
- [./data-model.md](./data-model.md): `riskOverrides` persistence
- [./shared-risk-caches.md](./shared-risk-caches.md): on-disk cache files behind the scraped families
- [./scraper-runtime.md](./scraper-runtime.md): TTLs, stale reuse, and failures
