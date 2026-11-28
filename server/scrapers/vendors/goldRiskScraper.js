/**
 * Resolve 1-7 physical-gold risk scores from Yahoo Finance daily history through the shared fetch-first runtime.
 */
const { calculateAnnualizedVolatility } = require('./marketRisk');
const { createYahooRiskScraper } = require('./yahooRiskScraper');

const GOLD_MARKET_SYMBOL = 'GC=F';
// COMEX futures only trade on exchange days.
const TRADING_DAYS_PER_YEAR = 252;

/**
 * Normalize a candidate gold asset id into a stable cache-key representation.
 * @param {string} assetId - Candidate asset id.
 * @returns {string}
 */
const normalizeGoldAssetId = (assetId) => String(assetId || '').trim().toLowerCase();

const scraper = createYahooRiskScraper({
  cacheKeyPrefix: 'gold-risk:',
  providerName: 'yahoo-finance-gold-risk',
  logPrefix: 'goldRiskScraper',
  normalizeId: normalizeGoldAssetId,
  resolveSymbol: () => GOLD_MARKET_SYMBOL,
  quoteSuffix: '',
  periodsPerYear: TRADING_DAYS_PER_YEAR,
});

module.exports = {
  buildGoldRiskCacheKey: scraper.buildCacheKey,
  calculateAnnualizedVolatility,
  createGoldRiskProvider: scraper.createProvider,
  fetchGoldRiskScore: (fetchImpl) => scraper.fetchScore(GOLD_MARKET_SYMBOL, fetchImpl),
  goldRiskOptionCreator: scraper.optionCreator,
  normalizeGoldAssetId,
  scoreGoldRiskFromHistory: scraper.scoreFromHistory,
};
