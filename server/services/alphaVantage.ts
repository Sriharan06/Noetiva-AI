import type {
  FinancialStatementPeriod,
  IndianCompanyListing,
  OHLCVBar,
  RawFundamentals,
} from '../types.ts';

const ALPHA_VANTAGE_BASE_URL =
  process.env.ALPHA_VANTAGE_BASE_URL || 'https://www.alphavantage.co/query';

let rateLimitedUntil = 0;

export function isAlphaVantageConfigured(): boolean {
  const key = process.env.ALPHA_VANTAGE_API_KEY;
  return Boolean(key && key.trim() && !key.includes('YOUR_ALPHA_VANTAGE'));
}

export function isAlphaVantageAvailable(): boolean {
  return isAlphaVantageConfigured() && Date.now() >= rateLimitedUntil;
}

function parseNum(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (typeof val !== 'string') return null;
  const cleaned = val.trim().replace('%', '');
  if (!cleaned || cleaned === 'None' || cleaned === 'N/A' || cleaned === '-') {
    return null;
  }
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

async function fetchAlphaVantage(
  params: Record<string, string>,
  timeoutMs = 5500
): Promise<Record<string, unknown> | null> {
  if (!isAlphaVantageAvailable()) return null;

  const url = new URL(ALPHA_VANTAGE_BASE_URL);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  url.searchParams.set('apikey', process.env.ALPHA_VANTAGE_API_KEY as string);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url.toString(), { signal: controller.signal });
    if (!res.ok) return null;
    const json = (await res.json()) as Record<string, unknown>;
    if (json['Note'] || json['Information']) {
      // Respect Alpha Vantage rate limits without stalling subsequent requests
      rateLimitedUntil = Date.now() + 60_000;
      return null;
    }
    if (json['Error Message']) {
      return null;
    }
    return json;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchAlphaVantageQuote(nseSymbol: string): Promise<{
  price: number | null;
  open: number | null;
  dayHigh: number | null;
  dayLow: number | null;
  previousClose: number | null;
  change: number | null;
  changePct: number | null;
  volume: number | null;
  latestTradingDay: string | null;
} | null> {
  const data = await fetchAlphaVantage({
    function: 'GLOBAL_QUOTE',
    symbol: `${nseSymbol}.BSE`,
  });
  const quote = data?.['Global Quote'] as Record<string, string> | undefined;
  if (!quote || !quote['05. price']) return null;

  return {
    price: parseNum(quote['05. price']),
    open: parseNum(quote['02. open']),
    dayHigh: parseNum(quote['03. high']),
    dayLow: parseNum(quote['04. low']),
    previousClose: parseNum(quote['08. previous close']),
    change: parseNum(quote['09. change']),
    changePct: parseNum(quote['10. change percent']),
    volume: parseNum(quote['06. volume']),
    latestTradingDay: quote['07. latest trading day'] || null,
  };
}

export async function fetchAlphaVantageDailyHistory(
  nseSymbol: string,
  range: string = '1y'
): Promise<OHLCVBar[] | null> {
  const outputsize = range === '1mo' ? 'compact' : 'full';
  const data = await fetchAlphaVantage(
    {
      function: 'TIME_SERIES_DAILY',
      symbol: `${nseSymbol}.BSE`,
      outputsize,
    },
    6500
  );

  const series = data?.['Time Series (Daily)'] as
    | Record<string, Record<string, string>>
    | undefined;
  if (!series || typeof series !== 'object') return null;

  const entries = Object.entries(series).sort(([a], [b]) => a.localeCompare(b));
  let bars: OHLCVBar[] = [];

  for (const [dateStr, row] of entries) {
    const open = parseNum(row['1. open']);
    const high = parseNum(row['2. high']);
    const low = parseNum(row['3. low']);
    const close = parseNum(row['4. close']);
    const volume = parseNum(row['5. volume']) ?? 0;

    if (open === null || high === null || low === null || close === null) {
      continue;
    }

    const ts = Math.floor(new Date(`${dateStr}T10:00:00Z`).getTime() / 1000);
    bars.push({
      date: dateStr,
      timestamp: ts,
      open: Number(open.toFixed(2)),
      high: Number(high.toFixed(2)),
      low: Number(low.toFixed(2)),
      close: Number(close.toFixed(2)),
      volume,
    });
  }

  if (bars.length === 0) return null;

  const rangeDays: Record<string, number> = {
    '1mo': 32,
    '6mo': 185,
    '1y': 366,
    '3y': 1096,
    '5y': 1826,
    '10y': 3652,
  };
  const cutoffDays = rangeDays[range];
  if (cutoffDays) {
    const cutoffTs = Date.now() / 1000 - cutoffDays * 86400;
    const filtered = bars.filter((b) => b.timestamp >= cutoffTs);
    if (filtered.length > 0) {
      bars = filtered;
    }
  }

  return bars;
}

export async function fetchAlphaVantageFundamentals(
  listing: IndianCompanyListing
): Promise<{
  fundamentals: RawFundamentals;
  statements: { annual: FinancialStatementPeriod[]; provider: string };
} | null> {
  const symbol = `${listing.nseSymbol}.BSE`;
  const [overview, income, balance, cashflow] = await Promise.all([
    fetchAlphaVantage({ function: 'OVERVIEW', symbol }, 5500),
    fetchAlphaVantage({ function: 'INCOME_STATEMENT', symbol }, 5500),
    fetchAlphaVantage({ function: 'BALANCE_SHEET', symbol }, 5500),
    fetchAlphaVantage({ function: 'CASH_FLOW', symbol }, 5500),
  ]);

  const ov = (overview && Object.keys(overview).length > 3 ? overview : null) as
    | Record<string, string>
    | null;
  const incReports =
    (income?.['annualReports'] as Array<Record<string, string>> | undefined) || [];
  const bsReports =
    (balance?.['annualReports'] as Array<Record<string, string>> | undefined) || [];
  const cfReports =
    (cashflow?.['annualReports'] as Array<Record<string, string>> | undefined) || [];

  if (!ov && incReports.length === 0 && bsReports.length === 0) {
    return null;
  }

  const annualStatements: FinancialStatementPeriod[] = [];
  const len = Math.max(incReports.length, bsReports.length, cfReports.length);
  for (let i = 0; i < Math.min(len, 4); i++) {
    const inc = incReports[i] || {};
    const bs = bsReports[i] || {};
    const cf = cfReports[i] || {};
    const periodEnd =
      inc.fiscalDateEnding || bs.fiscalDateEnding || cf.fiscalDateEnding || `FY-${i}`;
    const opCf = parseNum(cf.operatingCashflow);
    const capex = parseNum(cf.capitalExpenditures);
    const fcf = opCf !== null && capex !== null ? opCf - Math.abs(capex) : null;

    const longDebt = parseNum(bs.longTermDebt) ?? parseNum(bs.longTermDebtNoncurrent);
    const shortDebt = parseNum(bs.shortTermDebt) ?? parseNum(bs.currentLongTermDebt);
    const totalDebt =
      longDebt !== null || shortDebt !== null ? (longDebt || 0) + (shortDebt || 0) : null;

    annualStatements.push({
      periodEnd,
      totalRevenue: parseNum(inc.totalRevenue),
      grossProfit: parseNum(inc.grossProfit),
      operatingIncome: parseNum(inc.operatingIncome),
      ebit: parseNum(inc.ebit) ?? parseNum(inc.operatingIncome),
      netIncome: parseNum(inc.netIncome),
      totalAssets: parseNum(bs.totalAssets),
      totalLiabilities: parseNum(bs.totalLiabilities),
      totalEquity: parseNum(bs.totalShareholderEquity),
      totalDebt,
      cashAndEquivalents:
        parseNum(bs.cashAndCashEquivalentsAtCarryingValue) ??
        parseNum(bs.cashAndShortTermInvestments),
      operatingCashFlow: opCf,
      capitalExpenditures: capex,
      freeCashFlow: fcf,
    });
  }

  const latestInc = incReports[0] || {};
  const prevInc = incReports[1] || {};
  const latestBs = bsReports[0] || {};

  const ebit = parseNum(latestInc.ebit) ?? parseNum(latestInc.operatingIncome);
  const totalAssets = parseNum(latestBs.totalAssets);
  const currentLiabilities = parseNum(latestBs.totalCurrentLiabilities);
  let rocePct: number | null = null;
  if (
    ebit !== null &&
    totalAssets !== null &&
    currentLiabilities !== null &&
    totalAssets - currentLiabilities > 0
  ) {
    rocePct = Number(((ebit / (totalAssets - currentLiabilities)) * 100).toFixed(2));
  }

  const interestExp = parseNum(latestInc.interestExpense);
  let interestCoverage: number | null = null;
  if (ebit !== null && interestExp !== null && Math.abs(interestExp) > 0) {
    interestCoverage = Number((ebit / Math.abs(interestExp)).toFixed(2));
  }

  const latestNetIncome = parseNum(latestInc.netIncome);
  const prevNetIncome = parseNum(prevInc.netIncome);
  const ovEarningsGrowth = parseNum(ov?.QuarterlyEarningsGrowthYOY);
  let netProfitGrowthPct =
    ovEarningsGrowth !== null ? Number((ovEarningsGrowth * 100).toFixed(2)) : null;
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

  const latestRev = parseNum(latestInc.totalRevenue);
  const prevRev = parseNum(prevInc.totalRevenue);
  const ovRevGrowth = parseNum(ov?.QuarterlyRevenueGrowthYOY);
  let revenueGrowthPct =
    ovRevGrowth !== null ? Number((ovRevGrowth * 100).toFixed(2)) : null;
  if (
    revenueGrowthPct === null &&
    latestRev !== null &&
    prevRev !== null &&
    Math.abs(prevRev) > 0
  ) {
    revenueGrowthPct = Number(
      (((latestRev - prevRev) / Math.abs(prevRev)) * 100).toFixed(2)
    );
  }

  const divYieldRaw = parseNum(ov?.DividendYield);
  const dividendYieldPct =
    divYieldRaw !== null
      ? divYieldRaw > 0.5
        ? Number(divYieldRaw.toFixed(2))
        : Number((divYieldRaw * 100).toFixed(2))
      : null;

  const roeRaw = parseNum(ov?.ReturnOnEquityTTM);
  const opMarginRaw = parseNum(ov?.OperatingMarginTTM);
  const netMarginRaw = parseNum(ov?.ProfitMargin);

  let debtToEquity: number | null = null;
  if (
    annualStatements[0]?.totalDebt !== null &&
    annualStatements[0]?.totalEquity !== null &&
    annualStatements[0].totalEquity > 0
  ) {
    debtToEquity = Number(
      (annualStatements[0].totalDebt / annualStatements[0].totalEquity).toFixed(2)
    );
  }

  const currentAssets = parseNum(latestBs.totalCurrentAssets);
  const currentRatio =
    currentAssets !== null && currentLiabilities !== null && currentLiabilities > 0
      ? Number((currentAssets / currentLiabilities).toFixed(2))
      : null;

  const fundamentals: RawFundamentals = {
    marketCap: parseNum(ov?.MarketCapitalization),
    currentPrice: null,
    fiftyTwoWeekHigh: parseNum(ov?.['52WeekHigh']),
    fiftyTwoWeekLow: parseNum(ov?.['52WeekLow']),
    trailingPE: parseNum(ov?.PERatio) ?? parseNum(ov?.TrailingPE),
    forwardPE: parseNum(ov?.ForwardPE),
    priceToBook: parseNum(ov?.PriceToBookRatio),
    bookValuePerShare: parseNum(ov?.BookValue),
    dividendYieldPct,
    roePct: roeRaw !== null ? Number((roeRaw * 100).toFixed(2)) : null,
    rocePct,
    debtToEquity,
    currentRatio,
    quickRatio: null,
    eps: parseNum(ov?.EPS),
    revenueGrowthPct,
    netProfitGrowthPct,
    operatingMarginPct: opMarginRaw !== null ? Number((opMarginRaw * 100).toFixed(2)) : null,
    netProfitMarginPct: netMarginRaw !== null ? Number((netMarginRaw * 100).toFixed(2)) : null,
    interestCoverage,
    freeCashFlow: annualStatements[0]?.freeCashFlow ?? null,
    operatingCashFlow: annualStatements[0]?.operatingCashFlow ?? null,
    totalRevenue: parseNum(ov?.RevenueTTM) ?? annualStatements[0]?.totalRevenue ?? null,
    totalDebt: annualStatements[0]?.totalDebt ?? null,
    totalCash: annualStatements[0]?.cashAndEquivalents ?? null,
    ebitda: parseNum(ov?.EBITDA),
    evToEbitda: parseNum(ov?.EVToEBITDA),
    faceValue: listing.faceValue,
    dataPeriod: annualStatements[0]?.periodEnd
      ? `Alpha Vantage TTM / FY ending ${annualStatements[0].periodEnd}`
      : 'Alpha Vantage TTM',
    provider: 'Alpha Vantage API (Fundamentals)',
  };

  return {
    fundamentals,
    statements: {
      annual: annualStatements,
      provider: 'Alpha Vantage API (Financial Statements)',
    },
  };
}

export async function fetchAlphaVantageNews(nseSymbol: string): Promise<
  Array<{
    title: string;
    publisher: string;
    link: string;
    publishedAtIso: string;
  }>
> {
  const data = await fetchAlphaVantage(
    {
      function: 'NEWS_SENTIMENT',
      tickers: `${nseSymbol}.BSE`,
      limit: '6',
    },
    4500
  );

  const feed = (data?.['feed'] as Array<Record<string, unknown>> | undefined) || [];
  if (feed.length === 0) return [];

  return feed
    .filter((item) => typeof item.title === 'string' && typeof item.url === 'string')
    .slice(0, 6)
    .map((item) => {
      const rawTime = typeof item.time_published === 'string' ? item.time_published : '';
      let publishedAtIso = new Date().toISOString();
      if (/^\d{8}T\d{6}$/.test(rawTime)) {
        const formatted = `${rawTime.slice(0, 4)}-${rawTime.slice(4, 6)}-${rawTime.slice(
          6,
          8
        )}T${rawTime.slice(9, 11)}:${rawTime.slice(11, 13)}:${rawTime.slice(13, 15)}Z`;
        const parsed = new Date(formatted);
        if (!Number.isNaN(parsed.getTime())) {
          publishedAtIso = parsed.toISOString();
        }
      }
      return {
        title: item.title as string,
        publisher: (item.source as string) || 'Alpha Vantage News',
        link: item.url as string,
        publishedAtIso,
      };
    });
}
