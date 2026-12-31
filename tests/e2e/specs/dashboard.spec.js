const { test, expect } = require('@playwright/test')

const { DASHBOARD_USER_PASSWORD, HISTORY_USER_PASSWORD } = require('../fixtures/users')
const { canvasHasPaint, mockRiskIndicators, openAuthenticatedPage, storePassword } = require('../helpers/app')

const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const previousMonthLabel = () => {
  const now = new Date()
  // Day 1 avoids overflow: setMonth() on Dec 31 would yield "Nov 31", which rolls back into December.
  const date = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  return `${monthNames[date.getMonth()]} ${date.getFullYear()}`
}

const defaultSchema = {
  assets: [
    ['Other', 'cash-wallet', 1500, 'Cash Wallet', 'Liquidity'],
    ['Crypto', 'BTC', 0.5, 'Bitcoin Stack', 'Crypto'],
    ['Gold', 'physical-gold', 20, 'Gold Reserve', 'Gold'],
    ['Isin', 'IE00B4L5Y983', 10, 'World ETF', 'Equity'],
  ],
  viewGroups: ['Liquidity', 'Crypto', 'Gold', 'Houses', 'Equity'],
  prevMonthTotal: 22400,
  initYearNetworth: 18000,
}

const defaultSchemaCacheKey = JSON.stringify({
  assets: defaultSchema.assets,
  viewGroups: defaultSchema.viewGroups,
})

const toEventStreamBody = (events) => events.map(({ type, data }) => `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`).join('')

test.beforeEach(async ({ page }) => {
  await mockRiskIndicators(page)
})

test('exports deterministic performance and group weather mood bands', async ({ page }) => {
  await storePassword(page, DASHBOARD_USER_PASSWORD)
  await page.goto('/dashboard/')

  const moods = await page.evaluate(() => ({
    portfolio: [-10, -5, -2, -1, -0.25, 0.25, 1, 4, 10].map(value => [value, window.getPerformanceWeatherMood(value).icon]),
    groups: [Number.NaN, -11, -6, -3, -1.5, -0.5, -0.1, 0.5, 1.5, 6, 11].map(value => [value, window.getProgressGroupDeltaMood(value)?.icon || null]),
    unavailable: window.getPerformanceWeatherMood(Number.NaN),
    assets: [Number.NaN, -11, 0, 11].map(value => window.getProgressAssetDeltaMood(value)?.icon || null),
  }))

  expect(moods.portfolio).toEqual([
    [-10, '☠️'], [-5, '💥'], [-2, '🌪️'], [-1, '⛈️'], [-0.25, '🌤️'],
    [0.25, '🌤️'], [1, '🌞'], [4, '🌈'], [10, '🦄'],
  ])
  expect(moods.groups).toEqual([
    [Number.NaN, null], [-11, '☠️'], [-6, '💥'], [-3, '🌪️'], [-1.5, '⛈️'],
    [-0.5, '🌧️'], [-0.1, '🌤️'], [0.5, '☀️'], [1.5, '🌞'], [6, '🌈'], [11, '🦄'],
  ])
  expect(moods.assets).toEqual([null, '☠️', '🌤️', '🦄'])
  expect(moods.unavailable).toEqual({ icon: '🌤️', label: 'Short-horizon performance data unavailable' })
})

