const test = require('node:test')
const assert = require('node:assert/strict')

const { estimateClosedMarketValue, getMarketState, isTradingDay, parseProfileClassification, selectProxy } = require('../../server/scrapers/vendors/isinEstimate')
const { createJustEtfProvider } = require('../../server/scrapers/vendors/justETFscraper')

const CLOSE_MS = Date.parse('2026-12-18T16:30:00Z') // XETRA close, 17:30 CET

/**
 * Build a Yahoo chart fetch stub from per-symbol [timestampMs, close] bars.
 * @param {Record<string, number[][]>} barsBySymbol - Bars keyed by decoded symbol.
 * @returns {typeof fetch}
 */
const createFetchStub = (barsBySymbol) => async (url) => {
    const symbol = decodeURIComponent(new URL(url).pathname.split('/').pop())
    const bars = barsBySymbol[symbol]
    return {
        ok: Boolean(bars),
        status: bars ? 200 : 404,
        json: async () => ({ chart: { result: [{ timestamp: bars.map(([t]) => t / 1000), indicators: { quote: [{ close: bars.map(([, c]) => c) }] } }] } }),
    }
}

test('parseProfileClassification reads name, index and focus from the justETF basics table', () => {
    const html = `<meta property="og:title" content="Amundi Core Nasdaq-100 Swap UCITS ETF Acc | UST | LU1829221024">
        <div>Basics</div><td>Investment approach</td><td>Long-only</td><td>Index</td><td>Nasdaq 100®</td>
        <td>Investment focus</td><td>Equity, United States</td><td>Fund size</td>`

    assert.deepEqual(parseProfileClassification(html), {
        name: 'Amundi Core Nasdaq-100 Swap UCITS ETF Acc',
        index: 'Nasdaq 100®',
        focus: 'Equity, United States',
    })
})

test('selectProxy skips cash and bond funds and maps known exposures', () => {
    assert.equal(selectProxy({ index: '', focus: 'Money Market, EUR' }), null)
    assert.equal(selectProxy({ index: 'MSCI World', focus: 'Equity, World' }).components[0].symbol, 'ES=F')
    assert.equal(selectProxy({ index: 'Bitcoin', focus: 'Cryptocurrencies' }).components[0].symbol, 'BTC-EUR')
})

test('getMarketState treats the weekend as closed and trading hours with a fresh quote as open', () => {
    const base = { quoteDate: '2026-12-18', venue: 'XETRA' }

    assert.equal(getMarketState({ ...base, now: Date.parse('2026-12-19T10:00:00Z') }).closed, true)
    assert.equal(getMarketState({ ...base, now: Date.parse('2026-12-18T10:00:00Z') }).closed, false)
    assert.equal(getMarketState({ ...base, now: Date.parse('2026-12-18T17:00:00Z') }).closed, true)
})

test('estimateClosedMarketValue applies the proxy move since close and converts USD moves with EUR/USD', async () => {
    const fetchImpl = createFetchStub({
        'NQ=F': [[CLOSE_MS - 900000, 100], [CLOSE_MS, 100], [CLOSE_MS + 3600000, 102]],
        'EURUSD=X': [[CLOSE_MS, 1.0], [CLOSE_MS + 3600000, 1.02]],
    })
    const estimate = await estimateClosedMarketValue({
        quote: 50,
        quoteDate: '2026-12-18',
        venue: 'XETRA',
        classification: { name: 'Nasdaq ETF', index: 'Nasdaq 100', focus: 'Equity, United States' },
        now: Date.parse('2026-12-19T10:00:00Z'),
        fetchImpl,
    })

    assert.ok(Math.abs(estimate.value - 50) < 1e-9)

    const hedged = await estimateClosedMarketValue({
        quote: 50,
        quoteDate: '2026-12-18',
        venue: 'XETRA',
        classification: { name: 'Nasdaq EUR Hedged ETF', index: 'Nasdaq 100', focus: 'Equity, United States' },
        now: Date.parse('2026-12-19T10:00:00Z'),
        fetchImpl,
    })

    assert.ok(Math.abs(hedged.value - 51) < 1e-9)
})

