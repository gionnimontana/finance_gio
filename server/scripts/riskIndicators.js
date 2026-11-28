/**
 * Resolve persisted and live risk indicators for asset classes that expose a 1-7 badge.
 */
const api = require('../api');
const scrapers = require('../scrapers');
const isinRiskCache = require('../api/isinRiskCache');
const cryptoRiskCache = require('../api/cryptoRiskCache');
const goldRiskCache = require('../api/goldRiskCache');

const RISK_SCRAPER_MAX_RETRIES = 1;
const OTHER_ASSET_DEFAULT_RISK = 1;

/**
 * Scraped risk families: each maps one asset class to its scraper helpers, badge label, and shared on-disk cache.
 */
const SCRAPED_RISK_FAMILIES = [
  {
    assetClass: 'Isin',
    name: 'ISIN',
    label: 'SRI',
    buildCacheKey: scrapers.etfScraper.buildIsinRiskCacheKey,
    optionCreator: scrapers.etfScraper.isinRiskOptionCreator,
    persistEntries: isinRiskCache.persistIsinRiskEntries,
    loadIntoRuntime: isinRiskCache.loadPersistedIsinRiskCacheIntoRuntime,
  },
  {
    assetClass: 'Crypto',
    name: 'crypto',
    label: 'Risk',
    buildCacheKey: scrapers.cryptoRiskScraper.buildCryptoRiskCacheKey,
    optionCreator: scrapers.cryptoRiskScraper.cryptoRiskOptionCreator,
    persistEntries: cryptoRiskCache.persistCryptoRiskEntries,
    loadIntoRuntime: cryptoRiskCache.loadPersistedCryptoRiskCacheIntoRuntime,
  },
  {
    assetClass: 'Gold',
    name: 'gold',
    label: 'Risk',
    buildCacheKey: scrapers.goldRiskScraper.buildGoldRiskCacheKey,
    optionCreator: scrapers.goldRiskScraper.goldRiskOptionCreator,
    persistEntries: goldRiskCache.persistGoldRiskEntries,
    loadIntoRuntime: goldRiskCache.loadPersistedGoldRiskCacheIntoRuntime,
  },
];
const [ISIN_RISK_FAMILY, CRYPTO_RISK_FAMILY, GOLD_RISK_FAMILY] = SCRAPED_RISK_FAMILIES;

/**
 * Convert a numeric indicator map into the shared labeled response shape.
 * @param {Record<string, number>} values - Numeric indicator values keyed by asset id.
 * @param {string} label - Badge label shown in the UI.
 * @returns {Record<string, { value: number, label: string }>}
 */
const labelRiskValues = (values, label) => Object.entries(values || {}).reduce((acc, [assetId, value]) => {
  const numericValue = Number(value);
  if (Number.isFinite(numericValue)) {
    acc[assetId] = { value: numericValue, label };
  }
  return acc;
}, {});

/**
 * Strip the shared labeled shape back to the legacy numeric payload.
 * @param {Record<string, { value?: number }>} values - Shared labeled indicator map.
 * @returns {Record<string, number>}
 */
const toLegacyRiskValues = (values) => Object.entries(values || {}).reduce((acc, [assetId, indicator]) => {
  const numericValue = Number(indicator?.value);
  if (Number.isFinite(numericValue)) {
    acc[assetId] = numericValue;
  }
  return acc;
}, {});

/**
 * Merge multiple risk-indicator states into one route payload.
 * @param {...{ values?: Record<string, { value: number, label: string }>, failures?: string[] }} states - Partial indicator states.
 * @returns {{ values: Record<string, { value: number, label: string }>, failures: string[] }}
 */
const buildRiskIndicatorPayload = (...states) => {
  const values = {};
  const failures = new Set();

  for (const state of states) {
    Object.assign(values, state?.values);
    (Array.isArray(state?.failures) ? state.failures : []).forEach((failure) => failures.add(failure));
  }

  return { values, failures: [...failures] };
};

/**
 * List the non-empty asset ids of one asset class in a schema.
 * @param {{ assets?: unknown[] }} assetsSchema - Current user's assets schema.
 * @param {string} assetClass - Asset class tag stored in the first tuple slot.
 * @returns {string[]}
 */
const getAssetIdsByClass = (assetsSchema, assetClass) => (Array.isArray(assetsSchema?.assets) ? assetsSchema.assets : [])
  .filter((asset) => Array.isArray(asset) && asset[0] === assetClass && typeof asset[1] === 'string' && asset[1].trim())
  .map((asset) => asset[1]);

/**
 * Resolve scraped risk families with a single scraper pass so fetch-only and browser lookups share one worker pool.
 * @param {{ assets?: unknown[] }} assetsSchema - Current user's assets schema.
 * @param {typeof SCRAPED_RISK_FAMILIES} families - Families to resolve.
 * @param {boolean} refresh - Whether to bypass fresh scraper cache entries.
 * @returns {Promise<{ values: Record<string, { value: number, label: string }>, failures: string[] }>}
 */
