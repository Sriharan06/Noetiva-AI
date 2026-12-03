import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeFundamentals } from '../analysis/fundamental.ts';
import { buildRecommendation } from '../analysis/recommendation.ts';
import { calculateDeterministicScores } from '../analysis/scoring.ts';
import { analyzeTechnicals } from '../analysis/technical.ts';
import { validateIndianListing } from '../services/nseCatalogue.ts';
import { parseScreenerHtml } from '../services/screenerFundamentals.ts';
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

test('Screener HTML parser extracts key fundamentals and annual statements', () => {
  const listing = validateIndianListing('TCS').listing!;
  const mockHtml = `
    <ul id="top-ratios">
      <li><span class="name">Market Cap</span><span class="value">₹ <span class="number">9,11,306</span> Cr.</span></li>
      <li><span class="name">Current Price</span><span class="value">₹ <span class="number">2,519</span></span></li>
      <li><span class="name">High / Low</span><span class="value">₹ <span class="number">3,350</span> / <span class="number">1,976</span></span></li>
      <li><span class="name">Stock P/E</span><span class="value"><span class="number">16.7</span></span></li>
      <li><span class="name">Book Value</span><span class="value">₹ <span class="number">329</span></span></li>
      <li><span class="name">Dividend Yield</span><span class="value"><span class="number">2.50</span> %</span></li>
      <li><span class="name">ROCE</span><span class="value"><span class="number">63.0</span> %</span></li>
      <li><span class="name">ROE</span><span class="value"><span class="number">51.8</span> %</span></li>
      <li><span class="name">Face Value</span><span class="value">₹ <span class="number">1.00</span></span></li>
    </ul>
    <section id="profit-loss">
      <table>
        <thead><tr><th></th><th>Mar 2025</th><th>Mar 2026</th><th>TTM</th></tr></thead>
        <tbody>
          <tr><td>Sales +</td><td>255,324</td><td>267,021</td><td>283,248</td></tr>
          <tr><td>Sales growth</td><td>+6%</td><td>+5%</td><td>+10%</td></tr>
          <tr><td>Operating Profit</td><td>67,407</td><td>72,398</td><td>74,916</td></tr>
          <tr><td>OPM %</td><td>26%</td><td>27%</td><td>26%</td></tr>
          <tr><td>Interest</td><td>796</td><td>1,227</td><td>1,328</td></tr>
          <tr><td>Profit before tax</td><td>65,331</td><td>65,487</td><td>69,022</td></tr>
          <tr><td>Net Profit +</td><td>48,797</td><td>49,454</td><td>51,858</td></tr>
          <tr><td>EPS in Rs</td><td>134.20</td><td>136.01</td><td>142.64</td></tr>
        </tbody>
      </table>
    </section>
    <section id="balance-sheet">
      <table>
        <thead><tr><th></th><th>Mar 2025</th><th>Mar 2026</th></tr></thead>
        <tbody>
          <tr><td>Equity Capital</td><td>362</td><td>362</td></tr>
          <tr><td>Reserves</td><td>94,394</td><td>106,878</td></tr>
          <tr><td>Borrowings +</td><td>9,392</td><td>11,283</td></tr>
          <tr><td>Other Liabilities +</td><td>54,501</td><td>62,644</td></tr>
          <tr><td>Total Liabilities</td><td>158,649</td><td>181,167</td></tr>
          <tr><td>Other Assets +</td><td>103,086</td><td>113,171</td></tr>
          <tr><td>Total Assets</td><td>158,649</td><td>181,167</td></tr>
        </tbody>
      </table>
    </section>
    <section id="cash-flow">
      <table>
        <thead><tr><th></th><th>Mar 2025</th><th>Mar 2026</th></tr></thead>
        <tbody>
          <tr><td>Cash from Operating Activity +</td><td>48,908</td><td>52,094</td></tr>
          <tr><td>Free Cash Flow</td><td>44,994</td><td>48,013</td></tr>
        </tbody>
      </table>
    </section>
  `;

  const parsed = parseScreenerHtml(mockHtml, listing);
  assert.ok(parsed);
  assert.equal(parsed.fundamentals.trailingPE, 16.7);
  assert.equal(parsed.fundamentals.roePct, 51.8);
  assert.equal(parsed.fundamentals.rocePct, 63.0);
  assert.equal(parsed.fundamentals.debtToEquity, 0.11);
  assert.equal(parsed.fundamentals.revenueGrowthPct, 10);
  assert.ok((parsed.fundamentals.interestCoverage ?? 0) > 50);
  assert.equal(parsed.statements.annual.length, 2);
  assert.equal(parsed.statements.annual[0].periodEnd, 'Mar 2026');
});

