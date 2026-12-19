const test = require('node:test')
const assert = require('node:assert/strict')

const scraperCoreModulePath = require.resolve('../../server/scrapers/core')

test('providers returning { value, estimated } flag the asset in results and progress events', { concurrency: false }, async () => {
  delete require.cache[scraperCoreModulePath]
  const scraperCore = require('../../server/scrapers/core')
  scraperCore.resetScraperState()

  const buildOption = (name, result) => ({
    [name]: { providers: [{ name: `fetch-${name}`, url: `https://example.com/${name}`, fetchValue: async () => result, parseValue: (v) => v }] },
  })
  const progress = []

  try {
    const result = await scraperCore.multipleUrlSelectorScraper(
      [buildOption('ETF', { value: 101.5, estimated: true }), buildOption('BTC', 42000)],
      0,
      true,
      (event) => progress.push(event)
    )

    assert.deepEqual(result.values, { ETF: 101.5, BTC: 42000 })
    assert.deepEqual(result.estimated, ['ETF'])
    assert.deepEqual(progress.map(({ name, estimated }) => [name, estimated]).sort(), [['BTC', false], ['ETF', true]])

    const cached = await scraperCore.multipleUrlSelectorScraper([buildOption('ETF', 1)], 0, false)
    assert.deepEqual(cached.estimated, ['ETF'])
  } finally {
    scraperCore.resetScraperState()
  }
})
