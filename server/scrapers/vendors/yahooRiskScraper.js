/**
 * Factory for fetch-only 1-7 risk scrapers backed by Yahoo Finance daily history (crypto and gold share it).
 */
const yahooFinance = require('./yahooFinance');
const { scoreRiskFromHistory } = require('./marketRisk');

const RISK_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const HISTORY_OPTIONS = { interval: '1d', range: '1y' };
const SCORING_CONFIG = {
  volatilityThresholds: [0.2, 0.35, 0.5, 0.65, 0.85, 1.05],
  maxDrawdownThresholds: [0.1, 0.2, 0.3, 0.45, 0.6, 0.75],
  volatilityLookbackDays: 90,
  maxDrawdownLookbackDays: 365,
};

/**
 * Build the cache-key, scoring, provider, and option helpers for one Yahoo-backed risk family.
 * @param {{
 *   cacheKeyPrefix: string,
 *   providerName: string,
 *   logPrefix: string,
 *   normalizeId: (id: string) => string,
 *   resolveSymbol?: (normalizedId: string) => string,
 *   quoteSuffix?: string,
 *   periodsPerYear?: number
 * }} config - Family-specific behavior.
 * @returns {{
 *   normalizeId: (id: string) => string,
 *   buildCacheKey: (id: string) => string,
 *   scoreFromHistory: (closes: number[]) => number,
 *   fetchScore: (id: string, fetchImpl?: typeof fetch) => Promise<number>,
 *   createProvider: (id: string) => object,
 *   optionCreator: (id: string) => Object<string, { cacheTtlMs: number, providers: object[] }>
 * }}
 */
const createYahooRiskScraper = ({
  cacheKeyPrefix,
  providerName,
  logPrefix,
  normalizeId,
  resolveSymbol = (normalizedId) => normalizedId,
  quoteSuffix,
  periodsPerYear,
}) => {
  const chartOptions = quoteSuffix === undefined ? HISTORY_OPTIONS : { ...HISTORY_OPTIONS, quoteSuffix };
  const scoringConfig = periodsPerYear === undefined ? SCORING_CONFIG : { ...SCORING_CONFIG, periodsPerYear };

  const buildCacheKey = (id) => `${cacheKeyPrefix}${normalizeId(id)}`;
  const scoreFromHistory = (closes) => scoreRiskFromHistory(closes, scoringConfig);

  /**
   * Fetch the Yahoo Finance daily history and convert it into a risk score.
   * @param {string} id - Asset identifier.
   * @param {typeof fetch} [fetchImpl=fetch] - Fetch implementation for tests.
   * @returns {Promise<number>}
   */
  const fetchScore = async (id, fetchImpl = fetch) => {
    const payload = await yahooFinance.fetchYahooFinanceChartPayload(
      resolveSymbol(normalizeId(id)),
      chartOptions,
      fetchImpl
    );
    return scoreFromHistory(yahooFinance.extractYahooFinanceChartCloses(payload));
  };

  /**
   * Build a fetch-only provider config for a risk score.
   * @param {string} id - Asset identifier.
   * @returns {object}
   */
  const createProvider = (id) => {
    const normalizedId = normalizeId(id);

    return {
      name: providerName,
      url: yahooFinance.getYahooFinanceChartUrl(resolveSymbol(normalizedId), chartOptions),
      selectors: ['body'],
      fetchValue: () => fetchScore(normalizedId),
      parseValue: () => {
        throw new Error('Value not found');
      },
      logger: (msg) => console.log(`${logPrefix} - ${msg}`),
      waitUntil: 'domcontentloaded',
      navigationTimeoutMs: 2500,
      selectorTimeoutMs: 1000,
      waitForSelector: false,
      blockResources: false,
    };
  };

  /**
   * Create the scraping config needed to resolve a risk score.
   * @param {string} id - Asset identifier.
   * @returns {Object<string, { cacheTtlMs: number, providers: object[] }>}
   */
  const optionCreator = (id) => ({
    [buildCacheKey(id)]: {
      cacheTtlMs: RISK_CACHE_TTL_MS,
      providers: [createProvider(id)],
    },
  });

  return {
    normalizeId,
    buildCacheKey,
    scoreFromHistory,
    fetchScore,
    createProvider,
    optionCreator,
  };
};

module.exports = {
  createYahooRiskScraper,
};
