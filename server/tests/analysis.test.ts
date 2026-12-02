import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeFundamentals } from '../analysis/fundamental.ts';
import { buildRecommendation } from '../analysis/recommendation.ts';
import { calculateDeterministicScores } from '../analysis/scoring.ts';
import { analyzeTechnicals } from '../analysis/technical.ts';
import { validateIndianListing } from '../services/nseCatalogue.ts';
import { OHLCVBar, RawFundamentals, StockQuote } from '../types.ts';

test('NSE/BSE validation accepts WIPRO and BSE code 507685, rejects AAPL', () => {
  const wipro = validateIndianListing('WIPRO');
  assert.equal(wipro.valid, true);
  assert.equal(wipro.listing?.bseCode, '507685');

  const bse = validateIndianListing('507685');
  assert.equal(bse.valid, true);
  assert.equal(bse.listing?.nseSymbol, 'WIPRO');

  const foreign = validateIndianListing('AAPL');
  assert.equal(foreign.valid, false);
  assert.ok(foreign.error?.includes('NSE/BSE'));
});

test('Technical indicators return N/A for SMA 200 when fewer than 200 trading days exist', () => {
  const bars: OHLCVBar[] = Array.from({ length: 100 }, (_, i) => ({
    date: `2026-01-${String((i % 28) + 1).padStart(2, '0')}`,
    timestamp: 1700000000 + i * 86400,
    open: 200 + i * 0.2,
    high: 202 + i * 0.2,
    low: 198 + i * 0.2,
    close: 201 + i * 0.2,
    volume: 1_000_000,
  }));

  const tech = analyzeTechnicals(bars);
  const sma50 = tech.indicators.find((i) => i.id === 'sma50');
  const sma200 = tech.indicators.find((i) => i.id === 'sma200');
  assert.equal(sma50?.sufficientData, true);
  assert.equal(sma200?.sufficientData, false);
  assert.equal(sma200?.formattedValue, 'N/A');
});

test('Recommendation engine triggers INSUFFICIENT DATA override when coverage is below threshold', () => {
  const listing = validateIndianListing('WIPRO').listing!;
  const quote: StockQuote = {
    symbol: 'WIPRO',
    bseCode: '507685',
    companyName: 'Wipro Limited',
    exchange: 'NSE',
    currency: 'INR',
    currentPrice: 200,
    previousClose: 198,
    priceChange: 2,
    percentChange: 1.01,
    dayHigh: 202,
    dayLow: 197,
    fiftyTwoWeekHigh: 250,
    fiftyTwoWeekLow: 160,
    volume: 1000000,
    marketCap: 1e12,
    freshness: {
      provider: 'Test',
      fallbackUsed: false,
      freshnessLabel: 'Delayed / End-of-Day',
      tradingTimestampIso: new Date().toISOString(),
      tradingDateIst: '16 Nov 2026 IST',
      fetchedAtIso: new Date().toISOString(),
      cacheHit: false,
      cacheTtlSeconds: 300,
      disclaimer: 'Test',
    },
  };

  const sparseRaw: RawFundamentals = {
    marketCap: 1e12,
    currentPrice: 200,
    fiftyTwoWeekHigh: 250,
    fiftyTwoWeekLow: 160,
    trailingPE: 22,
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
    faceValue: 2,
    dataPeriod: 'TTM',
    provider: 'Test',
  };

  const fundamentals = analyzeFundamentals(listing, quote, sparseRaw);
  const technicals = analyzeTechnicals([]);
  const scores = calculateDeterministicScores(fundamentals, technicals);
  const rec = buildRecommendation({
    listing,
    quote,
    rawFundamentals: sparseRaw,
    fundamentals,
    technicals,
    scores,
  });

  assert.equal(rec.overriddenByDataCoverage, true);
  assert.equal(rec.verdict, 'INSUFFICIENT DATA');
  assert.ok(rec.decisionHeadline.includes('INSUFFICIENT DATA'));
  assert.ok(rec.decisionReasons.length > 0);
});