test('streams per-asset progress on the first dashboard load without cache', async ({ page }) => {
  await storePassword(page, DASHBOARD_USER_PASSWORD)

  await page.route(/\/portfolio\?refresh=false$/, route => route.abort('failed'))

  await page.goto('/dashboard/')

  await expect(page.locator('#page_loading')).toBeVisible()
  await expect(page.locator('#progress_banner')).toHaveClass(/visible/)
  await expect(page.locator('#progress_banner')).toHaveClass(/completed/)
  await expect(page.locator('.progress_bar_container')).toBeHidden()
  await expect(page.locator('#progress_counter')).toHaveText('3/3')
  await expect(page.getByTestId('progress-asset-BTC')).toBeVisible()
  await expect(page.getByTestId('progress-asset-IE00B4L5Y983')).toBeVisible()
  await expect(page.getByTestId('progress-asset-physical-gold')).toBeVisible()
  await expect(page.locator('#table_view')).toContainText('20,000')
  await expect(page.getByTestId('dashboard-asset-risk-cash-wallet')).toHaveText('Risk 1/7')
  await expect(page.getByTestId('dashboard-asset-risk-BTC')).toHaveText('Risk 6/7')
  await expect(page.getByTestId('dashboard-asset-risk-physical-gold')).toHaveText('Risk 2/7')
  await expect(page.getByTestId('dashboard-asset-risk-IE00B4L5Y983')).toHaveText('SRI 4/7')
  await expect(page.getByTestId('dashboard-group-risk-Liquidity')).toHaveText('Risk 1/7')
  await expect(page.getByTestId('dashboard-group-risk-Crypto')).toHaveText('Risk 6/7')
  await expect(page.getByTestId('dashboard-group-risk-Gold')).toHaveText('Risk 2/7')
  await expect(page.getByTestId('dashboard-group-risk-Equity')).toHaveText('Risk 4/7')
  await expect(page.getByTestId('overview-portfolio-risk')).toHaveText('Risk 5.4/7')
  await expect(page.locator('#total_value')).toContainText('€23,500')
  await expect(page.locator('#short_horizon_delta_value')).toHaveCount(0)
  await expect(page.locator('#page_loading')).toBeHidden()
  await expect(page.locator('#table_view .group_row').filter({ hasText: 'Crypto:' }).locator('.mainrow .abs_value')).toContainText('€20,000')
  await expect(page.locator('#table_view .group_row').filter({ hasText: 'Crypto:' }).locator('.subrow_value .abs_value')).toContainText('20,000')
  await expect(page.locator('#table_view .group_row').filter({ hasText: 'Crypto:' }).locator('.subrow_value .abs_value')).not.toContainText('€')
  await expect(page.locator('#ath_distance_value')).toContainText('from €22,400')
  await expect(page.locator('#ath_distance_value')).not.toContainText('ATH')
  await expect(page.locator('#ath_distance_value')).toContainText('4.91%')
  await expect(page.locator('#ath_distance_value')).toContainText(previousMonthLabel())
  await expect(page.locator('#ath_distance_value')).toHaveClass(/positive/)
  await expect(page.locator('#dashboard_title')).toContainText('🤩')
})

test('refreshes the dashboard through SSE and updates the summary @smoke', async ({ page }) => {
  await openAuthenticatedPage(page, '/dashboard/', DASHBOARD_USER_PASSWORD)

  await expect(page.locator('#table_view .row')).toHaveCount(4)
  await expect(page.locator('#total_value')).toContainText('€23,500')
  await expect(page.getByTestId('dashboard-asset-risk-cash-wallet')).toHaveText('Risk 1/7')
  await expect(page.getByTestId('dashboard-asset-risk-BTC')).toHaveText('Risk 6/7')
  await expect(page.getByTestId('dashboard-asset-risk-physical-gold')).toHaveText('Risk 2/7')
  await expect(page.getByTestId('dashboard-asset-risk-IE00B4L5Y983')).toHaveText('SRI 4/7')
  await expect(page.getByTestId('dashboard-group-risk-Liquidity')).toHaveText('Risk 1/7')
  await expect(page.getByTestId('dashboard-group-risk-Crypto')).toHaveText('Risk 6/7')
  await expect(page.getByTestId('dashboard-group-risk-Gold')).toHaveText('Risk 2/7')
  await expect(page.getByTestId('dashboard-group-risk-Equity')).toHaveText('Risk 4/7')
  await expect(page.getByTestId('overview-portfolio-risk')).toHaveText('Risk 5.4/7')

  await page.locator('#refresh_button').click()

  await expect(page.locator('#progress_banner')).toHaveClass(/visible/)
  await expect(page.locator('#progress_banner')).toHaveClass(/completed/)
  await expect(page.locator('#progress_counter')).toHaveText('3/3')
  await expect(page.getByTestId('progress-asset-BTC')).toBeVisible()
  await expect(page.getByTestId('progress-asset-IE00B4L5Y983')).toBeVisible()
  await expect(page.getByTestId('progress-asset-physical-gold')).toBeVisible()
  await expect(page.locator('#last_update_value')).not.toHaveText('—')
  await expect(page.locator('#error_banner')).not.toHaveClass(/visible/)
  expect(await canvasHasPaint(page, '#portfolio_chart')).toBeTruthy()

  await page.goto('/assets/')
  await page.locator('#hide_absolute_toggle').check()
  await page.goto('/dashboard/')
  await expect(page.locator('body')).toHaveClass(/hide_absolute/)
  await expect(page.locator('#ath_distance_value')).toContainText('from')
  await expect(page.locator('#ath_distance_value')).not.toContainText('ATH')
  await expect(page.locator('#ath_distance_value')).toContainText('4.91%')
  await expect(page.locator('#ath_distance_value')).toContainText(previousMonthLabel())
  await expect(page.locator('#ath_distance_value')).toHaveClass(/positive/)
  await expect(page.locator('#delta_value')).toContainText('%')
  await expect(page.locator('#delta_value')).not.toContainText('(')
  await expect(page.locator('#ath_distance_value .abs_value')).toHaveCount(2)
  expect(await page.locator('#ath_distance_value .abs_value').evaluateAll(nodes => nodes.every(node => getComputedStyle(node).display === 'none'))).toBeTruthy()
})

