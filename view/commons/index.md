# Commons

This folder contains the frontend assets shared across every page in the application.

## Files

- [styles.css](./styles.css): Shared layout, sticky desktop header, mobile bottom navigation whose label truncation applies only inside the nav bar, banners, tables, summary-card styling, and the dark full-screen loading overlay used during cold page boots.
- [utils.js](./utils.js): Common auth, fetch, and session helpers including `clearUserSession()` for logout and auth expiry, centralized currency-aware whole-number full-value or compact absolute-value formatting with persisted Settings preferences plus opt-in forced-compact labels and no-currency overrides for exception views, privacy-aware percentage helpers, shared saved-or-default view-group color resolution, shared authenticated assets-schema, history, and asset-risk fetch helpers, shared ATH mood-title helpers plus the `getPerformanceWeatherMood()` and `getProgressGroupDeltaMood()` weather helpers (plus `getProgressAssetDeltaMood()` for asset rows), shared footer utilities (privacy text plus an optional per-page `data-footer-note` line) and banner utilities, and the helper that dismisses the loading overlay only after the first page render is ready.

## Related Docs

- [../../docs/portfolio-metrics.md](../../docs/portfolio-metrics.md): ATH and weather mood band contracts implemented by the shared helpers.
- [../../docs/data-model.md](../../docs/data-model.md): Browser-local password storage, auth headers, and logout behavior.
- [../../docs/auth-security.md](../../docs/auth-security.md): Which keys `clearUserSession()` removes and why display preferences stay.
- [../../docs/deploy-runtime.md](../../docs/deploy-runtime.md): Why the shared loading overlay masks cold-boot auth handoffs.
