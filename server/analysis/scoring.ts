import type {
  FundamentalAnalysisResult,
  ScoreBreakdown,
  ScoringThresholds,
  ScoringWeights,
  StockQuote,
  TechnicalAnalysisResult,
} from '../types.ts';

export const DEFAULT_SCORING_WEIGHTS: ScoringWeights = {
  fundamentalWeight: 0.6,
  technicalWeight: 0.4,
};

export const DEFAULT_THRESHOLDS: ScoringThresholds = {
  buyMin: 68,
  holdMin: 50,
  minDataCoverage: 55,
};

// Importance weights: earnings growth, valuation, and return on capital matter more than static liquidity ratios
const FUNDAMENTAL_METRIC_WEIGHTS: Record<string, number> = {
  netProfitGrowth: 2.4,
  revenueGrowth: 2.1,
  pe: 2.0,
  roe: 1.7,
  roce: 1.7,
  operatingMargin: 1.5,
  freeCashFlow: 1.4,
  evToEbitda: 1.3,
  pb: 1.2,
  netProfitMargin: 1.2,
  de: 1.1,
  eps: 0.8,
  interestCoverage: 0.8,
  currentRatio: 0.7,
  quickRatio: 0.6,
  dividendYield: 0.6,
};

// Importance weights: primary moving-average trend & MACD carry higher weight than short-term oscillators
const TECHNICAL_INDICATOR_WEIGHTS: Record<string, number> = {
  sma200: 2.5,
  sma50: 2.2,
  macd: 1.6,
  macdSignal: 1.4,
  sma20: 1.3,
  adx14: 1.3,
  ema12: 1.0,
  ema26: 1.0,
  rsi14: 1.0,
  macdHist: 1.0,
  obv: 1.0,
  roc12: 1.0,
  bollinger: 0.7,
  stochastic: 0.7,
  cci20: 0.7,
  mfi14: 0.7,
};

const POSITIVE_NEWS_TERMS = [
  'beat',
  'beats',
  'surge',
  'surges',
  'rally',
  'rallies',
  'growth',
  'upgrade',
  'upgraded',
  'outperform',
  'profit jumps',
  'profit rises',
  'strong',
  'record',
  'order win',
  'wins',
  'deal',
  'expansion',
  'buyback',
  'dividend',
  'bullish',
  'gains',
  'tops',
  'soars',
  'higher',
];