test('marks estimated asset, group, and total values with an asterisk', async ({ page }) => {
  const portfolio = {
    schemaCacheKey: defaultSchemaCacheKey,
    total: 1200,
    prevMonthTotal: 1000,
    initYearNetworth: 900,
    failures: [],
    viewGroups: ['Liquidity', 'Equity'],
    Liquidity: { total: 200, details: { 'cash-wallet': { quantity: 1, value: 200, total: 200, displayName: 'Cash Wallet' } } },
    Equity: { total: 1000, details: { IE00B4L5Y983: { quantity: 10, value: 100, total: 1000, displayName: 'World ETF', estimated: true } } },
  }

  await page.route(/\/portfolio\/stream\?refresh=(true|false)$/, route => route.fulfill({
    status: 200,
    contentType: 'text/event-stream',
    body: toEventStreamBody([
      { type: 'progress', data: { assetName: 'World ETF', assetId: 'IE00B4L5Y983', value: 100, estimated: true, assetTotal: 1000, failed: false, index: 1, total: 2, currentPortfolioTotal: 1000 } },
      { type: 'progress', data: { assetName: 'Cash Wallet', assetId: 'cash-wallet', value: 200, estimated: false, assetTotal: 200, failed: false, index: 2, total: 2, currentPortfolioTotal: 1200 } },
      { type: 'complete', data: portfolio },
    ]),
  }))
  await openAuthenticatedPage(page, '/dashboard/', DASHBOARD_USER_PASSWORD)
  await page.locator('#refresh_button').click()
  await expect(page.locator('#progress_banner')).toHaveClass(/completed/)

  await expect(page.locator('.site_footer .site_footer_note')).toContainText('* Estimated value')

  const equityRow = page.locator('#table_view .group_row').filter({ hasText: 'Equity:' })
  await expect(equityRow.locator('.mainrow .estimate_mark')).toHaveText('*')
  await expect(equityRow.locator('.subrow_value .estimate_mark')).toHaveText('*')
  await expect(page.locator('#total_value .estimate_mark')).toHaveText('*')
  await expect(page.getByTestId('progress-asset-IE00B4L5Y983').locator('.estimate_mark')).toHaveText('*')
  await expect(page.getByTestId('progress-asset-cash-wallet').locator('.estimate_mark')).toHaveCount(0)
  await expect(page.locator('#table_view .group_row').filter({ hasText: 'Liquidity:' }).locator('.estimate_mark')).toHaveCount(0)
})

test('shows risk-indicator failures in the shared dashboard error banner', async ({ page }) => {
  await page.unroute(/\/assets\/risk-indicators\?refresh=(true|false)$/)
  await mockRiskIndicators(page, {
    values: {
      BTC: { value: 6, label: 'Risk' },
    },
    failures: ['IE00B4L5Y983'],
  })

  await openAuthenticatedPage(page, '/dashboard/', DASHBOARD_USER_PASSWORD)

  await expect(page.getByTestId('dashboard-asset-risk-BTC')).toHaveText('Risk 6/7')
  await expect(page.locator('#error_banner')).toHaveClass(/visible/)
  await expect(page.locator('#error_list')).toContainText('Risk indicator unavailable for IE00B4L5Y983')
})