test('Recommendation thresholds enforce 68-100 BUY (Fund>=62, Tech>=60), 50-67 HOLD (65 is HOLD), 0-49 AVOID', () => {
  const listing = validateIndianListing('TCS').listing!;
  const quote: StockQuote = {
    symbol: 'TCS',
    bseCode: '532540',
    companyName: 'Tata Consultancy Services Limited',
    exchange: 'NSE',
    currency: 'INR',
    currentPrice: 2500,
    previousClose: 2500,
    priceChange: 0,
    percentChange: 0,
    dayHigh: 2520,
    dayLow: 2480,
    fiftyTwoWeekHigh: 3200,
    fiftyTwoWeekLow: 2000,
    volume: 1_000_000,
    marketCap: 9e12,
    freshness: {
      provider: 'Test',
      fallbackUsed: false,
      freshnessLabel: 'Live Market Feed',
      tradingTimestampIso: new Date().toISOString(),
      tradingDateIst: '03 Dec 2026 IST',
      fetchedAtIso: new Date().toISOString(),
      cacheHit: false,
      cacheTtlSeconds: 10,
      disclaimer: 'Test',
    },
  };

  const fullRaw: RawFundamentals = {
    marketCap: 9e12,
    currentPrice: 2500,
    fiftyTwoWeekHigh: 3200,
    fiftyTwoWeekLow: 2000,
    trailingPE: 20,
    forwardPE: 19,
    priceToBook: 6,
    bookValuePerShare: 400,
    dividendYieldPct: 2.0,
    roePct: 35,
    rocePct: 45,
    debtToEquity: 0.1,
    currentRatio: 2.5,
    quickRatio: 2.2,
    eps: 125,
    revenueGrowthPct: 12,
    netProfitGrowthPct: 14,
    operatingMarginPct: 25,
    netProfitMarginPct: 18,
    interestCoverage: 40,
    freeCashFlow: 4e11,
    operatingCashFlow: 4.5e11,
    totalRevenue: 2.5e12,
    totalDebt: 9e10,
    totalCash: 3e11,
    ebitda: 6.5e11,
    evToEbitda: 14,
    faceValue: 1,
    dataPeriod: 'TTM',
    provider: 'Test',
  };

  const bars: OHLCVBar[] = Array.from({ length: 220 }, (_, i) => ({
    date: `2026-01-${String((i % 28) + 1).padStart(2, '0')}`,
    timestamp: 1700000000 + i * 86400,
    open: 2000 + i * 2,
    high: 2020 + i * 2,
    low: 1990 + i * 2,
    close: 2010 + i * 2,
    volume: 1_000_000,
  }));

  const fundamentals = analyzeFundamentals(listing, quote, fullRaw);
  const technicals = analyzeTechnicals(bars);
  const baseScores = calculateDeterministicScores(fundamentals, technicals, undefined, undefined, { quote });

  assert.equal(baseScores.thresholds.buyMin, 68);
  assert.equal(baseScores.thresholds.holdMin, 50);

  const hold65 = buildRecommendation({
    listing,
    quote,
    rawFundamentals: fullRaw,
    fundamentals,
    technicals,
    scores: { ...baseScores, fundamentalScore: 70, technicalScore: 62, overallScore: 65 },
    bars,
  });
  assert.equal(hold65.verdict, 'HOLD');

  const buy68 = buildRecommendation({
    listing,
    quote,
    rawFundamentals: fullRaw,
    fundamentals,
    technicals,
    scores: { ...baseScores, fundamentalScore: 62, technicalScore: 60, overallScore: 68 },
    bars,
  });
  assert.equal(buy68.verdict, 'BUY');

  const avoid49 = buildRecommendation({
    listing,
    quote,
    rawFundamentals: fullRaw,
    fundamentals,
    technicals,
    scores: { ...baseScores, fundamentalScore: 50, technicalScore: 48, overallScore: 49 },
    bars,
  });
  assert.equal(avoid49.verdict, 'AVOID');
});