const NEGATIVE_NEWS_TERMS = [
  'fall',
  'falls',
  'drop',
  'drops',
  'miss',
  'misses',
  'downgrade',
  'downgraded',
  'loss',
  'slump',
  'slumps',
  'decline',
  'declines',
  'weak',
  'cut',
  'cuts',
  'lawsuit',
  'probe',
  'penalty',
  'fine',
  'slowdown',
  'warn',
  'warning',
  'bearish',
  'plunge',
  'plunges',
  'selloff',
  'lower',
  'headwind',
];

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function scoreTechnicalIndicatorLive(
  ind: TechnicalAnalysisResult['indicators'][number],
  livePrice: number | null,
  technicals: TechnicalAnalysisResult
): number {
  const val = ind.value;
  const fallback =
    ind.signal === 'Bullish' ? 78 : ind.signal === 'Bearish' ? 22 : 50;

  if (val === null || !Number.isFinite(val)) return fallback;

  if (
    livePrice !== null &&
    livePrice > 0 &&
    (ind.id === 'sma20' ||
      ind.id === 'sma50' ||
      ind.id === 'sma200' ||
      ind.id === 'ema12' ||
      ind.id === 'ema26')
  ) {
    if (val <= 0) return fallback;
    const pctDiff = ((livePrice - val) / val) * 100;
    const slope =
      ind.id === 'sma200' ? 2.4 : ind.id === 'sma50' ? 3.2 : 4.2;
    return clamp(50 + pctDiff * slope, 10, 95);
  }

  if (ind.id === 'rsi14') {
    if (val <= 30) return clamp(64 + (30 - val) * 0.8, 62, 82);
    if (val <= 70) return clamp(20 + ((val - 30) / 40) * 68, 20, 88);
    return clamp(86 - (val - 70) * 1.8, 30, 86);
  }

  if (ind.id === 'macd' && livePrice !== null && livePrice > 0) {
    const normPct = (val / livePrice) * 100;
    return clamp(50 + normPct * 16, 12, 92);
  }

  if (ind.id === 'macdSignal' && livePrice !== null && livePrice > 0) {
    const macdLine = technicals.indicators.find((i) => i.id === 'macd')?.value ?? null;
    if (macdLine !== null) {
      const spreadPct = ((macdLine - val) / livePrice) * 100;
      return clamp(50 + spreadPct * 38, 12, 92);
    }
    return fallback;
  }

  if (ind.id === 'macdHist' && livePrice !== null && livePrice > 0) {
    const normPct = (val / livePrice) * 100;
    return clamp(50 + normPct * 45, 12, 92);
  }

  if (ind.id === 'roc12') {
    return clamp(50 + val * 3.2, 12, 92);
  }

  if (ind.id === 'cci20') {
    return clamp(50 + val * 0.22, 12, 92);
  }

  if (ind.id === 'stochastic') {
    if (val < 20) return clamp(64 + (20 - val) * 0.6, 60, 78);
    if (val > 85) return clamp(42 - (val - 85) * 1.1, 24, 42);
    return clamp(24 + (val / 85) * 62, 18, 88);
  }

  if (ind.id === 'mfi14') {
    if (val < 20) return clamp(64 + (20 - val) * 0.6, 60, 78);
    if (val > 82) return clamp(42 - (val - 82) * 1.1, 24, 42);
    return clamp(18 + val * 0.82, 18, 88);
  }

  if (ind.id === 'bollinger' && livePrice !== null && livePrice > 0) {
    const latest = technicals.chartSeries[technicals.chartSeries.length - 1];
    if (
      latest?.bbUpper !== null &&
      latest?.bbUpper !== undefined &&
      latest?.bbLower !== null &&
      latest?.bbLower !== undefined &&
      latest.bbUpper > latest.bbLower
    ) {
      const pos = (livePrice - latest.bbLower) / (latest.bbUpper - latest.bbLower);
      // Lower band support (~0.15) and healthy upper-middle trend (~0.65) score well; extreme >1.05 cools slightly
      if (pos > 1.0) return clamp(65 - (pos - 1.0) * 55, 32, 65);
      if (pos < 0) return clamp(58 + pos * 40, 35, 58);
      return clamp(36 + pos * 42, 32, 82);
    }
    return fallback;
  }

  if (ind.id === 'adx14') {
    if (ind.signal === 'Bullish') return clamp(60 + Math.max(0, val - 20) * 1.0, 60, 92);
    if (ind.signal === 'Bearish') return clamp(40 - Math.max(0, val - 20) * 1.0, 10, 40);
    return 50;
  }

  return fallback;
}

