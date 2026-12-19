const test = require('node:test')
const assert = require('node:assert/strict')

const { estimateClosedMarketValue, getMarketState, parseProfileClassification, selectProxy } = require('../../server/scrapers/vendors/isinEstimate')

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
