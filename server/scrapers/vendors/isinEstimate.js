/**
 * Estimate the current value of an ISIN-listed ETF while its exchange is closed by applying the move of a
 * still-trading proxy (index futures, US-listed ETF, crypto pair) plus EUR/USD to the last official quote.
 */

const YAHOO_CHART_BASE_URL = 'https://query1.finance.yahoo.com/v8/finance/chart'
const FX_SYMBOL = 'EURUSD=X'
const DEFAULT_VENUE = { timeZone: 'Europe/Berlin', open: [9, 0], close: [17, 30] }
const DAY_MS = 24 * 60 * 60 * 1000
// Christmas can leave almost six days between a German close and the next open.
const MAX_QUOTE_AGE_MS = 7 * DAY_MS
const GERMAN_HOLIDAYS = ['01-01', '05-01', '12-24', '12-25', '12-26', '12-31']

const VENUES = {
    xetra: DEFAULT_VENUE,
    gettex: { timeZone: 'Europe/Berlin', open: [8, 0], close: [22, 0] },
    tradegate: { timeZone: 'Europe/Berlin', open: [8, 0], close: [22, 0] },
    'borsa italiana': { timeZone: 'Europe/Rome', open: [9, 0], close: [17, 30] },
    euronext: { timeZone: 'Europe/Paris', open: [9, 0], close: [17, 30] },
    london: { timeZone: 'Europe/London', open: [8, 0], close: [16, 30] },
    six: { timeZone: 'Europe/Zurich', open: [9, 0], close: [17, 30] },
    stuttgart: { timeZone: 'Europe/Berlin', open: [8, 0], close: [22, 0] },
}

/**
 * Proxy rules evaluated in order against the lowercase "index + focus" text of the ETF profile.
 * Components trade in non-overlapping sessions, so their moves since the anchor are compounded.
 * `currency` marks the proxy quote currency; USD proxies get EUR/USD applied unless the ETF is hedged.
 */
const PROXY_RULES = [
    { pattern: /bitcoin/, label: 'BTC', components: [{ symbol: 'BTC-EUR', currency: 'EUR' }] },
    { pattern: /ethereum|\bether\b/, label: 'ETH', components: [{ symbol: 'ETH-EUR', currency: 'EUR' }] },
    { pattern: /nasdaq/, label: 'NQ futures', components: [{ symbol: 'NQ=F', currency: 'USD' }] },
    { pattern: /s&p 500|s&amp;p 500/, label: 'ES futures', components: [{ symbol: 'ES=F', currency: 'USD' }] },
    { pattern: /msci world|msci acwi|all[- ]?world|all country/, label: 'ES futures', components: [{ symbol: 'ES=F', currency: 'USD' }] },
    {
        pattern: /china|hang seng|hong kong/,
        label: 'HSI + MCHI',
        components: [{ symbol: '^HSI', currency: 'USD' }, { symbol: 'MCHI', currency: 'USD' }],
    },
    { pattern: /japan|nikkei|topix/, label: 'N225 + EWJ', components: [{ symbol: '^N225', currency: 'USD' }, { symbol: 'EWJ', currency: 'USD' }] },
    { pattern: /emerging/, label: 'EEM', components: [{ symbol: 'EEM', currency: 'USD' }] },
]

/**
 * Tell whether estimation is enabled; set `PFB_ISIN_ESTIMATE_ENABLED=0` to serve raw quotes only.
 * @returns {boolean}
 */
const isEstimateEnabled = () => !['0', 'false', 'off'].includes(String(process.env.PFB_ISIN_ESTIMATE_ENABLED || '').trim().toLowerCase())

/**
 * Extract the ETF name, tracked index and investment focus from a justETF profile page.
 * @param {string} html - Raw justETF profile HTML.
 * @returns {{ name: string, index: string, focus: string }}
 */