function computeMarketSentiment(
  technicals: TechnicalAnalysisResult,
  context?: {
    quote?: StockQuote;
    news?: Array<{ title: string }>;
  }
): { score: number; label: 'Bullish' | 'Neutral' | 'Bearish' } {
  const weightedComponents: Array<{ value: number; weight: number }> = [];

  // 1. News Headline Polarity (when headlines exist)
  const headlines = context?.news ?? [];
  if (headlines.length > 0) {
    let posHits = 0;
    let negHits = 0;
    for (const item of headlines) {
      const lower = item.title.toLowerCase();
      let hPos = 0;
      let hNeg = 0;
      for (const term of POSITIVE_NEWS_TERMS) {
        if (lower.includes(term)) hPos++;
      }
      for (const term of NEGATIVE_NEWS_TERMS) {
        if (lower.includes(term)) hNeg++;
      }
      if (hPos > hNeg) posHits++;
      else if (hNeg > hPos) negHits++;
    }
    const netBalance = (posHits - negHits) / headlines.length;
    const newsScore = clamp(54 + netBalance * 40, 15, 92);
    weightedComponents.push({ value: newsScore, weight: 0.22 });
  }

  // 2. Capital Flow & Volume Conviction (live-synced MFI 14 + OBV accumulation)
  const mfi = technicals.indicators.find((i) => i.id === 'mfi14' && i.sufficientData);
  const obv = technicals.indicators.find((i) => i.id === 'obv' && i.sufficientData);
  const flowParts: number[] = [];
  if (mfi?.value !== null && mfi?.value !== undefined) {
    flowParts.push(clamp(mfi.value, 10, 95));
  }
  if (obv) {
    if (obv.signal === 'Bullish') flowParts.push(80);
    else if (obv.signal === 'Bearish') flowParts.push(24);
    else flowParts.push(52);
  }
  if (flowParts.length > 0) {
    const flowAvg = flowParts.reduce((a, b) => a + b, 0) / flowParts.length;
    weightedComponents.push({ value: flowAvg, weight: 0.26 });
  }

  // 3. 52-Week Range Position using live quote price
  const quote = context?.quote;
  if (
    quote &&
    quote.currentPrice !== null &&
    quote.fiftyTwoWeekHigh !== null &&
    quote.fiftyTwoWeekLow !== null &&
    quote.fiftyTwoWeekHigh > quote.fiftyTwoWeekLow
  ) {
    const rangePct =
      ((quote.currentPrice - quote.fiftyTwoWeekLow) /
        (quote.fiftyTwoWeekHigh - quote.fiftyTwoWeekLow)) *
      100;
    const rangeScore = clamp(rangePct, 10, 96);
    weightedComponents.push({ value: rangeScore, weight: 0.22 });
  }

  // 4. Live Price Momentum & Intraday Range Conviction (3M return + live daily % + intraday range)
  const momentumParts: number[] = [];
  const series = technicals.chartSeries;
  const liveClose =
    quote?.currentPrice ??
    (series.length > 0 ? series[series.length - 1].close : null);
  if (series.length >= 20 && liveClose !== null) {
    const refClose = series[Math.max(0, series.length - 63)].close;
    if (refClose > 0) {
      const ret3m = ((liveClose - refClose) / refClose) * 100;
      momentumParts.push(clamp(52 + ret3m * 2.1, 10, 95));
    }
  }
  if (quote && quote.percentChange !== null) {
    momentumParts.push(clamp(52 + quote.percentChange * 9.0, 12, 94));
  }
  if (
    quote &&
    quote.currentPrice !== null &&
    quote.dayHigh !== null &&
    quote.dayLow !== null &&
    quote.dayHigh > quote.dayLow
  ) {
    const intradayPos =
      ((quote.currentPrice - quote.dayLow) / (quote.dayHigh - quote.dayLow)) * 100;
    momentumParts.push(clamp(15 + intradayPos * 0.75, 15, 90));
  }
  if (momentumParts.length > 0) {
    const momAvg = momentumParts.reduce((a, b) => a + b, 0) / momentumParts.length;
    weightedComponents.push({ value: momAvg, weight: 0.30 });
  }

  let score = 50;
  if (weightedComponents.length > 0) {
    const totalWeight = weightedComponents.reduce((sum, c) => sum + c.weight, 0);
    const weightedSum = weightedComponents.reduce((sum, c) => sum + c.value * c.weight, 0);
    score = round1(clamp(weightedSum / totalWeight, 5, 98));
  }

  const label: 'Bullish' | 'Neutral' | 'Bearish' =
    score >= 65 ? 'Bullish' : score >= 45 ? 'Neutral' : 'Bearish';

  return { score, label };
}

export function normalizeWeights(input?: Partial<ScoringWeights>): ScoringWeights {
  const f = typeof input?.fundamentalWeight === 'number' ? input.fundamentalWeight : 0.6;
  const t = typeof input?.technicalWeight === 'number' ? input.technicalWeight : 0.4;
  const clampedF = Math.max(0, Math.min(1, f));
  const clampedT = Math.max(0, Math.min(1, t));
  const sum = clampedF + clampedT;
  if (sum <= 0) return DEFAULT_SCORING_WEIGHTS;
  return {
    fundamentalWeight: Number((clampedF / sum).toFixed(2)),
    technicalWeight: Number((1 - clampedF / sum).toFixed(2)),
  };
}

