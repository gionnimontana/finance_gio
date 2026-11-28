const test = require('node:test')
const assert = require('node:assert/strict')

const api = require('../../server/api')
const riskIndicators = require('../../server/scripts/riskIndicators')

test('buildRiskIndicatorPayload merges labeled ISIN and crypto indicators into the shared route shape', () => {
  assert.deepEqual(
    riskIndicators.buildRiskIndicatorPayload(
      {
        values: {
          IE00B4L5Y983: { value: 4, label: 'SRI' },
        },
        failures: ['IE00B4L5Y983'],
      },
      {
        values: {
          BTC: { value: 6, label: 'Risk' },
        },
        failures: ['BTC', 'IE00B4L5Y983'],
      },
      {
        values: {
          'physical-gold': { value: 2, label: 'Risk' },
        },
        failures: ['physical-gold'],
      }
    ),
    {
      values: {
        IE00B4L5Y983: { value: 4, label: 'SRI' },
        BTC: { value: 6, label: 'Risk' },
        'physical-gold': { value: 2, label: 'Risk' },
      },
      failures: ['IE00B4L5Y983', 'BTC', 'physical-gold'],
    }
  )
})

test('toLegacyRiskValues strips labels for the compatibility ISIN route', () => {
  assert.deepEqual(
    riskIndicators.toLegacyRiskValues({
      IE00B4L5Y983: { value: 4, label: 'SRI' },
      BTC: { value: 6, label: 'Risk' },
      'physical-gold': { value: 2, label: 'Risk' },
    }),
    {
      IE00B4L5Y983: 4,
      BTC: 6,
      'physical-gold': 2,
    }
  )
})

test('buildRiskIndicatorPayload keeps later states for the same asset id', () => {
  assert.deepEqual(
    riskIndicators.buildRiskIndicatorPayload(
      {
        values: {
          'cash-wallet': { value: 1, label: 'Risk' },
        },
        failures: [],
      },
      {
        values: {
          'cash-wallet': { value: 3, label: 'Risk' },
        },
        failures: [],
      }
    ),
    {
      values: {
        'cash-wallet': { value: 3, label: 'Risk' },
      },
      failures: [],
    }
  )
})

test('getOtherRiskIndicators returns default 1/7 and applies valid overrides for Other assets only', async (t) => {
  const originalGetAssetsSchema = api.getAssetsSchema
  t.after(() => {
    api.getAssetsSchema = originalGetAssetsSchema
  })

  api.getAssetsSchema = async () => ({
    assets: [
      ['Other', 'cash-wallet', 1500, 'Cash Wallet', 'Liquidity'],
      ['Other', 'collectibles', 2000, 'Collectibles', 'Equity'],
      ['Crypto', 'BTC', 0.5, 'Bitcoin Stack', 'Crypto'],
    ],
    riskOverrides: {
      'cash-wallet': 3,
      BTC: 7,
      collectibles: 8,
    },
  })

  assert.deepEqual(
    await riskIndicators.getOtherRiskIndicators('ignored-password-hash'),
    {
      values: {
        'cash-wallet': { value: 3, label: 'Risk' },
        collectibles: { value: 1, label: 'Risk' },
      },
      failures: [],
    }
  )
})

test('getAssetRiskIndicators resolves every scraped family in one scraper pass and merges Other overrides', async (t) => {
  const fs = require('fs')
  const os = require('os')
  const path = require('path')
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pfb-risk-indicators-'))
  const previousDataDir = process.env.PFB_DATA_DIR
  process.env.PFB_DATA_DIR = tempDir

  const modulePaths = [
    '../../server/auth',
    '../../server/api/isinRiskCache',
    '../../server/api/cryptoRiskCache',
    '../../server/api/goldRiskCache',
    '../../server/scripts/riskIndicators',
  ].map((modulePath) => require.resolve(modulePath))
  modulePaths.forEach((modulePath) => delete require.cache[modulePath])

  const freshApi = require('../../server/api')
  const scrapers = require('../../server/scrapers')
  const freshRiskIndicators = require('../../server/scripts/riskIndicators')
  const originalGetAssetsSchema = freshApi.getAssetsSchema
  const originalMultipleScraper = scrapers.multipleScraper

  t.after(() => {
    freshApi.getAssetsSchema = originalGetAssetsSchema
    scrapers.multipleScraper = originalMultipleScraper
    modulePaths.forEach((modulePath) => delete require.cache[modulePath])
    if (previousDataDir === undefined) {
      delete process.env.PFB_DATA_DIR
    } else {
      process.env.PFB_DATA_DIR = previousDataDir
    }
    fs.rmSync(tempDir, { recursive: true, force: true })
  })

  let schemaReads = 0
  freshApi.getAssetsSchema = async () => {
    schemaReads += 1
    return {
      assets: [
        ['Isin', 'IE00B4L5Y983', 10, 'World ETF', 'Equity'],
        ['Crypto', 'btc', 1, 'Bitcoin', 'Crypto'],
        ['Crypto', 'BTC', 2, 'Bitcoin 2', 'Crypto'],
        ['Gold', 'physical-gold', 1, 'Gold', 'Commodities'],
        ['Other', 'cash-wallet', 100, 'Cash', 'Liquidity'],
      ],
      riskOverrides: { 'cash-wallet': 2 },
    }
  }

  const scraperCalls = []
  scrapers.multipleScraper = async (options) => {
    scraperCalls.push(options.map((option) => Object.keys(option)[0]))
    return {
      values: { 'isin-risk:IE00B4L5Y983': 4, 'crypto-risk:BTC': 6 },
      failures: ['gold-risk:physical-gold'],
    }
  }

  assert.deepEqual(await freshRiskIndicators.getAssetRiskIndicators('ignored-password-hash', false), {
    values: {
      IE00B4L5Y983: { value: 4, label: 'SRI' },
      btc: { value: 6, label: 'Risk' },
      BTC: { value: 6, label: 'Risk' },
      'cash-wallet': { value: 2, label: 'Risk' },
    },
    failures: ['physical-gold'],
  })
  assert.equal(schemaReads, 1)
  assert.deepEqual(scraperCalls, [['isin-risk:IE00B4L5Y983', 'crypto-risk:BTC', 'gold-risk:physical-gold']])
})