const parseProfileClassification = (html) => {
    const source = String(html || '')
    const name = (source.match(/og:title"\s+content="([^"|]*)/i)?.[1] || '').trim()
    const flat = source.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ')
    const basics = flat.match(/Investment approach\s+(.*?)\s+Fund size/i)?.[1] || ''
    const index = basics.match(/\bIndex\s+(.*?)\s+Investment focus/i)?.[1] || ''
    const focus = basics.match(/Investment focus\s+(.*)$/i)?.[1] || ''

    return { name, index: index.trim(), focus: focus.trim() }
}

/**
 * Pick the proxy that best tracks an ETF, or null when no reliable intraday proxy exists (bonds, cash, Europe).
 * @param {{ name?: string, index?: string, focus?: string }} classification - Parsed profile data.
 * @returns {{ label: string, components: { symbol: string, currency: string }[], hedged: boolean }|null}
 */
const selectProxy = (classification) => {
    const text = `${classification?.index || ''} ${classification?.focus || ''}`.toLowerCase()
    if (!text.trim() || /money market|bond|commodit/.test(text)) return null

    const rule = PROXY_RULES.find(({ pattern }) => pattern.test(text))
    if (!rule) return null

    return { label: rule.label, components: rule.components, hedged: /hedged/i.test(classification?.name || '') }
}

/**
 * Read the wall-clock parts of an instant in a time zone.
 * @param {number} ms - Epoch milliseconds.
 * @param {string} timeZone - IANA time zone.
 * @returns {{ date: string, minutes: number, weekday: number }}
 */
const getZonedParts = (ms, timeZone) => {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
        timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short',
    }).formatToParts(new Date(ms)).map(({ type, value }) => [type, value]))

    return {
        date: `${parts.year}-${parts.month}-${parts.day}`,
        minutes: Number(parts.hour) * 60 + Number(parts.minute),
        weekday: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday),
    }
}

/**
 * Convert a local date and time in a time zone to epoch milliseconds, DST-safe.
 * @param {string} date - Local date as YYYY-MM-DD.
 * @param {number[]} time - Local [hour, minute].
 * @param {string} timeZone - IANA time zone.
 * @returns {number}
 */
const zonedTimeToMs = (date, time, timeZone) => {
    const [year, month, day] = date.split('-').map(Number)
    const naive = Date.UTC(year, month - 1, day, time[0], time[1])
    const shown = getZonedParts(naive, timeZone)
    const shownMs = Date.UTC(year, month - 1, day, Math.floor(shown.minutes / 60), shown.minutes % 60)
    return naive - (shownMs - naive)
}

/**
 * Resolve the trading session profile for a justETF quote venue.
 * @param {string} venue - Venue name from the justETF quote payload.
 * @returns {{ timeZone: string, open: number[], close: number[] }}
 */
const resolveVenue = (venue) => VENUES[String(venue || '').trim().toLowerCase()] || DEFAULT_VENUE

/**
 * Compute Easter Sunday (Gregorian calendar).
 * @param {number} year - Calendar year.
 * @returns {number} UTC midnight in epoch milliseconds.
 */
const getEasterSunday = (year) => {
    const a = year % 19
    const b = Math.floor(year / 100)
    const c = year % 100
    const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30
    const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7
    const offset = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114
    return Date.UTC(year, Math.floor(offset / 31) - 1, (offset % 31) + 1)
}

/**
 * Tell whether a venue holds a session on a date; exchange holidays are only known for the German venues.
 * @param {string} date - Local date as YYYY-MM-DD.
 * @param {string} venue - Venue name from the justETF quote payload.
 * @returns {boolean}
 */
const isTradingDay = (date, venue) => {
    const [year, month, day] = String(date).split('-').map(Number)
    const ms = Date.UTC(year, month - 1, day)
    const weekday = new Date(ms).getUTCDay()
    if (weekday === 0 || weekday === 6) return false
    if (resolveVenue(venue).timeZone !== DEFAULT_VENUE.timeZone) return true

    const easter = getEasterSunday(year)
    return !GERMAN_HOLIDAYS.includes(String(date).slice(5)) && ms !== easter - 2 * DAY_MS && ms !== easter + DAY_MS
}

/**
 * Decide whether the quote is stale and from when the proxy move must be measured.
 * @param {{ quoteDate: string, venue: string, now: number, quoteTime?: number }} input - Quote metadata and current time;
 *   `quoteTime` is the exact instant of the quote, when known, otherwise the venue close is assumed.
 * @returns {{ closed: boolean, anchorMs: number }}
 */
const getMarketState = ({ quoteDate, venue, now, quoteTime }) => {
    const session = resolveVenue(venue)
    const anchorMs = quoteTime ?? zonedTimeToMs(String(quoteDate || ''), session.close, session.timeZone)
    const local = getZonedParts(now, session.timeZone)
    const isWeekday = local.weekday >= 1 && local.weekday <= 5
    const minutes = local.minutes
    const isOpen = isWeekday
        && local.date === quoteDate
        && minutes >= session.open[0] * 60 + session.open[1]
        && minutes < session.close[0] * 60 + session.close[1]
    const age = now - anchorMs

    return { closed: !isOpen && age > 0 && age <= MAX_QUOTE_AGE_MS && Number.isFinite(anchorMs), anchorMs }
}

/**
 * Fetch recent intraday bars (including pre/post sessions) for a Yahoo Finance symbol.
 * @param {string} symbol - Yahoo Finance symbol.
 * @param {typeof fetch} fetchImpl - Fetch implementation.
 * @param {number} timeoutMs - Request timeout.
 * @returns {Promise<{ t: number, c: number }[]>}
 */