test('groups completed refresh progress by view group and shows grouped diffs', async ({ page }) => {
  const cachedPortfolio = {
    total: 21200,
    prevMonthTotal: 22400,
    initYearNetworth: 18000,
    allTimeHighTotal: 22400,
    allTimeHighLabel: previousMonthLabel(),
    schemaCacheKey: defaultSchemaCacheKey,
    viewGroups: defaultSchema.viewGroups,
    Liquidity: {
      total: 1500,
      details: {
        'cash-wallet': { total: 1500, displayName: 'Cash Wallet' },
      },
    },
    Crypto: {
      total: 18000,
      details: {
        BTC: { total: 18000, displayName: 'Bitcoin Stack' },
      },
    },
    Gold: {
      total: 900,
      details: {
        'physical-gold': { total: 900, displayName: 'Gold Reserve' },
      },
    },
    Houses: { total: 0, details: {} },
    Equity: {
      total: 800,
      details: {
        IE00B4L5Y983: { total: 800, displayName: 'World ETF' },
      },
    },
  }

  await page.addInitScript((portfolio) => {
    if (!window.localStorage.getItem('portfolio')) {
      window.localStorage.setItem('portfolio', JSON.stringify(portfolio))
    }
  }, cachedPortfolio)

  await openAuthenticatedPage(page, '/dashboard/', DASHBOARD_USER_PASSWORD)

  await expect(page.locator('#total_value')).toContainText('€21,200')

  await page.locator('#refresh_button').click()

  await expect(page.locator('#progress_banner')).toHaveClass(/completed/)
  await expect(page.locator('#progress_delta .pct_value')).toContainText('+10.85%')
  await expect(page.locator('#dashboard_performance_mood')).toHaveText('🦄')
  await expect(page.locator('#dashboard_performance_mood')).toHaveAttribute('aria-label', /up at least 10 percent/)
  await expect(page.locator('#progress_assets_list .progress_group_name')).toHaveText(['Crypto:', 'Gold:', 'Equity:'])
  await expect(page.locator('[data-testid="progress-group-Liquidity"]')).toHaveCount(0)
  await expect(page.getByTestId('progress-group-Crypto').locator('.progress_group_diff .abs_value')).toContainText('+€2,000')
  await expect(page.getByTestId('progress-group-Gold').locator('.progress_group_diff .abs_value')).toContainText('+€100')
  await expect(page.getByTestId('progress-group-Equity').locator('.progress_group_diff .abs_value')).toContainText('+€200')
  await expect(page.getByTestId('progress-group-Crypto').getByTestId('progress-asset-BTC')).toBeVisible()
  await expect(page.getByTestId('progress-group-Gold').getByTestId('progress-asset-physical-gold')).toBeVisible()
  await expect(page.getByTestId('progress-group-Equity').getByTestId('progress-asset-IE00B4L5Y983')).toBeVisible()
  await expect(page.getByTestId('progress-asset-BTC-mood')).toHaveAttribute('aria-label', /^Asset delta /)
  await expect(page.getByTestId('progress-group-Crypto').getByTestId('progress-asset-BTC-mood')).toBeVisible()

  await page.reload()

  await expect(page.locator('#progress_banner')).toHaveClass(/completed/)
  await expect(page.locator('#dashboard_performance_mood')).toHaveText('🦄')
  await expect(page.locator('#progress_assets_list .progress_group_name')).toHaveText(['Crypto:', 'Gold:', 'Equity:'])
  await expect(page.getByTestId('progress-group-Crypto').getByTestId('progress-asset-BTC')).toBeVisible()
  await expect(page.getByTestId('progress-group-Gold').getByTestId('progress-asset-physical-gold')).toBeVisible()
  await expect(page.getByTestId('progress-group-Equity').getByTestId('progress-asset-IE00B4L5Y983')).toBeVisible()
})

test('falls back to a regular refresh when the event stream cannot connect', async ({ page }) => {
  await openAuthenticatedPage(page, '/dashboard/', DASHBOARD_USER_PASSWORD)

  await page.route(/\/portfolio\/stream\?refresh=(true|false)$/, route => route.abort('failed'))
  const fallbackResponse = page.waitForResponse(response => response.url().includes('/portfolio?refresh=true') && response.ok())

  await page.locator('#refresh_button').click()
  await fallbackResponse

  await expect(page.locator('#progress_banner')).not.toHaveClass(/visible/)
  await expect(page.locator('#total_value')).toContainText('€23,500')
})

test('keeps cached asset rows when a fallback refresh omits failed dynamic assets', async ({ page }) => {
  const cachedPortfolio = {
    total: 21200,
    prevMonthTotal: 22400,
    initYearNetworth: 18000,
    allTimeHighTotal: 22400,
    allTimeHighLabel: previousMonthLabel(),
    schemaCacheKey: defaultSchemaCacheKey,
    viewGroups: defaultSchema.viewGroups,
    failures: [],
    Liquidity: {
      total: 1500,
      details: {
        'cash-wallet': { total: 1500, displayName: 'Cash Wallet' },
      },
    },
    Crypto: {
      total: 18000,
      details: {
        BTC: { total: 18000, displayName: 'Bitcoin Stack' },
      },
    },
    Gold: {
      total: 900,
      details: {
        'physical-gold': { total: 900, displayName: 'Gold Reserve' },
      },
    },
    Houses: { total: 0, details: {} },
    Equity: {
      total: 800,
      details: {
        IE00B4L5Y983: { total: 800, displayName: 'World ETF' },
      },
    },
  }

  const partialRefreshPortfolio = {
    total: 3500,
    prevMonthTotal: 22400,
    initYearNetworth: 18000,
    allTimeHighTotal: 22400,
    allTimeHighLabel: previousMonthLabel(),
    schemaCacheKey: defaultSchemaCacheKey,
    viewGroups: defaultSchema.viewGroups,
    failures: ['Bitcoin Stack'],
    Liquidity: {
      total: 1500,
      details: {
        'cash-wallet': { total: 1500, displayName: 'Cash Wallet' },
      },
    },
    Gold: {
      total: 1000,
      details: {
        'physical-gold': { total: 1000, displayName: 'Gold Reserve' },
      },
    },
    Houses: { total: 0, details: {} },
    Equity: {
      total: 1000,
      details: {
        IE00B4L5Y983: { total: 1000, displayName: 'World ETF' },
      },
    },
  }

  await page.addInitScript((portfolio) => {
    window.localStorage.setItem('portfolio', JSON.stringify(portfolio))
  }, cachedPortfolio)

  await openAuthenticatedPage(page, '/dashboard/', DASHBOARD_USER_PASSWORD)

  await page.route(/\/portfolio\/stream\?refresh=(true|false)$/, route => route.abort('failed'))
  await page.route(/\/portfolio\?refresh=true$/, async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(partialRefreshPortfolio),
    })
  })

  await page.locator('#refresh_button').click()

  await expect(page.locator('#error_banner')).toHaveClass(/visible/)
  await expect(page.locator('#error_list')).toContainText('Bitcoin Stack')
  await expect(page.locator('#total_value')).toContainText('€21,500')
  await expect(page.locator('#table_view')).toContainText('Bitcoin Stack')
  await expect(page.locator('#table_view .group_row').filter({ hasText: 'Crypto:' }).locator('.subrow_value .abs_value')).toContainText('18,000')

  const storedPortfolio = await page.evaluate(() => JSON.parse(window.localStorage.getItem('portfolio') || 'null'))
  expect(storedPortfolio.total).toBe(21500)
  expect(storedPortfolio.Crypto.details.BTC.total).toBe(18000)
})

