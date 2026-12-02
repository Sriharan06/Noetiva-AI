import type {
  FinancialStatementPeriod,
  IndianCompanyListing,
  OHLCVBar,
  RawFundamentals,
  StockQuote,
} from '../types.ts';
import { CACHE_TTL, marketCache } from '../utils/cache.ts';
import { buildFreshnessMetadata } from '../utils/freshness.ts';
import {
  fetchAlphaVantageDailyHistory,
  fetchAlphaVantageFundamentals,
  fetchAlphaVantageNews,
  fetchAlphaVantageQuote,
  isAlphaVantageAvailable,
} from './alphaVantage.ts';
import { INDIAN_INDICES } from './nseCatalogue.ts';
import { fetchScreenerFundamentals } from './screenerFundamentals.ts';

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

interface CrumbSession {
  cookie: string;
  crumb: string;
  expiresAt: number;
}

let cachedCrumbSession: CrumbSession | null = null;

const inflightRequests = new Map<string, Promise<unknown>>();

function withSingleFlight<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const existing = inflightRequests.get(key) as Promise<T> | undefined;
  if (existing) return existing;
  const p = fn().finally(() => inflightRequests.delete(key));
  inflightRequests.set(key, p);
  return p;
}

async function fetchWithRetry(
  url: string,
  options: RequestInit = {},
  attempts = 2,
  timeoutMs = 5500
): Promise<Response> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    const targetUrl =
      i % 2 === 1 ? url.replace('query1.finance.yahoo.com', 'query2.finance.yahoo.com') : url;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(targetUrl, {
        ...options,
        signal: controller.signal,
        headers: {
          'User-Agent': USER_AGENT,
          ...(options.headers || {}),
        },
      });
      clearTimeout(timer);
      if (res.ok || res.status === 404) {
        return res;
      }
      lastError = new Error(`HTTP ${res.status}`);
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
    }
    if (i < attempts - 1) {
      await new Promise((r) => setTimeout(r, 250 * (i + 1)));
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Market data fetch failed');
}

async function getYahooCrumbSession(): Promise<CrumbSession | null> {
  if (cachedCrumbSession && Date.now() < cachedCrumbSession.expiresAt) {
    return cachedCrumbSession;
  }

  return withSingleFlight('yahoo:crumb', async () => {
    if (cachedCrumbSession && Date.now() < cachedCrumbSession.expiresAt) {
      return cachedCrumbSession;
    }
    try {
      const r1 = await fetchWithRetry('https://fc.yahoo.com', {}, 1, 4000);
      const setCookies =
        typeof r1.headers.getSetCookie === 'function' ? r1.headers.getSetCookie() : [];
      const cookie = setCookies.map((c) => c.split(';')[0]).join('; ');

      const r2 = await fetchWithRetry(
        'https://query1.finance.yahoo.com/v1/test/getcrumb',
        { headers: { Cookie: cookie } },
        2,
        4000
      );
      if (!r2.ok) return null;
      const crumb = (await r2.text()).trim();
      if (!crumb || crumb.includes('<html')) return null;

      cachedCrumbSession = {
        cookie,
        crumb,
        expiresAt: Date.now() + 25 * 60 * 1000,
      };
      return cachedCrumbSession;
    } catch {
      return null;
    }
  });
}

export function warmMarketDataSession(): void {
  getYahooCrumbSession().catch(() => {});
}

function rawVal(field: unknown): number | null {
  if (field === null || field === undefined) return null;
  if (typeof field === 'number') return Number.isFinite(field) ? field : null;
  if (typeof field === 'object' && 'raw' in (field as Record<string, unknown>)) {
    const v = (field as { raw?: unknown }).raw;
    return typeof v === 'number' && Number.isFinite(v) ? v : null;
  }
  return null;
}