test('estimateClosedMarketValue returns null while the market is open', async () => {
    const estimate = await estimateClosedMarketValue({
        quote: 50,
        quoteDate: '2026-12-18',
        venue: 'XETRA',
        classification: { index: 'Nasdaq 100', focus: 'Equity, United States' },
        now: Date.parse('2026-12-18T10:00:00Z'),
        fetchImpl: createFetchStub({}),
    })

    assert.equal(estimate, null)
})

test('isTradingDay excludes weekends and German exchange holidays', () => {
    for (const date of ['2026-12-19', '2026-12-24', '2026-12-25', '2026-04-03', '2026-04-06']) {
        assert.equal(isTradingDay(date, 'XETRA'), false, date)
    }
    assert.equal(isTradingDay('2026-12-23', 'XETRA'), true)
    assert.equal(isTradingDay('2026-05-01', 'London'), true)
})

test('justETF provider ignores a holiday-dated quote and estimates from the last real session', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-28T07:00:00Z') })
    t.mock.method(console, 'log', () => {})
    const yahooStub = createFetchStub({
        'BTC-EUR': [[Date.parse('2026-12-23T16:30:00Z'), 44000], [Date.parse('2026-12-28T06:45:00Z'), 46200]],
    })
    const respond = (body) => ({ ok: true, status: 200, json: async () => body, text: async () => body })

    t.mock.method(globalThis, 'fetch', async (url) => {
        if (url.includes('/quote?')) return respond({ latestQuote: { raw: 14.78 }, latestQuoteDate: '2026-12-25', quoteTradingVenue: 'XETRA' })
        if (url.includes('/performance-chart?')) {
            return respond({ series: [['2026-12-23', 10.38], ['2026-12-24', 14.78], ['2026-12-25', 14.78]].map(([date, raw]) => ({ date, value: { raw } })) })
        }
        if (url.includes('etf-profile')) return respond('Investment approach Long-only Index Bitcoin Investment focus Cryptocurrencies Fund size')
        if (url.includes('.SG?')) return { ok: false, status: 404 }
        return yahooStub(url)
    })

    const result = await createJustEtfProvider('GB00BJYDH287').fetchValue()

    assert.equal(result.estimated, true)
    assert.ok(Math.abs(result.value - 10.38 * 1.05) < 1e-9, String(result.value))
})

test('justETF provider replaces a trading-day quote that disagrees with Stuttgart and estimates from its timestamp', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-31T08:00:00Z') })
    t.mock.method(console, 'log', () => {})
    const quoteTime = Date.parse('2026-12-30T16:30:00Z')
    const yahooStub = createFetchStub({
        'BTC-EUR': [[quoteTime, 46000], [Date.parse('2026-12-30T21:00:00Z'), 47000], [Date.parse('2026-12-31T07:45:00Z'), 48300]],
    })
    const respond = (body) => ({ ok: true, status: 200, json: async () => body, text: async () => body })

    t.mock.method(globalThis, 'fetch', async (url) => {
        // A different ISIN than above, since profile classifications are memoized per process.
        if (url.includes('/quote?')) return respond({ latestQuote: { raw: 14.75 }, latestQuoteDate: '2026-12-30', quoteTradingVenue: 'XETRA' })
        if (url.includes('.SG?')) return respond({ chart: { result: [{ meta: { currency: 'EUR', regularMarketPrice: 10.93, regularMarketTime: quoteTime / 1000 } }] } })
        if (url.includes('etf-profile')) return respond('Investment approach Long-only Index Bitcoin Investment focus Cryptocurrencies Fund size')
        return yahooStub(url)
    })

    const result = await createJustEtfProvider('XS0000000001').fetchValue()

    assert.ok(Math.abs(result.value - 10.93 * 1.05) < 1e-9, String(result.value))
})