const fetchBars = async (symbol, fetchImpl, timeoutMs) => {
    const url = `${YAHOO_CHART_BASE_URL}/${encodeURIComponent(symbol)}?range=10d&interval=15m&includePrePost=true`
    const response = await fetchImpl(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(timeoutMs) })
    if (!response.ok) throw new Error(`Yahoo Finance request for ${symbol} failed with status ${response.status}`)

    const result = (await response.json())?.chart?.result?.[0]
    const timestamps = result?.timestamp || []
    const closes = result?.indicators?.quote?.[0]?.close || []

    return timestamps
        .map((t, index) => ({ t: t * 1000, c: Number(closes[index]) }))
        .filter(({ c }) => Number.isFinite(c) && c > 0)
}

/**
 * Fetch the Stuttgart exchange quote Yahoo Finance lists under `<ISIN>.SG`, used to cross-check justETF.
 * @param {string} isin - Normalized ISIN.
 * @param {typeof fetch} fetchImpl - Fetch implementation.
 * @param {number} timeoutMs - Request timeout.
 * @returns {Promise<{ quote: number, quoteDate: string, quoteTime: number, venue: string }|null>} null when there is no recent EUR quote.
 */
const fetchStuttgartQuote = async (isin, fetchImpl = fetch, timeoutMs = 4000) => {
    const url = `${YAHOO_CHART_BASE_URL}/${encodeURIComponent(isin)}.SG?range=1d&interval=1d`
    const response = await fetchImpl(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(timeoutMs) })
    if (response.status === 404) return null
    if (!response.ok) throw new Error(`Yahoo Finance request for ${isin}.SG failed with status ${response.status}`)

    const meta = (await response.json())?.chart?.result?.[0]?.meta
    const quote = Number(meta?.regularMarketPrice)
    const quoteTime = Number(meta?.regularMarketTime) * 1000
    if (meta?.currency !== 'EUR' || !(quote > 0) || !(Date.now() - quoteTime <= MAX_QUOTE_AGE_MS)) return null

    return { quote, quoteTime, quoteDate: getZonedParts(quoteTime, VENUES.stuttgart.timeZone).date, venue: 'stuttgart' }
}

/**
 * Measure a proxy's relative move between the anchor instant and its latest bar.
 * @param {{ t: number, c: number }[]} bars - Ascending bars.
 * @param {number} anchorMs - Instant the official quote refers to.
 * @returns {number} Relative return, 0 when the proxy has not traded since the anchor.
 */
const computeReturnSince = (bars, anchorMs) => {
    const last = bars[bars.length - 1]
    if (!last || last.t <= anchorMs) return 0

    const reference = [...bars].reverse().find(({ t }) => t <= anchorMs)
    return reference ? last.c / reference.c - 1 : 0
}

/**
 * Estimate the current EUR value of an ETF from its last official quote while its venue is closed.
 * @param {{ quote: number, quoteDate: string, venue: string, quoteTime?: number, classification: object, now?: number, fetchImpl?: typeof fetch, timeoutMs?: number }} input - Quote data and the ETF classification.
 * @returns {Promise<{ value: number, changePct: number, proxy: string }|null>} null when no estimate applies.
 */
const estimateClosedMarketValue = async ({ quote, quoteDate, venue, quoteTime, classification, now = Date.now(), fetchImpl = fetch, timeoutMs = 4000 }) => {
    const proxy = selectProxy(classification)
    if (!proxy || !Number.isFinite(quote) || quote <= 0) return null

    const { closed, anchorMs } = getMarketState({ quoteDate, venue, now, quoteTime })
    if (!closed) return null

    const needsFx = !proxy.hedged && proxy.components.some(({ currency }) => currency === 'USD')
    const [fxBars, ...componentBars] = await Promise.all([
        needsFx ? fetchBars(FX_SYMBOL, fetchImpl, timeoutMs) : Promise.resolve([]),
        ...proxy.components.map(({ symbol }) => fetchBars(symbol, fetchImpl, timeoutMs)),
    ])
    const fxReturn = needsFx ? computeReturnSince(fxBars, anchorMs) : 0

    // Compound the sessions, then convert the USD move to EUR once with the EUR/USD move over the same window.
    const usdFactor = componentBars.reduce((acc, bars) => acc * (1 + computeReturnSince(bars, anchorMs)), 1)
    const factor = needsFx ? usdFactor / (1 + fxReturn) : usdFactor

    return { value: quote * factor, changePct: (factor - 1) * 100, proxy: proxy.label }
}

module.exports = {
    estimateClosedMarketValue,
    fetchStuttgartQuote,
    getMarketState,
    isEstimateEnabled,
    isTradingDay,
    parseProfileClassification,
    selectProxy,
}