const resolveScrapedRiskIndicators = async (assetsSchema, families, refresh) => {
  const requests = families
    .map((family) => ({ family, assetIds: getAssetIdsByClass(assetsSchema, family.assetClass) }))
    .filter(({ assetIds }) => assetIds.length);

  if (!requests.length) {
    return { values: {}, failures: [] };
  }

  const optionsByCacheKey = new Map();
  const targetsByCacheKey = new Map();
  for (const { family, assetIds } of requests) {
    for (const assetId of assetIds) {
      const cacheKey = family.buildCacheKey(assetId);
      if (!optionsByCacheKey.has(cacheKey)) {
        optionsByCacheKey.set(cacheKey, family.optionCreator(assetId));
        targetsByCacheKey.set(cacheKey, { label: family.label, assetIds: [] });
      }
      targetsByCacheKey.get(cacheKey).assetIds.push(assetId);
    }
  }

  const scraperResult = await scrapers.multipleScraper([...optionsByCacheKey.values()], RISK_SCRAPER_MAX_RETRIES, refresh);
  requests.forEach(({ family, assetIds }) => family.persistEntries(assetIds));

  const values = {};
  for (const [cacheKey, value] of Object.entries(scraperResult.values)) {
    const target = targetsByCacheKey.get(cacheKey);
    for (const assetId of target?.assetIds || []) {
      Object.assign(values, labelRiskValues({ [assetId]: value }, target.label));
    }
  }

  return {
    values,
    failures: scraperResult.failures.flatMap((cacheKey) => targetsByCacheKey.get(cacheKey)?.assetIds || [cacheKey]),
  };
};

/**
 * Seed the scraper runtime with every shared on-disk risk cache.
 * @returns {Array<{ name: string, count: number }>} Hydrated entry counts per family.
 */
const loadPersistedRiskCachesIntoRuntime = () => SCRAPED_RISK_FAMILIES.map((family) => ({
  name: family.name,
  count: family.loadIntoRuntime(),
}));

/**
 * Resolve the summary risk indicator for every ISIN asset in the current schema.
 * @param {string} passwordHash - The hashed password identifying the user.
 * @param {boolean} refresh - Whether to bypass fresh scraper cache entries.
 * @returns {Promise<{ values: Record<string, { value: number, label: string }>, failures: string[] }>}
 */
const getIsinRiskIndicators = async (passwordHash, refresh) => resolveScrapedRiskIndicators(
  await api.getAssetsSchema(passwordHash),
  [ISIN_RISK_FAMILY],
  refresh
);

/**
 * Resolve the automatic risk score for every crypto asset in the current schema.
 * @param {string} passwordHash - The hashed password identifying the user.
 * @param {boolean} refresh - Whether to bypass fresh scraper cache entries.
 * @returns {Promise<{ values: Record<string, { value: number, label: string }>, failures: string[] }>}
 */
const getCryptoRiskIndicators = async (passwordHash, refresh) => resolveScrapedRiskIndicators(
  await api.getAssetsSchema(passwordHash),
  [CRYPTO_RISK_FAMILY],
  refresh
);

/**
 * Resolve the automatic risk score for every gold asset in the current schema.
 * @param {string} passwordHash - The hashed password identifying the user.
 * @param {boolean} refresh - Whether to bypass fresh scraper cache entries.
 * @returns {Promise<{ values: Record<string, { value: number, label: string }>, failures: string[] }>}
 */
const getGoldRiskIndicators = async (passwordHash, refresh) => resolveScrapedRiskIndicators(
  await api.getAssetsSchema(passwordHash),
  [GOLD_RISK_FAMILY],
  refresh
);

/**
 * Build default and manual risk values for "Other" assets in a schema.
 * @param {{ assets?: unknown[], riskOverrides?: Record<string, unknown> }} assetsSchema - Current user's assets schema.
 * @returns {{ values: Record<string, { value: number, label: string }>, failures: string[] }}
 */
const buildOtherRiskIndicators = (assetsSchema) => {
  const otherAssetIds = getAssetIdsByClass(assetsSchema, 'Other');
  const values = Object.fromEntries(otherAssetIds.map((assetId) => [assetId, OTHER_ASSET_DEFAULT_RISK]));

  for (const [assetId, value] of Object.entries(assetsSchema?.riskOverrides || {})) {
    const numericValue = Number(value);
    if (assetId in values && Number.isInteger(numericValue) && numericValue >= 1 && numericValue <= 7) {
      values[assetId] = numericValue;
    }
  }

  return { values: labelRiskValues(values, 'Risk'), failures: [] };
};

/**
 * Resolve default and manual risk values for "Other" assets in the current schema.
 * @param {string} passwordHash - The hashed password identifying the user.
 * @returns {Promise<{ values: Record<string, { value: number, label: string }>, failures: string[] }>}
 */
const getOtherRiskIndicators = async (passwordHash) => buildOtherRiskIndicators(await api.getAssetsSchema(passwordHash));

/**
 * Resolve all fetchable asset risk indicators for the current schema with one schema read and one scraper pass.
 * @param {string} passwordHash - The hashed password identifying the user.
 * @param {boolean} refresh - Whether to bypass fresh scraper cache entries.
 * @returns {Promise<{ values: Record<string, { value: number, label: string }>, failures: string[] }>}
 */
const getAssetRiskIndicators = async (passwordHash, refresh) => {
  const assetsSchema = await api.getAssetsSchema(passwordHash);

  return buildRiskIndicatorPayload(
    await resolveScrapedRiskIndicators(assetsSchema, SCRAPED_RISK_FAMILIES, refresh),
    buildOtherRiskIndicators(assetsSchema)
  );
};

module.exports = {
  buildRiskIndicatorPayload,
  getAssetRiskIndicators,
  getCryptoRiskIndicators,
  getGoldRiskIndicators,
  getIsinRiskIndicators,
  getOtherRiskIndicators,
  loadPersistedRiskCachesIntoRuntime,
  toLegacyRiskValues,
};