test('treats silently missing same-schema assets as a partial refresh and preserves the previous baseline', async ({ page }) => {
  const previousSuccessfulRefreshIso = '2026-01-02T03:04:05.000Z'
  const cachedPortfolio = {
    total: 21200,
    prevMonthTotal: 22400,
    initYearNetworth: 18000,
    allTimeHighTotal: 22400,
    allTimeHighLabel: previousMonthLabel(),
    schemaCacheKey: defaultSchemaCacheKey,
    viewGroups: defaultSchema.viewGroups,
    failures: [],
    Liquidity: {
      total: 1500,
      details: {
        'cash-wallet': { total: 1500, displayName: 'Cash Wallet' },
      },
    },
    Crypto: {
      total: 18000,
      details: {
        BTC: { total: 18000, displayName: 'Bitcoin Stack' },
      },
    },
    Gold: {
      total: 900,
      details: {
        'physical-gold': { total: 900, displayName: 'Gold Reserve' },
      },
    },
    Houses: { total: 0, details: {} },
    Equity: {
      total: 800,
      details: {
        IE00B4L5Y983: { total: 800, displayName: 'World ETF' },
      },
    },
  }

  const partialRefreshPortfolio = {
    total: 3500,
    prevMonthTotal: 22400,
    initYearNetworth: 18000,
    allTimeHighTotal: 22400,
    allTimeHighLabel: previousMonthLabel(),
    schemaCacheKey: defaultSchemaCacheKey,
    viewGroups: defaultSchema.viewGroups,
    failures: [],
    Liquidity: {
      total: 1500,
      details: {
        'cash-wallet': { total: 1500, displayName: 'Cash Wallet' },
      },
    },
    Gold: {
      total: 1000,
      details: {
        'physical-gold': { total: 1000, displayName: 'Gold Reserve' },
      },
    },
    Houses: { total: 0, details: {} },
    Equity: {
      total: 1000,
      details: {
        IE00B4L5Y983: { total: 1000, displayName: 'World ETF' },
      },
    },
  }

  await page.addInitScript(({ portfolio, previousSuccessfulRefreshIso }) => {
    window.localStorage.setItem('portfolio', JSON.stringify(portfolio))
    window.localStorage.setItem('portfolioLastSuccessfulSnapshot', JSON.stringify(portfolio))
    window.localStorage.setItem('portfolioLastUpdate', previousSuccessfulRefreshIso)
  }, { portfolio: cachedPortfolio, previousSuccessfulRefreshIso })

  await openAuthenticatedPage(page, '/dashboard/', DASHBOARD_USER_PASSWORD)

  await page.route(/\/portfolio\/stream\?refresh=(true|false)$/, route => route.abort('failed'))
  await page.route(/\/portfolio\?refresh=true$/, async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(partialRefreshPortfolio),
    })
  })

  await page.locator('#refresh_button').click()

  await expect(page.locator('#error_banner')).toHaveClass(/visible/)
  await expect(page.locator('#error_list')).toContainText('Bitcoin Stack')
  await expect(page.locator('#total_value')).toContainText('€21,500')
  await expect(page.locator('#table_view')).toContainText('Bitcoin Stack')

  const storedPortfolio = await page.evaluate(() => JSON.parse(window.localStorage.getItem('portfolio') || 'null'))
  expect(storedPortfolio.total).toBe(21500)
  expect(storedPortfolio.Crypto.details.BTC.total).toBe(18000)

  const storedSuccessfulPortfolio = await page.evaluate(() => JSON.parse(window.localStorage.getItem('portfolioLastSuccessfulSnapshot') || 'null'))
  expect(storedSuccessfulPortfolio.total).toBe(21200)

  const lastUpdateAfterPartial = await page.evaluate(() => window.localStorage.getItem('portfolioLastUpdate'))
  expect(lastUpdateAfterPartial).toBe(previousSuccessfulRefreshIso)
})