export async function getStockHistory(
  listing: IndianCompanyListing,
  range: string = '1y',
  exchange: 'NSE' | 'BSE' = 'NSE'
): Promise<{
  bars: OHLCVBar[];
  meta: Record<string, unknown>;
  requestedRange: string;
  rangeNote: string | null;
  provider: string;
  cacheHit: boolean;
}> {
  const validRanges = new Set(['1mo', '6mo', '1y', '3y', '5y', '10y', 'max']);
  const safeRange = validRanges.has(range) ? range : '1y';
  const suffix = exchange === 'BSE' ? '.BO' : '.NS';
  const yahooSymbol = `${listing.nseSymbol}${suffix}`;
  const cacheKey = `history:${yahooSymbol}:${safeRange}`;

  const cached = marketCache.get<{
    bars: OHLCVBar[];
    meta: Record<string, unknown>;
    provider: string;
  }>(cacheKey);
  if (cached) {
    return {
      bars: cached.value.bars,
      meta: cached.value.meta,
      requestedRange: safeRange,
      rangeNote: getRangeLimitationNote(safeRange, cached.value.bars),
      provider: cached.value.provider,
      cacheHit: true,
    };
  }

  return withSingleFlight(cacheKey, async () => {
    const fetchRange = safeRange === '3y' ? '5y' : safeRange;
    const interval = safeRange === '10y' || safeRange === 'max' ? '1wk' : '1d';

    const candidates: Array<{ sym: string; ex: 'NSE' | 'BSE' }> = [{ sym: yahooSymbol, ex: exchange }];
    if (exchange === 'NSE') {
      candidates.push({ sym: `${listing.bseCode || listing.nseSymbol}.BO`, ex: 'BSE' });
    }

    for (const candidate of candidates) {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
        candidate.sym
      )}?range=${fetchRange}&interval=${interval}&includeAdjustedClose=true`;

      try {
        const res = await fetchWithRetry(url);
        if (!res.ok) continue;
        const json = (await res.json()) as {
          chart?: {
            result?: Array<{
              meta?: Record<string, unknown>;
              timestamp?: number[];
              indicators?: {
                quote?: Array<{
                  open?: Array<number | null>;
                  high?: Array<number | null>;
                  low?: Array<number | null>;
                  close?: Array<number | null>;
                  volume?: Array<number | null>;
                }>;
                adjclose?: Array<{ adjclose?: Array<number | null> }>;
              };
            }>;
          };
        };

        const result = json.chart?.result?.[0];
        if (!result?.timestamp || !result.indicators?.quote?.[0]) continue;

        const timestamps = result.timestamp;
        const quote = result.indicators.quote[0];
        const adj = result.indicators.adjclose?.[0]?.adjclose;

        let bars: OHLCVBar[] = [];
        for (let i = 0; i < timestamps.length; i++) {
          const close = quote.close?.[i];
          const open = quote.open?.[i];
          const high = quote.high?.[i];
          const low = quote.low?.[i];
          const volume = quote.volume?.[i];

          if (
            close === null ||
            close === undefined ||
            open === null ||
            open === undefined ||
            high === null ||
            high === undefined ||
            low === null ||
            low === undefined
          ) {
            continue;
          }

          const ts = timestamps[i];
          const date = new Date(ts * 1000).toISOString().slice(0, 10);
          bars.push({
            date,
            timestamp: ts,
            open: Number(open.toFixed(2)),
            high: Number(high.toFixed(2)),
            low: Number(low.toFixed(2)),
            close: Number(close.toFixed(2)),
            volume: typeof volume === 'number' && Number.isFinite(volume) ? volume : 0,
            adjClose: typeof adj?.[i] === 'number' ? Number((adj[i] as number).toFixed(2)) : undefined,
          });
        }

        if (safeRange === '3y' && bars.length > 0) {
          const threeYearsAgo = Date.now() / 1000 - 3 * 365.25 * 86400;
          bars = bars.filter((b) => b.timestamp >= threeYearsAgo);
        }

        if (bars.length > 0) {
          const provider = `Yahoo Finance (${candidate.ex} Market Feed)`;
          const meta = result.meta || {};
          marketCache.set(cacheKey, { bars, meta, provider }, CACHE_TTL.HISTORY);

          return {
            bars,
            meta,
            requestedRange: safeRange,
            rangeNote: getRangeLimitationNote(safeRange, bars),
            provider,
            cacheHit: false,
          };
        }
      } catch {
        // Try next candidate
      }
    }

    if (isAlphaVantageAvailable()) {
      const avBars = await fetchAlphaVantageDailyHistory(listing.nseSymbol, safeRange);
      if (avBars && avBars.length >= 10) {
        const provider = 'Alpha Vantage API (BSE Daily)';
        const meta: Record<string, unknown> = {
          symbol: `${listing.nseSymbol}.BSE`,
          currency: 'INR',
          source: 'Alpha Vantage',
        };
        marketCache.set(cacheKey, { bars: avBars, meta, provider }, CACHE_TTL.HISTORY);
        return {
          bars: avBars,
          meta,
          requestedRange: safeRange,
          rangeNote: getRangeLimitationNote(safeRange, avBars),
          provider,
          cacheHit: false,
        };
      }
    }

    throw new Error(`Unable to load historical market data for ${yahooSymbol}`);
  });
}

function getRangeLimitationNote(range: string, bars: OHLCVBar[]): string | null {
  if (bars.length === 0) {
    return 'No historical price bars available for the selected range.';
  }
  if (range === '10y' || range === 'max') {
    return `Displayed at weekly resolution (${bars.length} intervals from ${bars[0].date} to ${bars[bars.length - 1].date}).`;
  }
  const expectedDays: Record<string, number> = {
    '1mo': 15,
    '6mo': 100,
    '1y': 200,
    '3y': 650,
    '5y': 1100,
  };
  const minExpected = expectedDays[range];
  if (minExpected && bars.length < minExpected * 0.7) {
    return `Only ${bars.length} trading days available from ${bars[0].date} to ${bars[bars.length - 1].date} for requested ${range} horizon.`;
  }
  return null;
}

async function fetchYahooChartQuote(
  targetYahooSymbol: string,
  preferFast5d = false
): Promise<{
  meta: Record<string, unknown>;
  closes: number[];
  used1d: boolean;
  currentPrice: number | null;
}> {
  let meta: Record<string, unknown> = {};
  let closes: number[] = [];
  let used1d = false;

  if (!preferFast5d) {
    try {
      const liveUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
        targetYahooSymbol
      )}?range=1d&interval=1m`;
      const liveRes = await fetchWithRetry(liveUrl, {}, 1, 4000);
      if (liveRes.ok) {
        const liveJson = (await liveRes.json()) as {
          chart?: {
            result?: Array<{
              meta?: Record<string, unknown>;
              indicators?: { quote?: Array<{ close?: Array<number | null> }> };
            }>;
          };
        };
        const liveResult = liveJson.chart?.result?.[0];
        if (liveResult?.meta && typeof liveResult.meta.regularMarketPrice === 'number') {
          meta = liveResult.meta;
          closes = (liveResult.indicators?.quote?.[0]?.close || []).filter(
            (c): c is number => typeof c === 'number' && Number.isFinite(c)
          );
          used1d = true;
        }
      }
    } catch {
      // Fallback to 5d daily endpoint below
    }
  }

  if (!used1d) {
    try {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
        targetYahooSymbol
      )}?range=5d&interval=1d`;
      const res = await fetchWithRetry(url, {}, 2, 4500);
      if (res.ok) {
        const json = (await res.json()) as {
          chart?: {
            result?: Array<{
              meta?: Record<string, unknown>;
              indicators?: { quote?: Array<{ close?: Array<number | null> }> };
            }>;
          };
        };

        const result = json.chart?.result?.[0];
        meta = result?.meta || {};
        closes = (result?.indicators?.quote?.[0]?.close || []).filter(
          (c): c is number => typeof c === 'number' && Number.isFinite(c)
        );
      }
    } catch {
      // Handled by caller
    }
  }

  const currentPrice =
    typeof meta.regularMarketPrice === 'number'
      ? meta.regularMarketPrice
      : closes.length > 0
      ? closes[closes.length - 1]
      : null;

  return { meta, closes, used1d, currentPrice };
}

export async function getStockQuote(
  listing: IndianCompanyListing,
  exchange: 'NSE' | 'BSE' = 'NSE',
  forceRefresh = false,
  preferFast5d = false
): Promise<StockQuote> {
  const suffix = exchange === 'BSE' ? '.BO' : '.NS';
  const yahooSymbol = `${listing.nseSymbol}${suffix}`;
  const cacheKey = `quote:${yahooSymbol}`;

  if (!forceRefresh) {
    const cached = marketCache.get<StockQuote>(cacheKey);
    if (cached && cached.value.currentPrice !== null) {
      const wasLive = cached.value.freshness.freshnessLabel.startsWith('Live');
      return {
        ...cached.value,
        freshness: {
          ...cached.value.freshness,
          cacheHit: true,
          freshnessLabel: wasLive
            ? 'Live Market Feed (Cached)'
            : 'Latest Market Close (Cached)',
        },
      };
    }
  }

  return withSingleFlight(forceRefresh ? `${cacheKey}:refresh` : cacheKey, async () => {
    let resolvedExchange: 'NSE' | 'BSE' = exchange;
    let chart = await fetchYahooChartQuote(yahooSymbol, preferFast5d);

    if (chart.currentPrice === null && exchange === 'NSE') {
      const bseTargets = [`${listing.nseSymbol}.BO`];
      if (listing.bseCode && listing.bseCode !== listing.nseSymbol) {
        bseTargets.push(`${listing.bseCode}.BO`);
      }
      for (const bseSym of bseTargets) {
        const bseChart = await fetchYahooChartQuote(bseSym, preferFast5d);
        if (bseChart.currentPrice !== null) {
          chart = bseChart;
          resolvedExchange = 'BSE';
          break;
        }
      }
    }

    const { meta, closes, used1d } = chart;
    let currentPrice = chart.currentPrice;

    if (currentPrice === null && isAlphaVantageAvailable()) {
      const avQuote = await fetchAlphaVantageQuote(listing.nseSymbol);
      if (avQuote?.price !== null && avQuote?.price !== undefined) {
        const tradingTs = avQuote.latestTradingDay
          ? Math.floor(new Date(`${avQuote.latestTradingDay}T10:00:00Z`).getTime() / 1000)
          : null;
        const avQuoteObj: StockQuote = {
          symbol: listing.nseSymbol,
          bseCode: listing.bseCode,
          companyName: listing.companyName,
          exchange: 'BSE',
          currency: 'INR',
          currentPrice: avQuote.price,
          previousClose: avQuote.previousClose,
          priceChange: avQuote.change,
          percentChange: avQuote.changePct,
          dayHigh: avQuote.dayHigh,
          dayLow: avQuote.dayLow,
          fiftyTwoWeekHigh: null,
          fiftyTwoWeekLow: null,
          volume: avQuote.volume,
          marketCap: null,
          freshness: buildFreshnessMetadata({
            provider: 'Alpha Vantage API (BSE)',
            fallbackUsed: true,
            tradingTimestampUnix: tradingTs,
            cacheHit: false,
            cacheTtlSeconds: CACHE_TTL.QUOTE,
            marketState: null,
          }),
        };
        marketCache.set(cacheKey, avQuoteObj, CACHE_TTL.QUOTE);
        return avQuoteObj;
      }
    }

    if (currentPrice === null) {
      const screener = await fetchScreenerFundamentals(listing);
      if (screener?.fundamentals.currentPrice !== null && screener?.fundamentals.currentPrice !== undefined) {
        const scrQuoteObj: StockQuote = {
          symbol: listing.nseSymbol,
          bseCode: listing.bseCode,
          companyName: listing.companyName,
          exchange: resolvedExchange,
          currency: 'INR',
          currentPrice: screener.fundamentals.currentPrice,
          previousClose: null,
          priceChange: null,
          percentChange: null,
          dayHigh: null,
          dayLow: null,
          fiftyTwoWeekHigh: screener.fundamentals.fiftyTwoWeekHigh,
          fiftyTwoWeekLow: screener.fundamentals.fiftyTwoWeekLow,
          volume: null,
          marketCap: screener.fundamentals.marketCap,
          freshness: buildFreshnessMetadata({
            provider: 'Screener.in (NSE/BSE)',
            fallbackUsed: true,
            tradingTimestampUnix: null,
            cacheHit: false,
            cacheTtlSeconds: CACHE_TTL.QUOTE,
            marketState: null,
          }),
        };
        marketCache.set(cacheKey, scrQuoteObj, CACHE_TTL.QUOTE);
        return scrQuoteObj;
      }
    }

    const previousClose =
      typeof meta.regularMarketPreviousClose === 'number'
        ? meta.regularMarketPreviousClose
        : used1d && typeof meta.chartPreviousClose === 'number'
        ? meta.chartPreviousClose
        : typeof meta.previousClose === 'number'
        ? meta.previousClose
        : currentPrice !== null && typeof meta.fulldayChange === 'number'
        ? Number((currentPrice - meta.fulldayChange).toFixed(2))
        : currentPrice !== null &&
          typeof meta.regularMarketChangePercent === 'number' &&
          1 + meta.regularMarketChangePercent / 100 !== 0
        ? Number((currentPrice / (1 + meta.regularMarketChangePercent / 100)).toFixed(2))
        : closes.length > 1
        ? closes[closes.length - 2]
        : null;

    let priceChange =
      typeof meta.fulldayChange === 'number'
        ? meta.fulldayChange
        : currentPrice !== null && previousClose !== null
        ? Number((currentPrice - previousClose).toFixed(2))
        : null;

    let percentChange =
      typeof meta.regularMarketChangePercent === 'number'
        ? Number(meta.regularMarketChangePercent.toFixed(2))
        : priceChange !== null && previousClose
        ? Number(((priceChange / previousClose) * 100).toFixed(2))
        : null;

    const provider = `Yahoo Finance (${resolvedExchange})`;
    const fallbackUsed = resolvedExchange !== exchange;

    const quoteObj: StockQuote = {
      symbol: listing.nseSymbol,
      bseCode: listing.bseCode,
      companyName: listing.companyName,
      exchange: resolvedExchange,
      currency: 'INR',
      currentPrice,
      previousClose,
      priceChange,
      percentChange,
      dayHigh: typeof meta.regularMarketDayHigh === 'number' ? meta.regularMarketDayHigh : null,
      dayLow: typeof meta.regularMarketDayLow === 'number' ? meta.regularMarketDayLow : null,
      fiftyTwoWeekHigh: typeof meta.fiftyTwoWeekHigh === 'number' ? meta.fiftyTwoWeekHigh : null,
      fiftyTwoWeekLow: typeof meta.fiftyTwoWeekLow === 'number' ? meta.fiftyTwoWeekLow : null,
      volume: typeof meta.regularMarketVolume === 'number' ? meta.regularMarketVolume : null,
      marketCap: null,
      freshness: buildFreshnessMetadata({
        provider,
        fallbackUsed,
        tradingTimestampUnix:
          typeof meta.regularMarketTime === 'number' ? meta.regularMarketTime : null,
        cacheHit: false,
        cacheTtlSeconds: CACHE_TTL.QUOTE,
        marketState: typeof meta.marketState === 'string' ? meta.marketState : null,
      }),
    };

    if (quoteObj.currentPrice !== null) {
      marketCache.set(cacheKey, quoteObj, CACHE_TTL.QUOTE);
    }
    return quoteObj;
  });
}

/**
 * Fetches live quotes for a batch of listings with bounded concurrency to prevent upstream throttling.
 */
export async function getBatchStockQuotes(
  listings: IndianCompanyListing[],
  forceRefresh = false,
  concurrency = 6
): Promise<Map<string, StockQuote>> {
  const results = new Map<string, StockQuote>();
  let index = 0;

  const worker = async () => {
    while (index < listings.length) {
      const current = listings[index++];
      const ex: 'NSE' | 'BSE' = current.exchangeSupported.includes('NSE') ? 'NSE' : 'BSE';
      try {
        const quote = await getStockQuote(current, ex, forceRefresh, true);
        results.set(current.nseSymbol, quote);
      } catch {
        // Leave unset if individual fetch fails
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, Math.max(1, listings.length)) }, () => worker())
  );
  return results;
}

function mergeFundamentalPayloads(
  primary: {
    fundamentals: RawFundamentals;
    statements: { annual: FinancialStatementPeriod[]; provider: string };
  },
  fallback: {
    fundamentals: RawFundamentals;
    statements: { annual: FinancialStatementPeriod[]; provider: string };
  }
): {
  fundamentals: RawFundamentals;
  statements: { annual: FinancialStatementPeriod[]; provider: string };
} {
  const merged = { ...primary.fundamentals };
  for (const key of Object.keys(merged) as Array<keyof RawFundamentals>) {
    if (merged[key] === null && fallback.fundamentals[key] !== null) {
      (merged as Record<string, unknown>)[key] = fallback.fundamentals[key];
    }
  }
  const statements =
    primary.statements.annual.length >= fallback.statements.annual.length
      ? primary.statements
      : fallback.statements;
  return { fundamentals: merged, statements };
}

async function fetchYahooFundamentals(
  listing: IndianCompanyListing,
  yahooSymbol: string
): Promise<{
  fundamentals: RawFundamentals;
  statements: { annual: FinancialStatementPeriod[]; provider: string };
} | null> {
  const session = await getYahooCrumbSession();
  let summaryResult: Record<string, any> | null = null;

  if (session) {
    const modules =
      'summaryDetail,defaultKeyStatistics,financialData,incomeStatementHistory,balanceSheetHistory,cashflowStatementHistory';
    const url = `https://query1.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(
      yahooSymbol
    )}?modules=${modules}&crumb=${encodeURIComponent(session.crumb)}`;

    try {
      const res = await fetchWithRetry(url, { headers: { Cookie: session.cookie } }, 2, 6500);
      if (res.ok) {
        const data = (await res.json()) as {
          quoteSummary?: { result?: Array<Record<string, any>> };
        };
        summaryResult = data.quoteSummary?.result?.[0] || null;
      } else if (res.status === 401) {
        cachedCrumbSession = null;
      }
    } catch {
      summaryResult = null;
    }
  }

  if (!summaryResult) {
    return null;
  }

  const sd = summaryResult?.summaryDetail || {};
  const ks = summaryResult?.defaultKeyStatistics || {};
  const fd = summaryResult?.financialData || {};
  const incList = summaryResult?.incomeStatementHistory?.incomeStatementHistory || [];
  const bsList = summaryResult?.balanceSheetHistory?.balanceSheetStatements || [];
  const cfList = summaryResult?.cashflowStatementHistory?.cashflowStatements || [];

  const annualStatements: FinancialStatementPeriod[] = [];
  const len = Math.max(incList.length, bsList.length, cfList.length);
  for (let i = 0; i < Math.min(len, 4); i++) {
    const inc = incList[i] || {};
    const bs = bsList[i] || {};
    const cf = cfList[i] || {};
    const periodEnd =
      inc.endDate?.fmt || bs.endDate?.fmt || cf.endDate?.fmt || `FY-${i}`;
    const opCf = rawVal(cf.totalCashFromOperatingActivities);
    const capex = rawVal(cf.capitalExpenditures);
    const fcf =
      opCf !== null && capex !== null ? opCf - Math.abs(capex) : null;

    annualStatements.push({
      periodEnd,
      totalRevenue: rawVal(inc.totalRevenue),
      grossProfit: rawVal(inc.grossProfit),
      operatingIncome: rawVal(inc.operatingIncome),
      ebit: rawVal(inc.ebit),
      netIncome: rawVal(inc.netIncome),
      totalAssets: rawVal(bs.totalAssets),
      totalLiabilities: rawVal(bs.totalLiab),
      totalEquity: rawVal(bs.totalStockholderEquity),
      totalDebt:
        rawVal(bs.longTermDebt) !== null || rawVal(bs.shortLongTermDebt) !== null
          ? (rawVal(bs.longTermDebt) || 0) + (rawVal(bs.shortLongTermDebt) || 0)
          : null,
      cashAndEquivalents: rawVal(bs.cash),
      operatingCashFlow: opCf,
      capitalExpenditures: capex,
      freeCashFlow: fcf,
    });
  }

  // Compute ROCE from latest annual statement: EBIT / (Total Assets - Current Liabilities)
  const latestInc = incList[0] || {};
  const latestBs = bsList[0] || {};
  const prevInc = incList[1] || {};

  const ebit = rawVal(latestInc.ebit) ?? rawVal(latestInc.operatingIncome);
  const totalAssets = rawVal(latestBs.totalAssets);
  const currentLiabilities = rawVal(latestBs.totalCurrentLiabilities);
  let rocePct: number | null = null;
  if (
    ebit !== null &&
    totalAssets !== null &&
    currentLiabilities !== null &&
    totalAssets - currentLiabilities > 0
  ) {
    rocePct = Number(((ebit / (totalAssets - currentLiabilities)) * 100).toFixed(2));
  }

  // Compute Interest Coverage: EBIT / |Interest Expense|
  const interestExp = rawVal(latestInc.interestExpense);
  let interestCoverage: number | null = null;
  if (ebit !== null && interestExp !== null && Math.abs(interestExp) > 0) {
    interestCoverage = Number((ebit / Math.abs(interestExp)).toFixed(2));
  }

  // Net Profit Growth YoY from statement if financialData.earningsGrowth is absent
  const latestNetIncome = rawVal(latestInc.netIncome);
  const prevNetIncome = rawVal(prevInc.netIncome);
  let netProfitGrowthPct =
    rawVal(fd.earningsGrowth) !== null
      ? Number(((rawVal(fd.earningsGrowth) as number) * 100).toFixed(2))
      : null;
  if (
    netProfitGrowthPct === null &&
    latestNetIncome !== null &&
    prevNetIncome !== null &&
    Math.abs(prevNetIncome) > 0
  ) {
    netProfitGrowthPct = Number(
      (((latestNetIncome - prevNetIncome) / Math.abs(prevNetIncome)) * 100).toFixed(2)
    );
  }

  // Dividend Yield (Yahoo summaryDetail.dividendYield.raw can be decimal e.g. 0.031)
  let divYieldRaw = rawVal(sd.dividendYield) ?? rawVal(sd.trailingAnnualDividendYield);
  let dividendYieldPct: number | null = null;
  if (divYieldRaw !== null) {
    dividendYieldPct =
      divYieldRaw > 0.5 ? Number(divYieldRaw.toFixed(2)) : Number((divYieldRaw * 100).toFixed(2));
  }

  // Debt-to-Equity ratio (Yahoo financialData.debtToEquity.raw is %, e.g., 27.75 means 0.28 ratio)
  const rawDe = rawVal(fd.debtToEquity);
  let debtToEquity: number | null =
    rawDe !== null ? Number((rawDe / 100).toFixed(2)) : null;
  if (debtToEquity === null && annualStatements[0]?.totalDebt !== null && annualStatements[0]?.totalEquity) {
    debtToEquity = Number(
      ((annualStatements[0].totalDebt as number) / (annualStatements[0].totalEquity as number)).toFixed(2)
    );
  }

  const roeRaw = rawVal(fd.returnOnEquity);
  const revGrowthRaw = rawVal(fd.revenueGrowth);
  const opMarginRaw = rawVal(fd.operatingMargins);
  const netMarginRaw = rawVal(fd.profitMargins);

  const fundamentals: RawFundamentals = {
    marketCap: rawVal(sd.marketCap),
    currentPrice: rawVal(fd.currentPrice),
    fiftyTwoWeekHigh: rawVal(sd.fiftyTwoWeekHigh),
    fiftyTwoWeekLow: rawVal(sd.fiftyTwoWeekLow),
    trailingPE: rawVal(sd.trailingPE),
    forwardPE: rawVal(ks.forwardPE) ?? rawVal(sd.forwardPE),
    priceToBook: rawVal(ks.priceToBook),
    bookValuePerShare: rawVal(ks.bookValue),
    dividendYieldPct,
    roePct: roeRaw !== null ? Number((roeRaw * 100).toFixed(2)) : null,
    rocePct,
    debtToEquity,
    currentRatio: rawVal(fd.currentRatio),
    quickRatio: rawVal(fd.quickRatio),
    eps: rawVal(ks.trailingEps),
    revenueGrowthPct: revGrowthRaw !== null ? Number((revGrowthRaw * 100).toFixed(2)) : null,
    netProfitGrowthPct,
    operatingMarginPct: opMarginRaw !== null ? Number((opMarginRaw * 100).toFixed(2)) : null,
    netProfitMarginPct: netMarginRaw !== null ? Number((netMarginRaw * 100).toFixed(2)) : null,
    interestCoverage,
    freeCashFlow:
      rawVal(fd.freeCashflow) ?? annualStatements[0]?.freeCashFlow ?? null,
    operatingCashFlow:
      rawVal(fd.operatingCashflow) ?? annualStatements[0]?.operatingCashFlow ?? null,
    totalRevenue: rawVal(fd.totalRevenue) ?? annualStatements[0]?.totalRevenue ?? null,
    totalDebt: rawVal(fd.totalDebt) ?? annualStatements[0]?.totalDebt ?? null,
    totalCash: rawVal(fd.totalCash) ?? annualStatements[0]?.cashAndEquivalents ?? null,
    ebitda: rawVal(fd.ebitda),
    evToEbitda: (() => {
      const rawEv = rawVal(ks.enterpriseToEbitda);
      const finCur = typeof fd.financialCurrency === 'string' ? fd.financialCurrency.toUpperCase() : 'INR';
      if (rawEv === null || rawEv <= 0) return null;
      // Yahoo occasionally divides INR Enterprise Value by USD EBITDA for USD-reporting IT ADRs (e.g. INFY -> 978x)
      if (finCur !== 'INR' && rawEv > 180) return null;
      return rawEv;
    })(),
    faceValue: listing.faceValue,
    dataPeriod: annualStatements[0]?.periodEnd
      ? `TTM / FY ending ${annualStatements[0].periodEnd}`
      : 'TTM (Trailing Twelve Months)',
    provider: summaryResult ? 'Yahoo Finance Fundamentals (NSE)' : 'Unavailable',
  };

  return {
    fundamentals,
    statements: {
      annual: annualStatements,
      provider: 'Yahoo Finance Financial Statements (NSE)',
    },
  };
}

export async function getRawFundamentalsAndStatements(
  listing: IndianCompanyListing
): Promise<{
  fundamentals: RawFundamentals;
  statements: { annual: FinancialStatementPeriod[]; provider: string };
  cacheHit: boolean;
}> {
  const yahooSymbol = `${listing.nseSymbol}.NS`;
  const cacheKey = `fundamentals:${yahooSymbol}`;

  const cached = marketCache.get<{
    fundamentals: RawFundamentals;
    statements: { annual: FinancialStatementPeriod[]; provider: string };
  }>(cacheKey);

  if (cached) {
    return { ...cached.value, cacheHit: true };
  }

  return withSingleFlight(cacheKey, async () => {
    const [screenerRes, yahooRes] = await Promise.allSettled([
      fetchScreenerFundamentals(listing),
      fetchYahooFundamentals(listing, yahooSymbol),
    ]);

    const screenerPayload = screenerRes.status === 'fulfilled' ? screenerRes.value : null;
    const yahooPayload = yahooRes.status === 'fulfilled' ? yahooRes.value : null;

    if (screenerPayload && yahooPayload) {
      const merged = mergeFundamentalPayloads(screenerPayload, yahooPayload);
      marketCache.set(cacheKey, merged, CACHE_TTL.FUNDAMENTALS);
      return { ...merged, cacheHit: false };
    }

    if (screenerPayload) {
      marketCache.set(cacheKey, screenerPayload, CACHE_TTL.FUNDAMENTALS);
      return { ...screenerPayload, cacheHit: false };
    }

    if (yahooPayload) {
      marketCache.set(cacheKey, yahooPayload, CACHE_TTL.FUNDAMENTALS);
      return { ...yahooPayload, cacheHit: false };
    }

    if (isAlphaVantageAvailable()) {
      const avFundamentals = await fetchAlphaVantageFundamentals(listing);
      if (avFundamentals) {
        marketCache.set(cacheKey, avFundamentals, CACHE_TTL.FUNDAMENTALS);
        return { ...avFundamentals, cacheHit: false };
      }
    }

    const unavailablePayload = {
      fundamentals: {
        marketCap: null,
        currentPrice: null,
        fiftyTwoWeekHigh: null,
        fiftyTwoWeekLow: null,
        trailingPE: null,
        forwardPE: null,
        priceToBook: null,
        bookValuePerShare: null,
        dividendYieldPct: null,
        roePct: null,
        rocePct: null,
        debtToEquity: null,
        currentRatio: null,
        quickRatio: null,
        eps: null,
        revenueGrowthPct: null,
        netProfitGrowthPct: null,
        operatingMarginPct: null,
        netProfitMarginPct: null,
        interestCoverage: null,
        freeCashFlow: null,
        operatingCashFlow: null,
        totalRevenue: null,
        totalDebt: null,
        totalCash: null,
        ebitda: null,
        evToEbitda: null,
        faceValue: listing.faceValue,
        dataPeriod: 'TTM (Trailing Twelve Months)',
        provider: 'Unavailable',
      },
      statements: {
        annual: [],
        provider: 'Unavailable',
      },
    };

    return { ...unavailablePayload, cacheHit: false };
  });
}

function decodeXmlText(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchGoogleNewsRss(
  listing: IndianCompanyListing
): Promise<Array<{ title: string; publisher: string; link: string; publishedAtIso: string }>> {
  const queryName = listing.shortName || listing.companyName;
  const query = `"${queryName}" ${listing.nseSymbol} stock`;
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-IN&gl=IN&ceid=IN:en`;
  try {
    const res = await fetchWithRetry(
      url,
      { headers: { Accept: 'application/rss+xml, application/xml, text/xml' } },
      1,
      4500
    );
    if (!res.ok) return [];
    const xml = await res.text();
    const items: Array<{ title: string; publisher: string; link: string; publishedAtIso: string }> = [];
    for (const itemMatch of xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
      if (items.length >= 6) break;
      const block = itemMatch[1];
      const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/i);
      const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/i);
      const pubDateMatch = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);
      const sourceMatch = block.match(/<source[^>]*>([\s\S]*?)<\/source>/i);

      let title = titleMatch ? decodeXmlText(titleMatch[1]) : '';
      const link = linkMatch ? decodeXmlText(linkMatch[1]) : '';
      const publisher = sourceMatch ? decodeXmlText(sourceMatch[1]) : 'Google News India';
      if (sourceMatch && publisher && title.endsWith(` - ${publisher}`)) {
        title = title.slice(0, -(` - ${publisher}`).length).trim();
      }
      if (!title || !link) continue;
      const parsedDate = pubDateMatch ? Date.parse(decodeXmlText(pubDateMatch[1])) : NaN;
      items.push({
        title,
        publisher: publisher || 'Google News India',
        link,
        publishedAtIso: Number.isFinite(parsedDate)
          ? new Date(parsedDate).toISOString()
          : new Date().toISOString(),
      });
    }
    return items;
  } catch {
    return [];
  }
}