export function calculateDeterministicScores(
  fundamentals: FundamentalAnalysisResult,
  technicals: TechnicalAnalysisResult,
  weightsInput?: Partial<ScoringWeights>,
  thresholdsInput?: Partial<ScoringThresholds>,
  context?: {
    quote?: StockQuote;
    news?: Array<{ title: string }>;
  }
): ScoreBreakdown {
  const weights = normalizeWeights(weightsInput);
  const thresholds: ScoringThresholds = {
    buyMin: thresholdsInput?.buyMin ?? DEFAULT_THRESHOLDS.buyMin,
    holdMin: thresholdsInput?.holdMin ?? DEFAULT_THRESHOLDS.holdMin,
    minDataCoverage: thresholdsInput?.minDataCoverage ?? DEFAULT_THRESHOLDS.minDataCoverage,
  };

  // 1. Importance-weighted Fundamental Health Score (0 - 100%, live-price valuation reactive)
  const scoredFund = fundamentals.metrics.filter((m) => m.scoreContribution !== null);
  let fundWeightedSum = 0;
  let fundWeightTotal = 0;
  let posFundCount = 0;
  let neuFundCount = 0;
  let negFundCount = 0;
  for (const m of scoredFund) {
    const raw = m.scoreContribution as number;
    if (m.status === 'Positive') posFundCount++;
    else if (m.status === 'Negative') negFundCount++;
    else neuFundCount++;
    const w = FUNDAMENTAL_METRIC_WEIGHTS[m.id] ?? 1.0;
    fundWeightedSum += raw * w;
    fundWeightTotal += w;
  }
  const fundamentalScore =
    fundWeightTotal > 0
      ? round1(clamp(fundWeightedSum / fundWeightTotal, 5, 98))
      : 0;

  // 2. Continuous Live-Price Technical Trend Score (62% indicator consensus + 38% multi-timeframe & live daily trajectory)
  const series = technicals.chartSeries;
  const livePrice =
    context?.quote?.currentPrice ??
    (series.length > 0 ? series[series.length - 1].close : null);

  const directionalTech = technicals.indicators.filter(
    (ind) => ind.sufficientData && ind.id !== 'atr14'
  );
  let techWeightedSum = 0;
  let techWeightTotal = 0;
  let bullTechCount = 0;
  let neuTechCount = 0;
  let bearTechCount = 0;
  for (const ind of directionalTech) {
    const w = TECHNICAL_INDICATOR_WEIGHTS[ind.id] ?? 1.0;
    if (ind.signal === 'Bullish') bullTechCount++;
    else if (ind.signal === 'Bearish') bearTechCount++;
    else neuTechCount++;

    const pts = scoreTechnicalIndicatorLive(ind, livePrice, technicals);
    techWeightedSum += pts * w;
    techWeightTotal += w;
  }
  const indicatorConsensusScore =
    techWeightTotal > 0 ? round1(techWeightedSum / techWeightTotal) : 0;

  let technicalScore = indicatorConsensusScore;
  let trendReturnScore: number | null = null;
  let ret1yLabel = 'N/A';
  let ret3mLabel = 'N/A';
  const liveDayPct = context?.quote?.percentChange ?? null;

  if (series.length >= 60 && livePrice !== null) {
    const startClose = series[0].close;
    const midClose = series[Math.max(0, series.length - 63)].close;
    const retLongPct = startClose > 0 ? ((livePrice - startClose) / startClose) * 100 : 0;
    const ret3mPct = midClose > 0 ? ((livePrice - midClose) / midClose) * 100 : 0;
    ret1yLabel = `${retLongPct >= 0 ? '+' : ''}${retLongPct.toFixed(1)}%`;
    ret3mLabel = `${ret3mPct >= 0 ? '+' : ''}${ret3mPct.toFixed(1)}%`;

    const score1y = clamp(50 + retLongPct * 1.1, 10, 95);
    const score3m = clamp(50 + ret3mPct * 1.8, 10, 95);

    if (liveDayPct !== null) {
      const score1d = clamp(50 + liveDayPct * 8.5, 10, 95);
      trendReturnScore = round1(score1y * 0.42 + score3m * 0.36 + score1d * 0.22);
    } else {
      trendReturnScore = round1(score1y * 0.55 + score3m * 0.45);
    }

    technicalScore = round1(
      clamp(indicatorConsensusScore * 0.62 + trendReturnScore * 0.38, 5, 98)
    );
  }

  // 3. Real deterministic live Market Sentiment Score (0 - 100%)
  const sentiment = computeMarketSentiment(technicals, context);

  // 4. Transparent 3-Pillar Overall Score:
  // Market Sentiment carries a steady 15% weight; Fundamental & Technical share the remaining 85% using user weights.
  const effectiveSentimentPct = 15;
  const effectiveFundamentalPct = Math.round(weights.fundamentalWeight * 85);
  const effectiveTechnicalPct = 100 - effectiveSentimentPct - effectiveFundamentalPct;

  const overallScore = round1(
    clamp(
      (fundamentalScore * effectiveFundamentalPct +
        technicalScore * effectiveTechnicalPct +
        sentiment.score * effectiveSentimentPct) /
        100,
      5,
      98
    )
  );

  // 5. Data Coverage Score (0 - 100%, used internally for INSUFFICIENT DATA guardrails)
  const fundCov =
    fundamentals.totalCount > 0
      ? (fundamentals.availableCount / fundamentals.totalCount) * 100
      : 0;
  const techCov =
    technicals.totalCount > 0
      ? (technicals.availableCount / technicals.totalCount) * 100
      : 0;
  const dataCoverageScore = Math.round(fundCov * 0.65 + techCov * 0.35);

  // 6. Confidence / Rating Score: exact live 3-pillar weighted composite
  const recommendationConfidence = overallScore;

  const newsCount = context?.news?.length ?? 0;
  const dayLabel =
    liveDayPct !== null ? `, Today ${liveDayPct >= 0 ? '+' : ''}${liveDayPct.toFixed(2)}%` : '';

  return {
    fundamentalScore,
    technicalScore,
    marketSentimentScore: sentiment.score,
    marketSentimentLabel: sentiment.label,
    overallScore,
    dataCoverageScore,
    recommendationConfidence,
    weights,
    thresholds,
    fundamentalFactorsCount: scoredFund.length,
    technicalFactorsCount: directionalTech.length,
    formulaSummary: {
      fundamentalFormula: `Live-price weighted score across ${scoredFund.length} sector-benchmarked ratios (${posFundCount} Positive, ${neuFundCount} Neutral, ${negFundCount} Negative) = ${fundamentalScore.toFixed(1)}%`,
      technicalFormula:
        trendReturnScore !== null
          ? `62% Live Indicator Strength (${bullTechCount} Bullish / ${neuTechCount} Neutral / ${bearTechCount} Bearish → ${indicatorConsensusScore.toFixed(1)}%) + 38% Price Momentum (1Y ${ret1yLabel}, 3M ${ret3mLabel}${dayLabel} → ${trendReturnScore.toFixed(1)}%) = ${technicalScore.toFixed(1)}%`
          : `Weighted live strength of ${directionalTech.length} technical indicators (${bullTechCount} Bullish, ${neuTechCount} Neutral, ${bearTechCount} Bearish) = ${technicalScore.toFixed(1)}%`,
      sentimentFormula: `Live blend of ${newsCount > 0 ? `${newsCount} news headlines, ` : ''}MFI/OBV flow, 52-week range position, intraday price range, and live daily move = ${sentiment.score.toFixed(1)}% (${sentiment.label})`,
      overallFormula: `(${fundamentalScore.toFixed(1)}% × ${effectiveFundamentalPct}%) + (${technicalScore.toFixed(1)}% × ${effectiveTechnicalPct}%) + (${sentiment.score.toFixed(1)}% × ${effectiveSentimentPct}%) = ${overallScore.toFixed(1)}%`,
      confidenceFormula: `Dynamically synced to the live 3-pillar weighted score (${overallScore.toFixed(1)}%): updates automatically whenever live share price moves Fundamental (${fundamentalScore.toFixed(1)}%), Technical (${technicalScore.toFixed(1)}%), or Market Sentiment (${sentiment.score.toFixed(1)}%)`,
      effectiveFundamentalPct,
      effectiveTechnicalPct,
      effectiveSentimentPct,
      guardrailAdjustment: 0,
    },
  };
}