test('reuses the last full refresh baseline after a partial refresh so the next success keeps the full diff', async ({ page }) => {
  const previousSuccessfulRefreshIso = '2026-01-02T03:04:05.000Z'
  const cachedPortfolio = {
    total: 21200,
    prevMonthTotal: 22400,
    initYearNetworth: 18000,
    allTimeHighTotal: 22400,
    allTimeHighLabel: previousMonthLabel(),
    schemaCacheKey: defaultSchemaCacheKey,
    viewGroups: defaultSchema.viewGroups,
    failures: [],
    Liquidity: {
      total: 1500,
      details: {
        'cash-wallet': { total: 1500, displayName: 'Cash Wallet' },
      },
    },
    Crypto: {
      total: 18000,
      details: {
        BTC: { total: 18000, displayName: 'Bitcoin Stack' },
      },
    },
    Gold: {
      total: 900,
      details: {
        'physical-gold': { total: 900, displayName: 'Gold Reserve' },
      },
    },
    Houses: { total: 0, details: {} },
    Equity: {
      total: 800,
      details: {
        IE00B4L5Y983: { total: 800, displayName: 'World ETF' },
      },
    },
  }

  const partialRefreshPortfolio = {
    total: 21500,
    prevMonthTotal: 22400,
    initYearNetworth: 18000,
    allTimeHighTotal: 22400,
    allTimeHighLabel: previousMonthLabel(),
    schemaCacheKey: defaultSchemaCacheKey,
    viewGroups: defaultSchema.viewGroups,
    failures: ['Gold Reserve', 'World ETF'],
    Liquidity: {
      total: 1500,
      details: {
        'cash-wallet': { total: 1500, displayName: 'Cash Wallet' },
      },
    },
    Crypto: {
      total: 20000,
      details: {
        BTC: { total: 20000, displayName: 'Bitcoin Stack' },
      },
    },
    Houses: { total: 0, details: {} },
  }

  const successfulRefreshPortfolio = {
    total: 23500,
    prevMonthTotal: 22400,
    initYearNetworth: 18000,
    allTimeHighTotal: 22400,
    allTimeHighLabel: previousMonthLabel(),
    schemaCacheKey: defaultSchemaCacheKey,
    viewGroups: defaultSchema.viewGroups,
    failures: [],
    Liquidity: {
      total: 1500,
      details: {
        'cash-wallet': { total: 1500, displayName: 'Cash Wallet' },
      },
    },
    Crypto: {
      total: 20000,
      details: {
        BTC: { total: 20000, displayName: 'Bitcoin Stack' },
      },
    },
    Gold: {
      total: 1000,
      details: {
        'physical-gold': { total: 1000, displayName: 'Gold Reserve' },
      },
    },
    Houses: { total: 0, details: {} },
    Equity: {
      total: 1000,
      details: {
        IE00B4L5Y983: { total: 1000, displayName: 'World ETF' },
      },
    },
  }

  const buildProgressEvent = (assetName, assetId, assetTotal, failed, index) => ({
    type: 'progress',
    data: {
      assetName,
      assetId,
      value: failed ? null : assetTotal,
      assetTotal: failed ? null : assetTotal,
      failed,
      index,
      total: 3,
      currentPortfolioTotal: failed ? 20000 : assetTotal,
      prevMonthTotal: 22400,
      initYearNetworth: 18000,
    },
  })

  const partialRefreshStream = [
    buildProgressEvent('Bitcoin Stack', 'BTC', 20000, false, 1),
    buildProgressEvent('Gold Reserve', 'physical-gold', null, true, 2),
    buildProgressEvent('World ETF', 'IE00B4L5Y983', null, true, 3),
    { type: 'complete', data: partialRefreshPortfolio },
  ]

  const successfulRefreshStream = [
    buildProgressEvent('Bitcoin Stack', 'BTC', 20000, false, 1),
    buildProgressEvent('Gold Reserve', 'physical-gold', 1000, false, 2),
    buildProgressEvent('World ETF', 'IE00B4L5Y983', 1000, false, 3),
    { type: 'complete', data: successfulRefreshPortfolio },
  ]

  await page.addInitScript(({ portfolio, previousSuccessfulRefreshIso }) => {
    window.localStorage.setItem('portfolio', JSON.stringify(portfolio))
    window.localStorage.setItem('portfolioLastSuccessfulSnapshot', JSON.stringify(portfolio))
    window.localStorage.setItem('portfolioLastUpdate', previousSuccessfulRefreshIso)
  }, { portfolio: cachedPortfolio, previousSuccessfulRefreshIso })

  let refreshAttempt = 0
  await page.route(/\/portfolio\/stream\?refresh=(true|false)$/, async route => {
    refreshAttempt += 1
    expect(route.request().url()).not.toContain('password=')
    expect(route.request().headers()['x-user-password']).toBe(DASHBOARD_USER_PASSWORD)
    const events = refreshAttempt === 1 ? partialRefreshStream : successfulRefreshStream

    await route.fulfill({
      status: 200,
      contentType: 'text/event-stream',
      body: toEventStreamBody(events),
    })
  })

  await openAuthenticatedPage(page, '/dashboard/', DASHBOARD_USER_PASSWORD)

  await expect(page.locator('#total_value')).toContainText('€21,200')

  await page.locator('#refresh_button').click()

  await expect(page.locator('#progress_banner')).toHaveClass(/completed/)
  await expect(page.locator('#progress_title')).toHaveText('⚠️ Partial Refresh Complete')
  await expect(page.locator('#error_banner')).toHaveClass(/visible/)
  await expect(page.locator('#total_value')).toContainText('€23,200')

  const lastUpdateAfterPartial = await page.evaluate(() => window.localStorage.getItem('portfolioLastUpdate'))
  expect(lastUpdateAfterPartial).toBe(previousSuccessfulRefreshIso)

  const successfulBaselineAfterPartial = await page.evaluate(() => JSON.parse(window.localStorage.getItem('portfolioLastSuccessfulSnapshot') || 'null'))
  expect(successfulBaselineAfterPartial.total).toBe(21200)

  await page.locator('#refresh_button').click()

  await expect(page.locator('#progress_banner')).toHaveClass(/completed/)
  await expect(page.locator('#progress_title')).toContainText('Updated:')
  await expect(page.locator('#progress_delta .abs_value')).toContainText('+€2,300')
  await expect(page.locator('#progress_delta')).toContainText(/ in \d+(m|h|d)/)
  await expect(page.getByTestId('progress-group-Crypto').locator('.progress_group_diff .abs_value')).toContainText('+€2,000')
  await expect(page.getByTestId('progress-group-Gold').locator('.progress_group_diff .abs_value')).toContainText('+€100')
  await expect(page.getByTestId('progress-group-Equity').locator('.progress_group_diff .abs_value')).toContainText('+€200')
  await expect(page.locator('#total_value')).toContainText('€23,500')

  const lastUpdateAfterSuccess = await page.evaluate(() => window.localStorage.getItem('portfolioLastUpdate'))
  expect(lastUpdateAfterSuccess).not.toBe(previousSuccessfulRefreshIso)

  const successfulBaselineAfterSuccess = await page.evaluate(() => JSON.parse(window.localStorage.getItem('portfolioLastSuccessfulSnapshot') || 'null'))
  expect(successfulBaselineAfterSuccess.total).toBe(23500)
})