export async function getStockNews(
  listing: IndianCompanyListing
): Promise<Array<{ title: string; publisher: string; link: string; publishedAtIso: string }>> {
  const cacheKey = `news:${listing.nseSymbol}`;
  const cached = marketCache.get<
    Array<{ title: string; publisher: string; link: string; publishedAtIso: string }>
  >(cacheKey);
  if (cached) return cached.value;

  if (isAlphaVantageAvailable()) {
    const avNews = await fetchAlphaVantageNews(listing.nseSymbol);
    if (avNews.length > 0) {
      marketCache.set(cacheKey, avNews, CACHE_TTL.NEWS);
      return avNews;
    }
  }

  let items: Array<{ title: string; publisher: string; link: string; publishedAtIso: string }> = [];
  const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(
    `${listing.nseSymbol}.NS`
  )}&newsCount=6&quotesCount=0`;

  try {
    const res = await fetchWithRetry(url, {}, 1, 3500);
    if (res.ok) {
      const data: any = await res.json();
      items = (data.news || [])
        .filter((n: any) => n.title && n.link)
        .slice(0, 6)
        .map((n: any) => ({
          title: n.title,
          publisher: n.publisher || 'Financial Wire',
          link: n.link,
          publishedAtIso: n.providerPublishTime
            ? new Date(n.providerPublishTime * 1000).toISOString()
            : new Date().toISOString(),
        }));
    }
  } catch {
    // Fall through to Google News RSS
  }

  if (items.length === 0) {
    items = await fetchGoogleNewsRss(listing);
  }

  if (items.length > 0) {
    marketCache.set(cacheKey, items, CACHE_TTL.NEWS);
  }
  return items;
}

export async function getIndianMarketIndices(): Promise<
  Array<{
    id: string;
    name: string;
    exchange: string;
    price: number | null;
    change: number | null;
    percentChange: number | null;
    tradingDateIst: string;
  }>
> {
  const cacheKey = 'indices:india';
  const cached = marketCache.get<
    Array<{
      id: string;
      name: string;
      exchange: string;
      price: number | null;
      change: number | null;
      percentChange: number | null;
      tradingDateIst: string;
    }>
  >(cacheKey);
  if (cached) return cached.value;

  const results = await Promise.all(
    INDIAN_INDICES.map(async (idx) => {
      try {
        const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
          idx.yahooSymbol
        )}?range=5d&interval=1d`;
        const res = await fetchWithRetry(url, {}, 1, 7000);
        const json = (await res.json()) as {
          chart?: { result?: Array<{ meta?: Record<string, any> }> };
        };
        const meta = json.chart?.result?.[0]?.meta || {};
        const price =
          typeof meta.regularMarketPrice === 'number' ? meta.regularMarketPrice : null;
        const prev =
          typeof meta.chartPreviousClose === 'number' ? meta.chartPreviousClose : null;
        const change =
          typeof meta.fulldayChange === 'number'
            ? meta.fulldayChange
            : price !== null && prev !== null
            ? Number((price - prev).toFixed(2))
            : null;
        const pct =
          typeof meta.regularMarketChangePercent === 'number'
            ? Number(meta.regularMarketChangePercent.toFixed(2))
            : change !== null && prev
            ? Number(((change / prev) * 100).toFixed(2))
            : null;
        const freshness = buildFreshnessMetadata({
          provider: 'Yahoo Finance',
          fallbackUsed: false,
          tradingTimestampUnix:
            typeof meta.regularMarketTime === 'number' ? meta.regularMarketTime : null,
          cacheHit: false,
          cacheTtlSeconds: 300,
        });
        return {
          id: idx.id,
          name: idx.name,
          exchange: idx.exchange,
          price,
          change,
          percentChange: pct,
          tradingDateIst: freshness.tradingDateIst,
        };
      } catch {
        return {
          id: idx.id,
          name: idx.name,
          exchange: idx.exchange,
          price: null,
          change: null,
          percentChange: null,
          tradingDateIst: 'Unavailable',
        };
      }
    })
  );

  marketCache.set(cacheKey, results, 300);
  return results;
}

