/**
 * Resolve 1-7 crypto risk scores from Yahoo Finance daily history through the shared fetch-first runtime.
 */
const { calculateAnnualizedVolatility } = require('./marketRisk');
const { createYahooRiskScraper } = require('./yahooRiskScraper');

/**
 * Normalize a candidate crypto ticker into the shared uppercase representation.
 * @param {string} ticker - Candidate ticker.
 * @returns {string}
 */
const normalizeCryptoTicker = (ticker) => String(ticker || '').trim().toUpperCase();

const scraper = createYahooRiskScraper({
  cacheKeyPrefix: 'crypto-risk:',
  providerName: 'yahoo-finance-risk',
  logPrefix: 'cryptoRiskScraper',
  normalizeId: normalizeCryptoTicker,
});

module.exports = {
  buildCryptoRiskCacheKey: scraper.buildCacheKey,
  calculateAnnualizedVolatility,
  createCryptoRiskProvider: scraper.createProvider,
  cryptoRiskOptionCreator: scraper.optionCreator,
  fetchCryptoRiskScore: scraper.fetchScore,
  normalizeCryptoTicker,
  scoreCryptoRiskFromHistory: scraper.scoreFromHistory,
};