test('refreshes stale cached dashboard data after assets change in another session', async ({ browser }) => {
  const deviceA = await browser.newContext()
  const deviceB = await browser.newContext()
  const pageA = await deviceA.newPage()
  const pageB = await deviceB.newPage()

  try {
    await storePassword(pageA, DASHBOARD_USER_PASSWORD)
    await storePassword(pageB, DASHBOARD_USER_PASSWORD)

    await pageB.goto('/dashboard/')
    await expect(pageB.locator('#table_view .row')).toHaveCount(4)
    await expect(pageB.locator('#table_view')).not.toContainText('Bonus Fund')

    await pageA.goto('/assets/')
    await pageA.locator('#add_btn').click()

    const newRow = pageA.locator('#assets_tbody tr').last()
    await newRow.locator('td').nth(1).locator('input').fill('bonus-fund')
    await newRow.locator('td').nth(1).locator('input').press('Tab')
    await newRow.locator('td').nth(2).locator('input').fill('2500')
    await newRow.locator('td').nth(2).locator('input').press('Tab')
    await newRow.locator('td').nth(3).locator('input').fill('Bonus Fund')
    await newRow.locator('td').nth(3).locator('input').press('Tab')
    await pageA.locator('#save_btn').click()
    await expect(pageA.locator('#success_banner')).toContainText('Saved')

    await pageB.reload()

    await expect(pageB.locator('#table_view .row')).toHaveCount(4)
    await expect(pageB.locator('#table_view')).toContainText('Bonus Fund')
    await expect(pageB.locator('#total_value')).toContainText('€26,000')
  } finally {
    await deviceA.close()
    await deviceB.close()
  }
})

test('shows the deep drawdown ATH face from cached portfolio data', async ({ page }) => {
  const drawdownSchema = {
    assets: [
      ['Other', 'cash-wallet', 1500, 'Cash Wallet', 'Liquidity'],
      ['Crypto', 'BTC', 0.5, 'Bitcoin Stack', 'Crypto'],
      ['Gold', 'physical-gold', 20, 'Gold Reserve', 'Gold'],
      ['Isin', 'IE00B4L5Y983', 10, 'World ETF', 'Equity'],
    ],
    viewGroups: ['Liquidity', 'Crypto', 'Gold', 'Houses', 'Equity'],
  }
  const drawdownPortfolio = {
    total: 23500,
    prevMonthTotal: 22400,
    initYearNetworth: 18000,
    allTimeHighTotal: 47000,
    allTimeHighLabel: 'Jan 2025',
    schemaCacheKey: JSON.stringify(drawdownSchema),
    viewGroups: drawdownSchema.viewGroups,
    Liquidity: {
      total: 1500,
      details: {
        'cash-wallet': { total: 1500, displayName: 'Cash Wallet' },
      },
    },
    Crypto: {
      total: 20000,
      details: {
        BTC: { total: 20000, displayName: 'Bitcoin Stack' },
      },
    },
    Gold: {
      total: 1000,
      details: {
        'physical-gold': { total: 1000, displayName: 'Gold Reserve' },
      },
    },
    Houses: { total: 0, details: {} },
    Equity: {
      total: 1000,
      details: {
        IE00B4L5Y983: { total: 1000, displayName: 'World ETF' },
      },
    },
  }

  await page.addInitScript((portfolio) => {
    window.localStorage.setItem('portfolio', JSON.stringify(portfolio))
  }, drawdownPortfolio)

  await storePassword(page, HISTORY_USER_PASSWORD)

  await page.goto('/dashboard/')

  await expect(page.locator('#dashboard_title .dashboard_title_base')).toHaveText('🕵️‍♂️ Billy Tracker')
  await expect(page.locator('#dashboard_ath_mood')).toHaveText('😭')
  await expect(page.locator('#ath_distance_value')).toContainText('(-50.00%)')
  await expect(page.locator('#ath_distance_value')).toContainText('Jan 2025')
  await expect(page.locator('#ath_distance_value')).toHaveClass(/negative/)
  await expect(page.locator('#dashboard_title')).toContainText('😭')

  await page.evaluate((portfolio) => {
    window.localStorage.setItem('portfolio', JSON.stringify(portfolio))
  }, drawdownPortfolio)

  await page.goto('/assets/')
  await page.locator('#hide_absolute_toggle').check()
  await page.goto('/dashboard/')
  await expect(page.locator('body')).toHaveClass(/hide_absolute/)
  await expect(page.locator('#ath_distance_value')).toContainText('-50.00%')
  await expect(page.locator('#ath_distance_value')).not.toContainText('(-50.00%)')
})

test('does not repeat ATH in the exact-peak dashboard summary', async ({ page }) => {
  const atAthSchema = {
    assets: [
      ['Other', 'cash-wallet', 1500, 'Cash Wallet', 'Liquidity'],
      ['Crypto', 'BTC', 0.5, 'Bitcoin Stack', 'Crypto'],
      ['Gold', 'physical-gold', 20, 'Gold Reserve', 'Gold'],
      ['Isin', 'IE00B4L5Y983', 10, 'World ETF', 'Equity'],
    ],
    viewGroups: ['Liquidity', 'Crypto', 'Gold', 'Houses', 'Equity'],
  }
  const atAthPortfolio = {
    total: 23500,
    prevMonthTotal: 22400,
    initYearNetworth: 18000,
    allTimeHighTotal: 23500,
    allTimeHighLabel: previousMonthLabel(),
    schemaCacheKey: JSON.stringify(atAthSchema),
    viewGroups: atAthSchema.viewGroups,
    Liquidity: {
      total: 1500,
      details: {
        'cash-wallet': { total: 1500, displayName: 'Cash Wallet' },
      },
    },
    Crypto: {
      total: 20000,
      details: {
        BTC: { total: 20000, displayName: 'Bitcoin Stack' },
      },
    },
    Gold: {
      total: 1000,
      details: {
        'physical-gold': { total: 1000, displayName: 'Gold Reserve' },
      },
    },
    Houses: { total: 0, details: {} },
    Equity: {
      total: 1000,
      details: {
        IE00B4L5Y983: { total: 1000, displayName: 'World ETF' },
      },
    },
  }

  await page.addInitScript((portfolio) => {
    window.localStorage.setItem('portfolio', JSON.stringify(portfolio))
  }, atAthPortfolio)

  await storePassword(page, HISTORY_USER_PASSWORD)

  await page.goto('/dashboard/')

  await expect(page.locator('#ath_distance_value')).toContainText('At €23,500')
  await expect(page.locator('#ath_distance_value')).toContainText(previousMonthLabel())
  await expect(page.locator('#ath_distance_value')).not.toContainText('ATH')
  await expect(page.locator('#ath_distance_value')).toHaveClass(/positive/)
})
